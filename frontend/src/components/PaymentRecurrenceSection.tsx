import { useLanguage } from "../context/LanguageContext";
import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";
import DatePicker from "./DatePicker";
import { PaymentFormInputs } from "./PaymentForm";
import Select, { SelectOption } from "./Select";
import { NumberField } from "./Input";
import ToggleSwitch from "./ToggleSwitch";
import SegmentedControl, { SegmentedControlOption } from "./SegmentedControl";
import { CalendarIcon, HashtagIcon } from "@heroicons/react/24/outline";
import { formatDateForDisplay } from "../utils/dateUtils";

// --- Типы и константы ---
type Period = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";

const weekDays = [
  { value: "MO", label: "Пн" },
  { value: "TU", label: "Вт" },
  { value: "WE", label: "Ср" },
  { value: "TH", label: "Чт" },
  { value: "FR", label: "Пт" },
  { value: "SA", label: "Сб" },
  { value: "SU", label: "Вс" },
];

const weekDayOptions: SelectOption[] = [
  { value: "MO", label: "Понедельник" },
  { value: "TU", label: "Вторник" },
  { value: "WE", label: "Среда" },
  { value: "TH", label: "Четверг" },
  { value: "FR", label: "Пятница" },
  { value: "SA", label: "Суббота" },
  { value: "SU", label: "Воскресенье" },
];

const nthWeekOptions: SelectOption[] = [
  { value: "1", label: "Первый" },
  { value: "2", label: "Второй" },
  { value: "3", label: "Третий" },
  { value: "4", label: "Четвертый" },
  { value: "-1", label: "Последний" },
];

const endTypeOptions: SegmentedControlOption<"NEVER" | "UNTIL" | "COUNT">[] = [
  { value: "NEVER", label: "Бессрочно" },
  { value: "UNTIL", label: "До даты" },
  { value: "COUNT", label: "Кол-во раз" },
];

const frequencyOptions: SegmentedControlOption<Period>[] = [
  { value: "DAILY", label: "День" },
  { value: "WEEKLY", label: "Неделя" },
  { value: "MONTHLY", label: "Месяц" },
  { value: "YEARLY", label: "Год" },
];

interface RecurrenceState {
  interval: number;
  freq: Period;
  byday: string[]; // e.g., ['MO', 'WE']
  monthday_type: "BYMONTHDAY" | "BYSETPOS";
  bymonthday: number;
  bysetpos: number;
  byday_pos: string; // e.g., 'MO' for the Nth Monday
  end_type: "NEVER" | "UNTIL" | "COUNT";
  until: Date | null;
  count: number;
}

interface PaymentRecurrenceSectionProps {
  onRuleChange: (rule: string | null) => void;
  isSubmitting: boolean;
  currentRule?: PaymentFormInputs["recurrenceRule"];
  dueDate?: PaymentFormInputs["dueDate"];
  // Компонент всегда показывает настройки повторения без переключателя
}

const weekdayMap = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

// Function to parse RRULE string into state
const parseRrule = (
  rrule: string | null | undefined
): Partial<RecurrenceState> => {
  if (!rrule) return {};
  const state: Partial<RecurrenceState> = {};
  const bydayValues: string[] = [];

  rrule.split(";").forEach((part) => {
    const [key, value] = part.split("=");
    switch (key) {
      case "FREQ": {
        // Map old values to new ones for backward compatibility
        let mappedFreq = value;
        if (value === "DAY") mappedFreq = "DAILY";
        else if (value === "WEEK") mappedFreq = "WEEKLY";
        else if (value === "MONTH") mappedFreq = "MONTHLY";
        else if (value === "YEAR") mappedFreq = "YEARLY";
        state.freq = mappedFreq as Period;
        break;
      }
      case "INTERVAL":
        state.interval = parseInt(value, 10);
        break;
      case "BYDAY":
        bydayValues.push(...value.split(","));
        break;
      case "BYMONTHDAY":
        state.monthday_type = "BYMONTHDAY";
        state.bymonthday = parseInt(value, 10);
        break;
      case "BYSETPOS":
        state.monthday_type = "BYSETPOS";
        state.bysetpos = parseInt(value, 10);
        break;
      case "UNTIL": {
        // Move variable declarations outside the case block
        const untilValue = value;
        const year = untilValue.substring(0, 4);
        const month = untilValue.substring(4, 6);
        const day = untilValue.substring(6, 8);
        state.end_type = "UNTIL";
        state.until = new Date(`${year}-${month}-${day}T12:00:00Z`); // Use midday to avoid timezone issues
        break;
      }
      case "COUNT":
        state.end_type = "COUNT";
        state.count = parseInt(value, 10);
        break;
    }
  });

  if (state.monthday_type === "BYSETPOS") {
    state.byday_pos = bydayValues[0];
  } else {
    state.byday = bydayValues;
  }

  return state;
};

