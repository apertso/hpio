import axiosInstance from "./axiosInstance";
import { User } from "../context/AuthContext"; // We'll define User interface in AuthContext

export const PHOTO_URL = "/user/profile/photo";

export type NotificationMode = "none" | "minimal" | "standard";

export interface UserStatistics {
  totalUsers: number;
  newUsers: number;
  activeUsers: number;
  pageCount: number;
  users: {
    id: string;
    name: string;
    email: string;
    createdAt: string;
    lastActiveAt: string | null;
  }[];
}

// Data types for API calls
interface UpdateProfileData {
  name?: string;
  email?: string;
  password?: string;
  currentPassword?: string;
  emailNotifications?: boolean;
  pushNotifications?: boolean;
  notificationTime?: string;
  timezone?: string;
  preferredCurrency?: string;
}

const userApi = {
  getStatistics: async (page: number, signal: AbortSignal): Promise<UserStatistics> => {
    const response = await axiosInstance.get<UserStatistics>("/user/statistics", {
      params: { page },
      signal,
    });
    return response.data;
  },

  recordActivity: async (token: string): Promise<void> => {
    // Запрос относится к текущей активности и не ставится в очередь офлайн.
    await fetch(axiosInstance.getUri({ url: "/user/activity" }), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  getProfile: async (): Promise<User> => {
    const response = await axiosInstance.get("/user/profile");
    return response.data;
  },

  // Лёгкий запрос профиля с поддержкой условного GET для обнаружения изменений, например подтверждения email
  getMe: async (
    etag?: string
  ): Promise<{ status: 200; data: User; etag?: string } | { status: 304 }> => {
    const headers: Record<string, string> = {};
    if (etag) headers["If-None-Match"] = etag;
    const response = await axiosInstance.get("/user/me", {
      headers,
      validateStatus: (s) => [200, 304].includes(s),
    });
    if (response.status === 304) {
      return { status: 304 as const };
    }
    return {
      status: 200 as const,
      data: response.data,
      etag:
        (response.headers && (response.headers["etag"] as string)) || undefined,
    };
  },

  updateProfile: async (data: UpdateProfileData): Promise<User> => {
    const response = await axiosInstance.put("/user/profile", data);
    return response.data;
  },

  updateNotificationMode: async (notificationMode: NotificationMode, token: string): Promise<User> => {
    // Изменение режима должно подтверждаться сервером сразу, без отложенной записи.
    const response = await fetch(axiosInstance.getUri({ url: "/user/profile" }), {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ notificationMode }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`Notification preferences update failed: ${response.status}`);
    return response.json() as Promise<User>;
  },

  uploadPhoto: async (formData: FormData): Promise<{ photoPath: string }> => {
    const response = await axiosInstance.post("/user/profile/photo", formData);
    return response.data;
  },

  deleteAccount: async (): Promise<{ message: string }> => {
    const response = await axiosInstance.delete("/user/account");
    return response.data;
  },

  sendTestEmailNotification: async (): Promise<{ message: string }> => {
    const response = await axiosInstance.post("/user/test-email");
    return response.data;
  },
};

export default userApi;
