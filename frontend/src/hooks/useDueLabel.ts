// src/hooks/useDueLabel.ts
import { useCallback, useMemo } from "react";
import { useLanguage } from "../context/LanguageContext";

const DAY_MS = 86400000;
const startOfDay = (d: Date): number =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Тон срока платежа: просрочен, сегодня или обычный */
export type DueTone = "overdue" | "today" | null;

/** Цвет срока «сегодня»: тёплый оранжевый (hsl 28° 90% 38%) держит контраст AA на светлом фоне; в тёмной теме — amber-400 */
export const DUE_TODAY_CLASS = "font-medium text-[#b85b0a] dark:text-amber-400";
/** Цвет срока просроченного платежа */
export const DUE_OVERDUE_CLASS = "text-red-600 dark:text-red-400";

export const dueToneClass = (tone: DueTone): string =>
  tone === "overdue" ? DUE_OVERDUE_CLASS : tone === "today" ? DUE_TODAY_CLASS : "";

/** Сколько календарных дней до срока (отрицательное — срок прошёл) */
export const daysUntil = (due: Date, now: Date = new Date()): number =>
  Math.round((startOfDay(due) - startOfDay(now)) / DAY_MS);

/**
 * Подпись срока платежа, одинаковая во всех списках: «Сегодня», «Завтра», «Вчера»,
 * дальше — дата («1 дек.») и, если нужно, день недели («1 дек., вт»).
 */
export function useDueLabel(): (due: Date, options?: { weekday?: boolean }) => string {
  const { t, locale } = useLanguage();
  const dayMonth = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }),
    [locale]
  );
  const weekday = useMemo(
    () => new Intl.DateTimeFormat(locale, { weekday: "short" }),
    [locale]
  );
  return useCallback(
    (due: Date, options: { weekday?: boolean } = {}): string => {
      const diff = daysUntil(due);
      if (diff === 0) return t("Сегодня");
      if (diff === 1) return t("Завтра");
      if (diff === -1) return t("Вчера");
      return options.weekday === false
        ? dayMonth.format(due)
        : `${dayMonth.format(due)}, ${weekday.format(due)}`;
    },
    [t, dayMonth, weekday]
  );
}
