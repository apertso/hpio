import { useLanguage } from "../../context/LanguageContext";
import React, { useState, useEffect } from "react";
import { Button } from "../Button";
import {
  SettingsCheckIcon,
  SettingsGroup,
  SettingsHeader,
  SettingsRow,
} from "./SettingsLayout";
import ToggleSwitch from "../ToggleSwitch";
import TimeInput from "../TimeInput";
import { useToast } from "../../context/ToastContext";
import { getNotificationMode, useAuth } from "../../context/AuthContext";
import { isTauri, isTauriMobile } from "../../utils/platform";
import {
  checkAppNotificationPermission,
  openAppNotificationSettings,
  requestAppNotificationPermission,
} from "../../api/notificationPermission";
import userApi, { type NotificationMode } from "../../api/userApi";
import getErrorMessage from "../../utils/getErrorMessage";
import logger from "../../utils/logger";

const NotificationsSection: React.FC = () => {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const { user, refreshUser, updateNotificationMode } = useAuth();
  const notificationMode = getNotificationMode(user);
  const isAndroid = isTauri() && isTauriMobile();
  const [
    appNotificationPermissionGranted,
    setAppNotificationPermissionGranted,
  ] = useState(false);
  const [isCheckingAppPermission, setIsCheckingAppPermission] = useState(false);
  const [emailNotifications, setEmailNotifications] = useState<boolean>(true);
  const [notificationTime, setNotificationTime] = useState("09:30");
  const [isUpdatingPreferences, setIsUpdatingPreferences] = useState(false);

  // Инициализируем значения из данных пользователя
  useEffect(() => {
    if (user) {
      setEmailNotifications(user.emailNotifications ?? true);
      setNotificationTime(user.notificationTime || "09:30");
    }
  }, [user]);

  useEffect(() => {
    if (!isAndroid || notificationMode === "none") return;
    let active = true;
    const checkPermission = async (): Promise<void> => {
      const { granted } = await checkAppNotificationPermission();
      if (!active) return;
      setAppNotificationPermissionGranted(granted);
      setIsCheckingAppPermission(false);
    };
    setIsCheckingAppPermission(true);
    void checkPermission();
    window.addEventListener("focus", checkPermission);
    document.addEventListener("visibilitychange", checkPermission);
    return () => {
      active = false;
      window.removeEventListener("focus", checkPermission);
      document.removeEventListener("visibilitychange", checkPermission);
    };
  }, [isAndroid, notificationMode]);

  const handleOpenAppNotificationSettings = async (): Promise<void> => {
    try {
      await openAppNotificationSettings();
    } catch (error: unknown) {
      logger.error("Failed to open Android notification settings:", error);
      showToast(t("Не удалось открыть настройки"), "error");
    }
  };

  const handleEmailNotificationsChange = async (enabled: boolean) => {
    if (!user) return;

    setIsUpdatingPreferences(true);

    try {
      await userApi.updateProfile({
        emailNotifications: enabled,
      });
      setEmailNotifications(enabled);
      await refreshUser();
      showToast(t("Предпочтения уведомлений обновлены"), "success");
    } catch (error) {
      showToast(
        t("Не удалось обновить предпочтения: {1}", t(getErrorMessage(error))),
        "error"
      );
    } finally {
      setIsUpdatingPreferences(false);
    }
  };

  const handleNotificationModeChange = async (mode: NotificationMode): Promise<void> => {
    if (!user) return;

    setIsUpdatingPreferences(true);

    try {
      await updateNotificationMode(mode);
      if (isAndroid && mode !== "none" && !appNotificationPermissionGranted) {
        const { granted } = await requestAppNotificationPermission();
        if (granted) setAppNotificationPermissionGranted(true);
      }
      showToast(t("Предпочтения уведомлений обновлены"), "success");
    } catch (error) {
      showToast(
        t("Не удалось обновить предпочтения: {1}", t(getErrorMessage(error))),
        "error"
      );
    } finally {
      setIsUpdatingPreferences(false);
    }
  };

  const handleNotificationTimeChange = async (time: string) => {
    if (!user) return;

    setIsUpdatingPreferences(true);

    try {
      await userApi.updateProfile({
        notificationTime: time,
      });
      setNotificationTime(time);
      await refreshUser();
      showToast(t("Время уведомлений обновлено"), "success");
    } catch (error) {
      showToast(
        t("Не удалось обновить время: {1}", t(getErrorMessage(error))),
        "error"
      );
    } finally {
      setIsUpdatingPreferences(false);
    }
  };

  return (
    <div>
      <SettingsHeader
        title={t("Уведомления")}
        description={t("Настройте напоминания, сводки расходов и обновления приложения.")}
      />

      <div className="space-y-8">
        <SettingsGroup title={t("Уведомления Android")}>
          <fieldset className="space-y-3 py-3" disabled={isUpdatingPreferences}>
            <legend className="sr-only">{t("Режим уведомлений")}</legend>
            {([
              ["none", t("Нет уведомлений"), t("Без системных уведомлений Android.")],
              ["minimal", t("Минимальный"), t("Выбранные напоминания, ежемесячная сводка расходов и отдельные обновления.")],
              ["standard", t("Стандартный"), t("Выбранные напоминания, еженедельная сводка расходов и отдельные обновления.")],
            ] as const).map(([mode, label, description]) => (
              <label key={mode} className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-1 hover:bg-gray-100 dark:hover:bg-white/[0.06]">
                <input
                  type="radio"
                  name="notification-mode"
                  value={mode}
                  checked={mode === notificationMode}
                  onChange={() => void handleNotificationModeChange(mode)}
                  className="mt-1 size-4 cursor-pointer accent-indigo-600"
                />
                <span>
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="block text-sm text-gray-500 dark:text-gray-400">{description}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {isAndroid && notificationMode !== "none" && (
            <SettingsRow
              inline
              label={t("Отображение уведомлений")}
              description={
                isCheckingAppPermission
                  ? t("Проверка...")
                  : appNotificationPermissionGranted
                  ? t("Разрешено")
                  : t("Не разрешено")
              }
              control={
                isCheckingAppPermission ? null : appNotificationPermissionGranted ? (
                  <SettingsCheckIcon label={t("Разрешено")} />
                ) : (
                  <Button
                    variant="secondary"
                    size="small"
                    label={t("Настроить")}
                    onClick={handleOpenAppNotificationSettings}
                  />
                )
              }
            />
          )}
        </SettingsGroup>
        <SettingsGroup title={t("Электронная почта")}>
          <SettingsRow
            inline
            label={t("Email уведомления")}
            description={t("Получать напоминания о платежах по email")}
            control={
              <ToggleSwitch
                checked={emailNotifications}
                onChange={handleEmailNotificationsChange}
                disabled={isUpdatingPreferences}
              />
            }
          />
        </SettingsGroup>

        {(emailNotifications || notificationMode !== "none") && (
          <SettingsGroup title={t("Расписание")}>
            <SettingsRow
              inline
              label={t("Напоминать в")}
              description={t("Местное время для напоминаний, сводок и обновлений")}
              htmlFor="notificationTime-hours"
              control={
                <TimeInput
                  id="notificationTime"
                  value={notificationTime}
                  onChange={handleNotificationTimeChange}
                />
              }
            />
          </SettingsGroup>
        )}
      </div>
    </div>
  );
};

export default NotificationsSection;