// 1. Добавляем функцию генерации RRULE
const generateRuleFromState = (state: RecurrenceState): string | null => {
  // Recurrence is always enabled when this component is rendered
  let rule = `FREQ=${state.freq};INTERVAL=${state.interval}`;
  if (state.freq === "WEEKLY" && state.byday.length > 0) {
    rule += `;BYDAY=${state.byday.join(",")}`;
  }
  if (state.freq === "MONTHLY") {
    if (state.monthday_type === "BYMONTHDAY") {
      rule += `;BYMONTHDAY=${state.bymonthday}`;
    } else {
      rule += `;BYDAY=${state.byday_pos};BYSETPOS=${state.bysetpos}`;
    }
  }
  if (state.end_type === "UNTIL" && state.until) {
    const utcDate = new Date(
      Date.UTC(
        state.until.getFullYear(),
        state.until.getMonth(),
        state.until.getDate(),
        23,
        59,
        59
      )
    );
    rule += `;UNTIL=${
      utcDate.toISOString().replace(/[-:.]/g, "").slice(0, -3) + "Z"
    }`;
  }
  if (state.end_type === "COUNT") {
    rule += `;COUNT=${state.count}`;
  }
  return rule;
};

// Строит полное состояние из RRULE с подстановкой значений по умолчанию от даты платежа
const buildStateFromRule = (
  rule: string | null | undefined,
  dueDate: Date | null | undefined
): RecurrenceState => {
  const initialWeekday = dueDate ? weekdayMap[dueDate.getDay()] : "MO";
  return {
    interval: 1,
    freq: "MONTHLY",
    byday: [initialWeekday],
    monthday_type: "BYMONTHDAY",
    bymonthday: dueDate?.getDate() || new Date().getDate(),
    bysetpos: 1,
    byday_pos: initialWeekday,
    end_type: "NEVER",
    until: null,
    count: 10,
    ...parseRrule(rule),
  };
};

