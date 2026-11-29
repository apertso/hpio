import type { AndroidNotificationDevice, NotificationMode } from "../models/User";

const DAY_MS = 86_400_000;
export const RELEASE_NOTIFICATION_MARKER = "<!-- hpio-notify-android -->";
const APP_VERSION = /^\d+\.\d+\.\d+$/;

export function resolveNotificationMode(
  current: NotificationMode,
  mode: unknown,
  legacyPush?: boolean,
): NotificationMode {
  if (mode === "none" || mode === "minimal" || mode === "standard") return mode;
  if (mode !== undefined) throw new Error("Invalid notification mode.");
  if (legacyPush === false) return "none";
  if (legacyPush === true && current === "none") return "minimal";
  return current;
}

export function optionalNotificationTimeLeft(
  now: Date,
  createdAt: Date,
  lastActiveAt: Date | null,
): number {
  if (now.getTime() - createdAt.getTime() < 7 * DAY_MS || !lastActiveAt) return 0;
  return Math.max(0, lastActiveAt.getTime() + 14 * DAY_MS - now.getTime());
}

export function parseAndroidNotificationDevice(value: unknown): AndroidNotificationDevice | null {
  if (!value || typeof value !== "object") return null;
  const { installationId, version, arch, language, allowed } =
    value as Partial<AndroidNotificationDevice>;
  if (
    typeof installationId !== "string" || !/^[a-f0-9-]{36}$/.test(installationId) ||
    typeof version !== "string" || version.length > 32 || !APP_VERSION.test(version) ||
    typeof arch !== "string" || !/^[\w-]{1,32}$/.test(arch) ||
    (language !== "en" && language !== "ru") ||
    typeof allowed?.reminder !== "boolean" ||
    typeof allowed.insight !== "boolean" || typeof allowed.update !== "boolean"
  ) return null;
  return {
    installationId, version, arch, language,
    allowed: { reminder: allowed.reminder, insight: allowed.insight, update: allowed.update },
  };
}

interface Period { start: string; end: string }

export function insightPeriods(localDate: string, mode: NotificationMode):
  { current: Period; previous: Period } | null {
  // Дата представляет календарный день пользователя. Арифметика в UTC исключает сдвиги из-за DST.
  const date = new Date(`${localDate}T00:00:00Z`);
  const dateString = (day: Date): string => day.toISOString().slice(0, 10);
  if (mode === "standard" && date.getUTCDay() === 1) {
    const daysAgo = (days: number): string => dateString(new Date(date.getTime() - days * DAY_MS));
    return {
      current: { start: daysAgo(7), end: daysAgo(1) },
      previous: { start: daysAgo(14), end: daysAgo(8) },
    };
  }
  if (mode === "minimal" && date.getUTCDate() === 1) {
    const monthDay = (offset: number, day: number): string =>
      dateString(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, day)));
    return {
      current: { start: monthDay(-1, 1), end: monthDay(0, 0) },
      previous: { start: monthDay(-2, 1), end: monthDay(-1, 0) },
    };
  }
  return null;
}

export interface AndroidRelease { version: string; apks: string[] }

export function parseAndroidRelease(value: unknown): AndroidRelease | null {
  if (!value || typeof value !== "object") return null;
  const { tag_name, body, assets } = value as Record<string, unknown>;
  if (typeof tag_name !== "string" || typeof body !== "string" || !Array.isArray(assets)) return null;
  if (!body.split(/\r?\n/).some((line) => line.trim() === RELEASE_NOTIFICATION_MARKER)) return null;
  const version = tag_name.replace(/^v/, "");
  if (!APP_VERSION.test(version)) return null;
  const apks: string[] = [];
  for (const asset of assets) {
    if (!asset || typeof asset !== "object") continue;
    const { state, name } = asset as Record<string, unknown>;
    if (state === "uploaded" && typeof name === "string") apks.push(name);
  }
  return { version, apks };
}

export function isNewerVersion(latest: string, installed: string): boolean {
  const current = installed.split(".").map(Number);
  for (const [i, part] of latest.split(".").entries()) {
    const difference = Number(part) - current[i];
    if (difference !== 0) return difference > 0;
  }
  return false;
}

export function hasCompatibleUpdate(release: AndroidRelease, device: AndroidNotificationDevice): boolean {
  const apk = device.arch === "aarch64" ? "app-arm64-release.apk"
    : device.arch === "armeabi-v7a" ? "app-armv7-release.apk" : null;
  return !!apk && release.apks.includes(apk) && isNewerVersion(release.version, device.version);
}
