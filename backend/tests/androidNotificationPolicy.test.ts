import assert from "node:assert/strict";
import test from "node:test";
import {
  hasCompatibleUpdate,
  insightPeriods,
  optionalNotificationTimeLeft,
  parseAndroidNotificationDevice,
  parseAndroidRelease,
  RELEASE_NOTIFICATION_MARKER,
  resolveNotificationMode,
} from "../src/services/androidNotificationPolicy";

test("старый переключатель сохраняет стандартный режим", () => {
  assert.equal(resolveNotificationMode("none", undefined, true), "minimal");
  assert.equal(resolveNotificationMode("standard", undefined, true), "standard");
  assert.equal(resolveNotificationMode("standard", undefined, false), "none");
  assert.equal(resolveNotificationMode("minimal", undefined), "minimal");
  assert.equal(resolveNotificationMode("none", "standard", false), "standard");
  assert.throws(() => resolveNotificationMode("standard", null), /Invalid notification mode/);
});

test("сводки используют предыдущие полные календарные периоды", () => {
  assert.deepEqual(insightPeriods("2024-03-01", "minimal"), {
    current: { start: "2024-02-01", end: "2024-02-29" },
    previous: { start: "2024-01-01", end: "2024-01-31" },
  });
  assert.deepEqual(insightPeriods("2025-01-06", "standard"), {
    current: { start: "2024-12-30", end: "2025-01-05" },
    previous: { start: "2024-12-23", end: "2024-12-29" },
  });
  assert.equal(insightPeriods("2025-01-07", "standard"), null);
  assert.equal(insightPeriods("2025-01-06", "minimal"), null);
  assert.equal(insightPeriods("2025-01-06", "none"), null);
});

test("необязательные уведомления учитывают срок регистрации и последнюю активность", () => {
  const now = new Date("2026-11-29T09:30:00Z");
  const createdAt = new Date("2026-11-22T09:30:00Z");
  assert.ok(optionalNotificationTimeLeft(now, createdAt, now) > 0);
  assert.equal(optionalNotificationTimeLeft(now, new Date(createdAt.getTime() + 1), now), 0);
  assert.equal(optionalNotificationTimeLeft(now, createdAt, null), 0);
  assert.equal(optionalNotificationTimeLeft(now, createdAt, new Date("2026-11-15T09:30:00Z")), 0);
  assert.equal(optionalNotificationTimeLeft(now, createdAt, new Date("2026-11-15T09:30:00.001Z")), 1);
});

test("обновление требует метки, опубликованного APK и более новой версии", () => {
  const device = parseAndroidNotificationDevice({
    installationId: "bc56eb15-b8b5-4383-8de1-9d3f4bc4d4ce",
    version: "1.9.0",
    arch: "aarch64",
    language: "en",
    allowed: { reminder: false, insight: false, update: true },
  });
  assert.ok(device);
  assert.equal(parseAndroidNotificationDevice({ ...device, allowed: { update: true } }), null);
  const input = {
    tag_name: "v1.10.0",
    body: `Release notes\r\n\r\n${RELEASE_NOTIFICATION_MARKER}\r\n`,
    assets: [
      { name: "app-arm64-release.apk", state: "uploaded" },
      { name: "app-armv7-release.apk", state: "new" },
    ],
  };
  const release = parseAndroidRelease(input);
  assert.ok(release);
  assert.equal(hasCompatibleUpdate(release, device), true);
  assert.equal(hasCompatibleUpdate(release, { ...device, arch: "armeabi-v7a" }), false);
  assert.equal(hasCompatibleUpdate(release, { ...device, version: "1.10.0" }), false);
  assert.equal(hasCompatibleUpdate(release, { ...device, version: "2.0.0" }), false);
  assert.equal(parseAndroidRelease({ ...input, body: "Release notes" }), null);
  assert.equal(parseAndroidRelease({ ...input, tag_name: "v1.10.0-beta" }), null);
});