const PaymentRecurrenceSection: React.FC<PaymentRecurrenceSectionProps> = ({
  onRuleChange,
  isSubmitting,
  currentRule,
  dueDate,
}) => {
  const { t, locale } = useLanguage();
  const [state, setState] = useState<RecurrenceState>(() =>
    buildStateFromRule(currentRule, dueDate)
  );
  // Актуальное состояние для синхронных вычислений вне рендера
  const stateRef = useRef<RecurrenceState>(state);
  // Последнее правило, которое компонент сам отправил родителю.
  // Нужно, чтобы не перезаписывать локальное состояние «эхом» собственного изменения
  // (иначе возникает бесконечный цикл и мерцание между значениями).
  const lastEmittedRuleRef = useRef<string | null | undefined>(undefined);
  const dueDateRef = useRef(dueDate);
  dueDateRef.current = dueDate;
  const onRuleChangeRef = useRef(onRuleChange);
  onRuleChangeRef.current = onRuleChange;

  const dueDateWeekday = useMemo(() => {
    return dueDate ? weekdayMap[dueDate.getDay()] : null;
  }, [dueDate]);

  const emitRule = useCallback((next: RecurrenceState): void => {
    const rule = generateRuleFromState(next);
    lastEmittedRuleRef.current = rule;
    onRuleChangeRef.current(rule);
  }, []);

  const updateState = useCallback(
    (part: Partial<RecurrenceState>, triggerRuleChange = false): void => {
      const next = { ...stateRef.current, ...part };
      stateRef.current = next;
      setState(next);
      if (triggerRuleChange) {
        emitRule(next);
      }
    },
    [emitRule]
  );

  // Синхронизация с внешним правилом (например, после reset формы).
  // Собственные изменения компонента пропускаются.
  useEffect(() => {
    if (currentRule && currentRule === lastEmittedRuleRef.current) return;
    const next = buildStateFromRule(currentRule, dueDateRef.current);
    stateRef.current = next;
    setState(next);
    if (!currentRule) {
      // Правила ещё нет — инициализируем его значениями по умолчанию
      emitRule(next);
    }
  }, [currentRule, emitRule]);

  // Синхронизация с изменением даты платежа (сравниваем по значению, а не по ссылке)
  const dueDateTime = dueDate ? dueDate.getTime() : null;
  const prevDueDateTimeRef = useRef(dueDateTime);
  useEffect(() => {
    // При монтировании состояние уже построено с учётом даты — пропускаем
    if (prevDueDateTimeRef.current === dueDateTime) return;
    prevDueDateTimeRef.current = dueDateTime;
    const date = dueDateRef.current;
    if (!date) return;
    const weekday = weekdayMap[date.getDay()];
    const updates: Partial<RecurrenceState> = {
      bymonthday: date.getDate(),
      byday_pos: weekday,
    };
    if (stateRef.current.freq === "WEEKLY") {
      updates.byday = [weekday];
    }
    updateState(updates, true);
  }, [dueDateTime, updateState]);

  const handleWeekdayToggle = useCallback(
    (day: string) => {
      if (day === dueDateWeekday) return;
      const newByday = state.byday.includes(day)
        ? state.byday.filter((d) => d !== day)
        : [...state.byday, day].sort(
            (a, b) => weekdayMap.indexOf(a) - weekdayMap.indexOf(b)
          );
      updateState({ byday: newByday }, true);
    },
    [state.byday, dueDateWeekday, updateState]
  );

  const summary = useMemo(() => {
    const summaryByFrequency = {
      DAILY: ["Каждый день", "Раз в {1} дн."],
      WEEKLY: ["Каждую неделю", "Раз в {1} нед."],
      MONTHLY: ["Каждый месяц", "Раз в {1} мес."],
      YEARLY: ["Каждый год", "Раз в {1} г."],
    };
    const [singular, plural] = summaryByFrequency[state.freq];
    let summaryStr = state.interval === 1 ? t(singular) : t(plural, state.interval);

    if (state.freq === "WEEKLY" && state.byday.length > 0) {
      summaryStr += t(" по: {1}", state.byday
        .map((d) => weekDays.find((wd) => wd.value === d)?.label ?? "")
        .map((label) => t(label))
        .join(", "));
    }

    if (state.freq === "MONTHLY") {
      if (state.monthday_type === "BYMONTHDAY") {
        summaryStr += t(", {1}-го числа", state.bymonthday);
      } else {
        const pos = nthWeekOptions.find((option) => option.value === String(state.bysetpos));
        const day = weekDayOptions.find((option) => option.value === state.byday_pos);
        if (pos && day) {
          const posLabel = t(pos.label).toLowerCase();
          const dayLabel = locale === "ru-RU"
            ? day.label.toLowerCase().replace(/а$/, "у")
            : t(day.label);
          summaryStr += t(", в {1} {2}", posLabel, dayLabel);
        }
      }
    }

    if (state.end_type === "UNTIL" && state.until) {
      summaryStr += t(", до {1}", formatDateForDisplay(state.until, locale));
    } else if (state.end_type === "COUNT") {
      summaryStr += t(", {1} раз", state.count);
    }

    return summaryStr + ".";
  }, [state, t, locale]);

  // Handle frequency change using SegmentedControl (returns T)
  const handleFreqChange = (newFreq: Period) => {
    const newState: Partial<RecurrenceState> = { freq: newFreq };

    if (newFreq === "WEEKLY") {
      if (dueDateWeekday && !state.byday.includes(dueDateWeekday)) {
        newState.byday = [dueDateWeekday, ...state.byday]
          .filter((d, i, a) => a.indexOf(d) === i)
          .sort((a, b) => weekdayMap.indexOf(a) - weekdayMap.indexOf(b));
      } else if (state.byday.length === 0 && dueDateWeekday) {
        newState.byday = [dueDateWeekday];
      }
    }

    updateState(newState, true);
  };

  return (
    <div className="border border-[var(--ui-border)] rounded-lg bg-gray-50/50 dark:bg-white/[0.02] p-4 md:p-5">
      <div className="space-y-6">
        {/* Top Row: Interval and Frequency */}
        <div className="grid grid-cols-1 md:grid-cols-[140px_1fr] gap-6">
          {/* Interval Input */}
          <div>
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">
              {t("Повторять")}
            </label>
            <NumberField
              value={state.interval}
              onChange={(e) =>
                updateState(
                  {
                    interval: Math.max(1, parseInt(e.target.value, 10) || 1),
                  },
                  true
                )
              }
              className="w-full font-medium tabular-nums"
              wrapperClassName="w-full"
              disabled={isSubmitting}
              min={1}
              suffix={state.interval === 1 ? t("раз в") : t("раза в")}
            />
          </div>

          {/* Frequency Selector */}
          <div>
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">
              {t("Периодичность")}
            </label>
            <SegmentedControl
              options={frequencyOptions.map((option) => ({ ...option, label: t(option.label) }))}
              selected={state.freq}
              onChange={handleFreqChange}
              className="w-full"
              optionClassName="flex-1 justify-center"
            />
          </div>
        </div>

        {/* Weekday Selector */}
        {state.freq === "WEEKLY" && (
          <div className="animate-fade-in-up">
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">
              {t("Дни недели")}
            </label>
            <div className="flex justify-between gap-1.5 max-w-sm">
              {weekDays.map((day) => {
                const isSelected = state.byday.includes(day.value);
                const isDueDate = day.value === dueDateWeekday;
                return (
                  <button
                    type="button"
                    key={day.value}
                    onClick={() => handleWeekdayToggle(day.value)}
                    disabled={isDueDate || isSubmitting}
                    className={`
                      size-9 rounded-md text-xs font-medium transition-colors duration-150 flex items-center justify-center
                      ${
                        isSelected
                          ? "border bg-indigo-50 text-indigo-700 border-indigo-300 dark:bg-indigo-500/15 dark:text-indigo-200 dark:border-indigo-400/40"
                          : "border bg-white dark:bg-white/[0.03] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-white/10 hover:border-gray-300 hover:bg-gray-50 dark:hover:bg-white/[0.06]"
                      }
                      ${
                        isDueDate
                          ? "ring-1 ring-indigo-500 cursor-not-allowed"
                          : "cursor-pointer"
                      }
                    `}
                  >
                    {t(day.label)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Monthly Configuration */}
        {state.freq === "MONTHLY" && (
          <div className="bg-[var(--ui-surface)] rounded-lg p-4 border border-[var(--ui-border)] animate-fade-in-up">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-medium text-gray-900 dark:text-gray-200">
                {t("В определенный день недели")}
              </span>
              <ToggleSwitch
                checked={state.monthday_type === "BYSETPOS"}
                onChange={(checked) =>
                  updateState(
                    { monthday_type: checked ? "BYSETPOS" : "BYMONTHDAY" },
                    true
                  )
                }
                disabled={isSubmitting}
              />
            </div>
            {state.monthday_type === "BYSETPOS" ? (
              <div className="grid grid-cols-2 gap-4">
                <Select
                  options={nthWeekOptions.map((option) => ({ ...option, label: t(option.label) }))}
                  value={String(state.bysetpos)}
                  onChange={(v) => updateState({ bysetpos: Number(v) }, true)}
                  disabled={isSubmitting}
                  wrapperClassName="w-full"
                />
                <Select
                  options={weekDayOptions.map((option) => ({ ...option, label: t(option.label) }))}
                  value={state.byday_pos}
                  onChange={(v) =>
                    updateState({ byday_pos: v as string }, true)
                  }
                  disabled={isSubmitting}
                  wrapperClassName="w-full"
                />
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 p-3 rounded-md border border-[var(--ui-border)]">
                <CalendarIcon className="size-4 text-gray-400" />
                <span>
                  {t("Повтор каждое {1}-е число", state.bymonthday)}
                </span>
              </div>
            )}
          </div>
        )}

        {/* End Condition */}
        <div>
          <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">
            {t("Завершение")}
          </label>
          <div className="flex flex-col gap-4">
            <SegmentedControl
              options={endTypeOptions.map((option) => ({ ...option, label: t(option.label) }))}
              selected={state.end_type}
              onChange={(v) => updateState({ end_type: v }, true)}
              className="w-full"
              optionClassName="flex-1 justify-center text-sm py-2"
            />
            <div className="min-h-[50px] flex items-center animate-fade-in">
              {state.end_type === "NEVER" && (
                <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                  {t("Платежи будут создаваться бесконечно")}
                </p>
              )}
              {state.end_type === "UNTIL" && (
                <div className="w-full max-w-xs">
                  <DatePicker
                    mode="single"
                    selected={state.until}
                    onSingleChange={(date) =>
                      updateState({ until: date }, true)
                    }
                    wrapperClassName="w-full"
                    disabled={isSubmitting}
                    inline={false}
                    placeholder={t("Выберите дату окончания")}
                    inputClassName="!bg-white dark:!bg-gray-900"
                  />
                </div>
              )}
              {state.end_type === "COUNT" && (
                <div className="flex items-center gap-3">
                  <NumberField
                    value={state.count}
                    onChange={(e) =>
                      updateState(
                        {
                          count: Math.max(1, parseInt(e.target.value, 10) || 1),
                        },
                        true
                      )
                    }
                    className="w-72"
                    disabled={isSubmitting}
                    min={1}
                    suffix={
                      <>
                        <HashtagIcon className="h-4 w-4 text-gray-400" />
                        <span className="ml-1 text-sm text-gray-600 dark:text-gray-400">
                          {t("платежей всего")}
                        </span>
                      </>
                    }
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Summary Footer */}
        <div className="rounded-lg p-3.5 border border-[var(--ui-border)] bg-[var(--ui-surface)] flex items-start gap-3">
          <div className="mt-0.5 text-indigo-600 dark:text-indigo-400">
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <div>
            <span className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-0.5">
              {t("Итоговое правило")}
            </span>
            <p className="text-sm text-gray-900 dark:text-gray-100 leading-relaxed">
              {summary}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentRecurrenceSection;
