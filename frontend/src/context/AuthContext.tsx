// src/context/AuthContext.tsx
import React, {
  createContext,
  useState,
  useContext,
  useEffect,
  useMemo,
  useCallback,
  useRef,
  startTransition,
} from "react";
import axiosInstance from "../api/axiosInstance"; // Ваш настроенный экземпляр axios
import { useNavigate } from "react-router-dom";
import logger from "../utils/logger"; // Используем простой логгер на фронтенде
import userApi, { type NotificationMode } from "../api/userApi";
import { isTauri, isTauriMobile } from "../utils/platform";
import getErrorMessage from "../utils/getErrorMessage";
import { resolveCurrency } from "../utils/currencies";
import { configureAndroidNotifications, getFcmToken, registerFcmToken } from "../api/fcmApi";
import { useLanguage } from "./LanguageContext";

export interface User {
  id: string;
  email: string;
  name: string;
  isVerified: boolean;
  photoPath?: string | null; // <-- ADD THIS
  emailNotifications?: boolean;
  pushNotifications?: boolean;
  notificationMode?: NotificationMode;
  notificationTime?: string;
  timezone?: string; // <-- ADD THIS LINE
  preferredCurrency?: string;
  fcmToken?: string | null;
  isAdmin?: boolean;
  // Добавьте другие поля пользователя, если они будут возвращаться с бэкенда
}

interface AuthContextProps {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean; // Индикатор загрузки (например, при попытке автоматического входа по токену)
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>; // Синхронное обновление профиля (старый путь)
  updateNotificationMode: (mode: NotificationMode) => Promise<void>;
  revalidateMe: (reason?: string) => Promise<void>; // Легкая пере-валидация /user/me
}

type AuthResponse = User & { token: string };

const AuthContext = createContext<AuthContextProps | undefined>(undefined);

const USER_STORAGE_KEY = "user";

