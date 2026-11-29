import { formatInTimeZone } from "date-fns-tz";
import logger from "../config/logger";
import type { UserInstance } from "../models/User";
import { getNotificationUsers, withNotificationUser } from "./authService";
import { sendPaymentReminderEmail } from "./emailService";
import { sendPushNotification } from "./fcmService";
import { getPaymentsDueForReminder, getRecordedSpending } from "./paymentService";
import {
  hasCompatibleUpdate,
  insightPeriods,
  isNewerVersion,
  optionalNotificationTimeLeft,
  parseAndroidRelease,
  type AndroidRelease,
} from "./androidNotificationPolicy";

const HOUR_MS = 3_600_000;
let releaseCache: { expiresAt: number; release: Promise<AndroidRelease | null> } | undefined;
let running = false;

function latestAnnouncedRelease(): Promise<AndroidRelease | null> {
  if (releaseCache && Date.now() < releaseCache.expiresAt) return releaseCache.release;
  const release = (async (): Promise<AndroidRelease | null> => {
    try {
      const response = await fetch("https://api.github.com/repos/apertso/hpio/releases/latest", {
        headers: { Accept: "application/vnd.github+json", "User-Agent": "HPIO-notifications" },
        signal: AbortSignal.timeout(5000),
      });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
      return parseAndroidRelease(await response.json());
    } catch (error: unknown) {
      logger.warn("Could not check for Android release notifications", error);
      return null;
    }
  })();
  releaseCache = { expiresAt: Date.now() + 5 * 60_000, release };
  return release;
}

async function sendForUser(user: UserInstance, now: Date, localDate: string): Promise<void> {
  const device = user.androidNotificationDevice;
  const fcmToken = user.notificationMode === "none" ? null : user.fcmToken;
  const delivery = { ...user.scheduledNotificationDelivery };
  const en = device?.language === "en";
  const locale = en ? "en-US" : "ru-RU";
  const money = (amount: number, currency: string): string =>
    new Intl.NumberFormat(locale, { style: "currency", currency: /^[A-Z]{3}$/.test(currency) ? currency : "RUB" }).format(amount);

  if (user.emailNotifications || (fcmToken && (!device || device.allowed.reminder))) {
    const payments = await getPaymentsDueForReminder(user.id, localDate);
    const sentIds = new Set(delivery.reminderDate === localDate ? delivery.reminderIds : []);
    const emailedIds = new Set(delivery.reminderDate === localDate ? delivery.emailReminderIds : []);
    for (const payment of payments) {
      const currency = payment.currency || "RUB";
      if (user.emailNotifications && !emailedIds.has(payment.id)) {
        const sent = await sendPaymentReminderEmail(user.email, user.name, payment.title, payment.amount, payment.dueDate, currency);
        if (sent) emailedIds.add(payment.id);
      }
      if (!fcmToken || device?.allowed.reminder === false || sentIds.has(payment.id)) continue;
      const amount = money(payment.amount, currency);
      const sent = await sendPushNotification(fcmToken, {
        title: en ? "Payment reminder" : "Напоминание о платеже",
        body: en ? `“${payment.title}” is due today · ${amount}`
          : `Сегодня нужно оплатить «${payment.title}» на сумму ${amount}`,
      }, device ? {
        userId: user.id, kind: "reminder", key: `${localDate}/${payment.id}`, ttl: 4 * HOUR_MS,
      } : undefined);
      if (sent) sentIds.add(payment.id);
    }
    if (sentIds.size || emailedIds.size) {
      delivery.reminderDate = localDate;
      delivery.reminderIds = [...sentIds];
      delivery.emailReminderIds = [...emailedIds];
      user.scheduledNotificationDelivery = delivery;
    }
  }

  const timeLeft = optionalNotificationTimeLeft(now, user.createdAt, user.lastActiveAt);
  if (!fcmToken || !device || !timeLeft) return;
  const ttl = Math.min(timeLeft, 4 * HOUR_MS);
  if (delivery.insightDate === localDate) return;

  const periods = insightPeriods(localDate, user.notificationMode);
  const periodKey = periods && `${periods.current.start}/${periods.current.end}`;
  if (device.allowed.insight && periods && periodKey && delivery.insightPeriod !== periodKey) {
    const spending = (period: typeof periods.current): ReturnType<typeof getRecordedSpending> =>
      getRecordedSpending(user.id, period.start, period.end, user.timezone, user.preferredCurrency, localDate);
    const total = await spending(periods.current);
    if (total !== null) {
      const baseline = await spending(periods.previous);
      const monthly = user.notificationMode === "minimal";
      const amount = money(total.amount, total.currency);
      let body = en
        ? `You recorded ${amount} in spending ${monthly ? "last month" : "last week"}.`
        : `За прошл${monthly ? "ый месяц" : "ую неделю"} вы записали расходы на ${amount}.`;
      if (baseline !== null) {
        const change = money(Math.abs(total.amount - baseline.amount), total.currency);
        const decreased = total.amount < baseline.amount;
        body += total.amount === baseline.amount
          ? en ? " Spending stayed the same." : " Расходы не изменились."
          : en ? ` ${change} ${decreased ? "less" : "more"} than the period before.`
            : ` На ${change} ${decreased ? "меньше" : "больше"}, чем за предыдущий период.`;
      }
      if (await sendPushNotification(fcmToken, {
        title: en ? "Spending summary" : "Итоги расходов",
        body,
        data: { mode: user.notificationMode },
      }, { userId: user.id, kind: "insight", key: periodKey, ttl })) {
        delivery.insightDate = localDate;
        delivery.insightPeriod = periodKey;
        user.scheduledNotificationDelivery = { ...delivery };
      }
      return;
    }
  }

  if (!device.allowed.update) return;
  const release = await latestAnnouncedRelease();
  if (!release || !hasCompatibleUpdate(release, device)) return;
  if (delivery.release?.installationId === device.installationId &&
    !isNewerVersion(release.version, delivery.release.version)) return;

  if (await sendPushNotification(fcmToken, {
    title: en ? "App update available" : "Доступно обновление",
    body: en ? `Version ${release.version} is ready to install.`
      : `Версия ${release.version} готова к установке.`,
  }, { userId: user.id, kind: "update", key: release.version, ttl })) {
    user.scheduledNotificationDelivery = { ...delivery, release: { installationId: device.installationId, version: release.version } };
  }
}

export async function sendScheduledNotifications(): Promise<void> {
  if (running) return;
  running = true;
  try {
    const now = new Date();
    for (const scheduled of await getNotificationUsers()) {
      try {
        if (formatInTimeZone(now, scheduled.timezone, "HH:mm") !== scheduled.notificationTime) continue;
        await withNotificationUser(scheduled.id, async (user) => {
          if (!user.isVerified || user.timezone !== scheduled.timezone ||
            user.notificationTime !== scheduled.notificationTime) return;
          try {
            await sendForUser(user, now, formatInTimeZone(now, user.timezone, "yyyy-MM-dd"));
          } catch (error: unknown) {
            // Сохраняем отправленные напоминания, даже если построение сводки завершилось ошибкой.
            logger.error(`Scheduled notification processing failed for user ${user.id}`, error);
          }
        });
      } catch (error: unknown) {
        logger.error(`Scheduled notifications failed for user ${scheduled.id}`, error);
      }
    }
  } finally {
    running = false;
  }
}
