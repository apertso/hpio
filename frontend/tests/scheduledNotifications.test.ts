import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { UserInstance } from "../../backend/src/models/User";

const mocks = vi.hoisted(() => ({
  users: vi.fn(),
  withUser: vi.fn(),
  reminders: vi.fn(),
  spending: vi.fn(),
  email: vi.fn(),
  push: vi.fn(),
}));

vi.mock("../../backend/src/services/authService", () => ({
  getNotificationUsers: mocks.users,
  withNotificationUser: mocks.withUser,
}));
vi.mock("../../backend/src/services/paymentService", () => ({
  getPaymentsDueForReminder: mocks.reminders,
  getRecordedSpending: mocks.spending,
}));
vi.mock("../../backend/src/services/emailService", () => ({
  sendPaymentReminderEmail: mocks.email,
}));
vi.mock("../../backend/src/services/fcmService", () => ({
  sendPushNotification: mocks.push,
}));

describe("плановые уведомления", () => {
  let user: Partial<UserInstance>;
  let run: () => Promise<void>;

  beforeEach(async () => {
    vi.resetAllMocks();
    vi.resetModules();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T06:30:00Z"));
    user = {
      id: "account",
      isVerified: true,
      notificationMode: "standard",
      notificationTime: "09:30",
      timezone: "Europe/Moscow",
      createdAt: new Date("2026-10-01T00:00:00Z"),
      lastActiveAt: new Date("2026-11-29T07:00:00Z"),
      preferredCurrency: "RUB",
      fcmToken: "test-token",
      androidNotificationDevice: {
        installationId: "test-device",
        version: "1.4.0",
        arch: "aarch64",
        language: "en",
        allowed: { reminder: true, insight: true, update: true },
      },
    };
    mocks.users.mockResolvedValue([user]);
    mocks.withUser.mockImplementation(async (_id: string, send: (value: Partial<UserInstance>) => Promise<void>) => {
      await send(user);
    });
    mocks.reminders.mockResolvedValue([]);
    mocks.push.mockResolvedValue(true);
    mocks.email.mockResolvedValue(true);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        tag_name: "v1.5.0",
        body: "<!-- hpio-notify-android -->",
        assets: [{ state: "uploaded", name: "app-arm64-release.apk" }],
      }),
    }));
    run = (await import("../../backend/src/services/scheduledNotificationService")).sendScheduledNotifications;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("отправляет сводку один раз и откладывает обновление до следующего дня", async () => {
    mocks.spending.mockResolvedValueOnce({ amount: 1200, currency: "RUB" })
      .mockResolvedValueOnce({ amount: 2000, currency: "RUB" });

    await Promise.all([run(), run()]);
    await run();
    expect(mocks.spending).toHaveBeenNthCalledWith(1, "account", "2026-11-23", "2026-11-29", "Europe/Moscow", "RUB", "2026-11-30");
    expect(mocks.push).toHaveBeenCalledExactlyOnceWith(
      "test-token",
      expect.objectContaining({ body: expect.stringContaining("less than the period before") }),
      expect.objectContaining({ kind: "insight" }),
    );
    expect(fetch).not.toHaveBeenCalled();

    vi.setSystemTime(new Date("2026-12-01T06:30:00Z"));
    await run();
    await run();
    expect(mocks.push).toHaveBeenCalledTimes(2);
    expect(mocks.push).toHaveBeenLastCalledWith(
      "test-token", expect.anything(), expect.objectContaining({ kind: "update", key: "1.5.0" }),
    );
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("учитывает режим Android отдельно от почтовых напоминаний", async () => {
    user.notificationMode = "none";
    user.emailNotifications = true;
    mocks.reminders.mockResolvedValue([{ id: "due-today", title: "Rent", amount: 100, dueDate: "2026-11-30" }]);
    await run();
    await run();
    expect(mocks.email).toHaveBeenCalledTimes(1);
    expect(mocks.push).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("после перерыва оставляет только явно выбранные напоминания", async () => {
    user.lastActiveAt = new Date("2026-10-30T06:30:00Z");
    mocks.reminders.mockResolvedValue([{ id: "due-today", title: "Rent", amount: 100, dueDate: "2026-11-30" }]);
    await run();
    await run();
    expect(mocks.push).toHaveBeenCalledExactlyOnceWith(
      "test-token", expect.anything(), expect.objectContaining({ kind: "reminder", key: "2026-11-30/due-today" }),
    );
    expect(mocks.spending).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
});
