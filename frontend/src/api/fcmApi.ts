import axiosInstance from "./axiosInstance";
import { isTauri } from "../utils/platform";
import logger from "../utils/logger";
import type { Language } from "../i18n/translate";
import type { NotificationMode } from "./userApi";

interface AndroidNotificationDevice {
  installationId: string;
  version: string;
  arch: string;
  allowed: { reminder: boolean; insight: boolean; update: boolean };
}

let pendingConfiguration: Promise<unknown> = Promise.resolve();

export function configureAndroidNotifications(
  userId: string,
  mode: NotificationMode,
  language: Language,
): Promise<AndroidNotificationDevice> {
  const configure = pendingConfiguration.then(async (): Promise<AndroidNotificationDevice> => {
    const { invoke } = await import("@tauri-apps/api/core");
    const result = await invoke<string>("configure_android_notifications", {
      settings: JSON.stringify({ userId, mode, language }),
    });
    return JSON.parse(result) as AndroidNotificationDevice;
  });
  pendingConfiguration = configure.catch(() => {});
  return configure;
}

/**
 * Gets the FCM token from the device (Android only)
 */
export async function getFcmToken(): Promise<string | null> {
  // Only attempt to call Tauri APIs if actually running in Tauri
  if (!isTauri()) {
    return null;
  }

  try {
    const { invoke } = await import("@tauri-apps/api/core");
    return await invoke<string | null>("get_fcm_token");
  } catch (error) {
    logger.error("Failed to get FCM token:", error);
    return null;
  }
}

/**
 * Привязывает токен к текущему сеансу. Запрос не сохраняется в очередь офлайн.
 */
export async function registerFcmToken(
  token: string,
  device: AndroidNotificationDevice & { language: Language },
  authToken: string,
  signal: AbortSignal,
): Promise<void> {
  const response = await fetch(axiosInstance.getUri({ url: "/user/fcm-token" }), {
    method: "POST",
    headers: { Authorization: `Bearer ${authToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ token, device }),
    signal,
  });
  if (!response.ok) throw new Error(`FCM registration failed: ${response.status}`);
}

/**
 * Gets pending navigation action from notification click
 */
export async function getPendingNavigation(): Promise<string | null> {
  // Only attempt to call Tauri APIs if actually running in Tauri
  if (!isTauri()) {
    return null;
  }

  try {
    const { invoke } = await import("@tauri-apps/api/core");
    return await invoke<string | null>("get_pending_navigation");
  } catch (error) {
    logger.error("Failed to get pending navigation:", error);
    return null;
  }
}

/**
 * Clears pending navigation action
 */
export async function clearPendingNavigation(): Promise<void> {
  // Only attempt to call Tauri APIs if actually running in Tauri
  if (!isTauri()) {
    return;
  }

  try {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("clear_pending_navigation");
  } catch (error) {
    logger.error("Failed to clear pending navigation:", error);
  }
}