export function getNotificationMode(user: User | null): NotificationMode {
  return user?.notificationMode ?? (user?.pushNotifications ? "minimal" : "none");
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  // Инициализируем состояние, пытаясь получить данные из localStorage
  const [user, setUser] = useState<User | null>(() => {
    const storedUser = localStorage.getItem(USER_STORAGE_KEY);
    return storedUser ? JSON.parse(storedUser) : null;
  });
  const [token, setToken] = useState<string | null>(
    localStorage.getItem("jwtToken")
  );
  const [loading, setLoading] = useState(true); // Флаг загрузки при инициализации

  // ETag и контроль конкурентных запросов
  const etagRef = useRef<string | null>(null);
  const inflightRef = useRef(0);
  const pollRef = useRef<number | null>(null);
  const focusDebounceRef = useRef<number | null>(null);
  const registeredDeviceRef = useRef("");
  const modeSavingRef = useRef(false);

  // Функция выхода
  const logout = useCallback(() => {
    inflightRef.current++;
    etagRef.current = null;
    registeredDeviceRef.current = "";
    if (isTauri() && isTauriMobile()) {
      void configureAndroidNotifications("", "none", "ru").catch((error: unknown) => {
        logger.error("Failed to clear Android notification settings:", error);
      });
    }
    localStorage.removeItem("jwtToken");
    localStorage.removeItem(USER_STORAGE_KEY);
    delete axiosInstance.defaults.headers.common["Authorization"]; // Удаляем заголовок Authorization
    logger.info("Logout successful");
    // Сброс состояния и переход на вход — одной транзицией: иначе, пока грузится
    // ленивая страница входа, на защищённом адресе мелькает гостевая шапка
    startTransition(() => {
      setToken(null);
      setUser(null);
      navigate("/login");
    });
  }, [navigate]); // Зависимость от navigate

  // Эффект для проверки токена при загрузке приложения и настройки Axios
  useEffect(() => {
    if (token) {
      axiosInstance.defaults.headers.common[
        "Authorization"
      ] = `Bearer ${token}`;
      setLoading(false); // Если токен есть, считаем загрузку завершенной
    } else {
      setLoading(false); // Если токена нет, загрузка завершена
    }
  }, [token]); // Зависимость от токена, чтобы перенастроить axios при изменении

  // Обработка 401 ошибки Axios (если еще не добавили в axiosInstance.ts)
  useEffect(() => {
    const interceptor = axiosInstance.interceptors.response.use(
      (response) => response,
      (error) => {
        if (
          error.response &&
          error.response.status === 401 &&
          !error.config.url.includes("/auth/login") &&
          !error.config.url.includes("/auth/register")
        ) {
          logger.warn("Received 401 Unauthorized. Logging out.");
          logout(); // Автоматический выход при неавторизованном запросе
        }
        return Promise.reject(error);
      }
    );
    return () => {
      axiosInstance.interceptors.response.eject(interceptor);
    };
  }, [navigate, logout]); // Зависимости от navigate и logout

  // Легкая пере-валидация /user/me (с ETag/304)
  const revalidateMe = useCallback(async () => {
    if (!token) return; // нет смысла запрашивать без токена
    const callId = ++inflightRef.current;
    try {
      const resp = await userApi.getMe(etagRef.current || undefined);
      if (resp.status === 304) {
        if (callId === inflightRef.current) {
          // нет изменений
        }
        return;
      }
      if (callId !== inflightRef.current) return;
      if ("etag" in resp && resp.etag) etagRef.current = resp.etag;
      const next = resp.data as User;
      const wasUnverified = user?.isVerified === false;
      setUser(next);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(next));
      if (wasUnverified && next.isVerified) {
        logger.info("Email verified detected via revalidation.");
      }
    } catch (error) {
      // 401 перехватится интерцептором и вызовет logout
      const message =
        typeof error === "object" && error && "message" in error
          ? String((error as { message?: unknown }).message || "")
          : String(error);
      logger.warn("Revalidate /user/me failed:", message);
    }
  }, [token, user]);

  // Дебаунс для событий фокуса/видимости
  const debounceRevalidate = useCallback(() => {
    if (focusDebounceRef.current) window.clearTimeout(focusDebounceRef.current);
    focusDebounceRef.current = window.setTimeout(() => {
      revalidateMe();
    }, 500);
  }, [revalidateMe]);

  // События: видимость, online
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "visible") debounceRevalidate();
    };
    const onOnline = () => revalidateMe();

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
    };
  }, [revalidateMe, debounceRevalidate]);

  // Поллинг только если пользователь не верифицирован
  useEffect(() => {
    const shouldPoll =
      !!user &&
      user.isVerified === false &&
      document.visibilityState === "visible" &&
      navigator.onLine;

    if (!shouldPoll) {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      return;
    }

    if (!pollRef.current) {
      pollRef.current = window.setInterval(() => revalidateMe(), 60000);
    }
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [user, user?.isVerified, revalidateMe]);

  // Первичная пере-валидация при монтировании.
  useEffect(() => {
    void revalidateMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const userId = user?.id ?? "";
  const notificationMode = getNotificationMode(user);
  useEffect(() => {
    if (!isTauri() || !isTauriMobile()) return;
    const controller = new AbortController();
    let syncing = false;
    const sync = async (): Promise<void> => {
      if (syncing || controller.signal.aborted || modeSavingRef.current ||
        token !== localStorage.getItem("jwtToken")) return;
      syncing = true;
      try {
        const device = await configureAndroidNotifications(token ? userId : "", notificationMode, language);
        if (!userId || !token || !navigator.onLine || controller.signal.aborted) return;
        const fcmToken = await getFcmToken();
        if (!fcmToken || controller.signal.aborted) return;
        const key = JSON.stringify([userId, fcmToken, device, language]);
        if (key === registeredDeviceRef.current) return;
        await registerFcmToken(fcmToken, { ...device, language }, token, controller.signal);
        if (!controller.signal.aborted) registeredDeviceRef.current = key;
      } catch (error: unknown) {
        if (!controller.signal.aborted) logger.warn("Failed to sync Android notification settings:", error);
      } finally {
        syncing = false;
      }
    };
    const onVisible = (): void => {
      if (document.visibilityState === "visible") void sync();
    };
    void sync();
    window.addEventListener("online", onVisible);
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    // Токен FCM может появиться после запуска WebView или смениться во время работы.
    const timer = window.setInterval(onVisible, 60_000);
    return () => {
      controller.abort();
      window.removeEventListener("online", onVisible);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, [token, userId, notificationMode, language]);

  const updateNotificationMode = useCallback(async (mode: NotificationMode): Promise<void> => {
    if (!token || !userId || token !== localStorage.getItem("jwtToken")) return;
    const android = isTauri() && isTauriMobile();
    const configure = async (next: NotificationMode): Promise<void> => {
      if (android && token === localStorage.getItem("jwtToken")) {
        await configureAndroidNotifications(userId, next, language);
      }
    };
    modeSavingRef.current = true;
    try {
      if (mode === "none") await configure(mode);
      const updated = await userApi.updateNotificationMode(mode, token);
      if (token !== localStorage.getItem("jwtToken")) return;
      inflightRef.current++;
      setUser(updated);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));
    } catch (error: unknown) {
      if (mode === "none") await configure(notificationMode);
      throw error;
    } finally {
      modeSavingRef.current = false;
    }
  }, [token, userId, notificationMode, language]);

  // Полное обновление профиля (старый путь)
  const refreshUser = useCallback(async () => {
    try {
      const freshUser = await userApi.getProfile();
      setUser(freshUser);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(freshUser));
      logger.info("User data refreshed.");
    } catch (error) {
      logger.error("Failed to refresh user data, logging out.", error);
      logout();
    }
  }, [logout]);

  // Функция входа
  const login = useCallback(
    async (email: string, password: string): Promise<void> => {
      setLoading(true);
      try {
        const res = await axiosInstance.post<AuthResponse>("/auth/login", {
          email,
          password,
        });
        const { token, ...userData } = res.data;

        localStorage.setItem("jwtToken", token);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));

        setToken(token);
        setUser(userData);
        axiosInstance.defaults.headers.common[
          "Authorization"
        ] = `Bearer ${token}`; // Настраиваем Axios заголовок
        logger.info("Login successful");
        navigate("/dashboard"); // Перенаправить на главную страницу после входа
      } catch (error: unknown) {
        const message = getErrorMessage(error) || "Ошибка входа";
        logger.error("Login failed:", message);
        setLoading(false);
        throw new Error(message); // Пробросить ошибку для отображения в UI
      } finally {
        // setLoading(false); // Уже сделано в catch или можно здесь, если нет ошибки
      }
    },
    [navigate]
  ); // Зависимость от navigate

  // Функция регистрации
  const register = useCallback(
    async (name: string, email: string, password: string): Promise<void> => {
      setLoading(true);
      try {
        const res = await axiosInstance.post<AuthResponse>("/auth/register", {
          name,
          email,
          password,
        });
        const { token, ...registeredUser } = res.data;

        localStorage.setItem("jwtToken", token);
        const regUserData: User = {
          emailNotifications: true,
          pushNotifications: false,
          notificationMode: "none",
          notificationTime: "09:30",
          ...registeredUser,
        };
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(regUserData));

        setToken(token);
        setUser(regUserData);
        axiosInstance.defaults.headers.common[
          "Authorization"
        ] = `Bearer ${token}`;
        logger.info("Registration successful");
        navigate("/dashboard"); // Перенаправить на главную страницу после регистрации
      } catch (error: unknown) {
        const message = getErrorMessage(error) || "Ошибка регистрации";
        logger.error("Registration failed:", message);
        setLoading(false);
        throw new Error(message);
      } finally {
        // setLoading(false);
      }
    },
    [navigate]
  ); // Зависимость от navigate

  // Вычисляем статус аутентификации
  const isAuthenticated = useMemo(() => !!user && !!token, [user, token]);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated,
      loading,
      login,
      register,
      logout,
      refreshUser,
      updateNotificationMode,
      revalidateMe,
    }),
    [
      user,
      token,
      isAuthenticated,
      loading,
      login,
      register,
      logout,
      refreshUser,
      updateNotificationMode,
      revalidateMe,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {/* Опционально: показать индикатор загрузки, если loading === true */}
      {/* {loading ? <div>Загрузка...</div> : children} */}
      {children}
    </AuthContext.Provider>
  );
};

// Хук для использования контекста аутентификации
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

/** Валюта профиля. Вне провайдера и без выбора пользователя остаётся рубль. */
export function usePreferredCurrency(): string {
  const context = useContext(AuthContext);
  return resolveCurrency(context?.user?.preferredCurrency);
}
