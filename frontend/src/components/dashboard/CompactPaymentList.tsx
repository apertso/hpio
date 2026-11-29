// src/components/dashboard/CompactPaymentList.tsx
import React, { useMemo, useState } from "react";
import {
  ArrowsPointingInIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  PencilIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { useLanguage } from "../../context/LanguageContext";
import { PaymentData } from "../../types/paymentData";
import { formatCurrencyTotals, formatMoney } from "../../utils/currencies";
import { parseCalendarDate } from "../../utils/dateUtils";
import type { PaymentRowItem } from "../../utils/groupOverduePayments";
import { DropdownOption } from "../DropdownButton";
import PaymentIconBadge from "../PaymentIconBadge";
import { RowActions } from "../Table";
import { daysUntil, dueToneClass, useDueLabel } from "../../hooks/useDueLabel";

interface CompactPaymentListProps {
  /** Строки списка; пропущенные периоды одной серии — одна строка с несколькими платежами */
  items: PaymentRowItem[];
  /** "overdue" — срок подсвечивается красным */
  tone?: "upcoming" | "overdue";
  onOpen: (id: string) => void;
  onComplete: (payment: PaymentData) => void;
  onDelete: (payment: PaymentData) => void;
  /** Выполнить все пропущенные периоды серии */
  onCompleteSeries?: (occurrences: PaymentData[]) => void;
  /** Оплатить пропущенные периоды серии одним платежом */
  onMergeSeries?: (occurrences: PaymentData[]) => void;
  /** Подсвеченная строка (пока открыта мобильная панель действий) */
  selectedId?: string | null;
  className?: string;
}


// Общая сетка строки: цветная иконка платежа в мягком круге, название и срок, сумма справа.
// Разделитель начинается от текста, а не от иконки — так список выглядит легче.
export const compactRowClass =
  "group flex h-14 items-center gap-3 -mx-3 px-3 md:-mx-2 md:px-2 md:rounded-md transition-colors";
export const compactRowBodyClass =
  "flex min-w-0 flex-1 items-center gap-6 self-stretch border-b border-black/[0.06] group-last/item:border-b-0 dark:border-white/[0.06]";
const interactiveRowClass =
  "cursor-pointer active:bg-black/[0.03] md:hover:bg-gray-50 dark:active:bg-white/[0.04] md:dark:hover:bg-white/[0.025] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500";
const selectedRowClass = "bg-black/[0.04] dark:bg-white/[0.05]";
// Вложенные строки (периоды серии) начинаются от колонки текста: отступ строки + круг 2.25rem + зазор 0.75rem
const nestedInsetClass = "pl-[3.75rem] md:pl-[3.5rem]";

/**
 * Компактный список платежей для виджетов главной страницы.
 */
const CompactPaymentList: React.FC<CompactPaymentListProps> = ({
  items,
  tone = "upcoming",
  onOpen,
  onComplete,
  onDelete,
  onCompleteSeries,
  onMergeSeries,
  selectedId = null,
  className = "",
}) => {
  const { t, locale } = useLanguage();
  // Раскрытые строки серий с пропущенными периодами
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggle = (key: string): void =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const dueLabel = useDueLabel();
  const longDate = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }),
    [locale]
  );

  const buildActions = (payment: PaymentData): DropdownOption[] => [
    { label: t("Редактировать"), onClick: () => onOpen(payment.id), icon: <PencilIcon /> },
    { label: t("Выполнить"), onClick: () => onComplete(payment), icon: <CheckCircleIcon /> },
    { label: t("Удалить"), onClick: () => onDelete(payment), icon: <TrashIcon /> },
  ];

  const buildSeriesActions = (item: PaymentRowItem): DropdownOption[] => [
    ...(onMergeSeries
      ? [{ label: t("Оплатить одним платежом"), onClick: () => onMergeSeries(item.occurrences), icon: <ArrowsPointingInIcon /> }]
      : []),
    ...(onCompleteSeries
      ? [{ label: t("Выполнить все ({1})", item.occurrences.length), onClick: () => onCompleteSeries(item.occurrences), icon: <CheckCircleIcon /> }]
      : []),
    { label: t("Редактировать"), onClick: () => onOpen(item.payment.id), icon: <PencilIcon /> },
    { label: t("Удалить"), onClick: () => onDelete(item.payment), icon: <TrashIcon /> },
  ];

  // Нажатие Enter/пробела на строке-кнопке
  const onRowKeyDown = (action: () => void) => (e: React.KeyboardEvent<HTMLElement>): void => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      action();
    }
  };

  // Раскрытая серия: пропущенные периоды по датам и общие действия
  const renderOccurrences = (item: PaymentRowItem, totalText: string): React.ReactNode => (
    <ul
      aria-label={t("Пропущенные платежи: {1}", item.occurrences.length)}
      className="border-b border-black/[0.06] pb-1 group-last/item:border-b-0 dark:border-white/[0.06]"
    >
      {item.occurrences.map((occurrence) => {
        const isActionable = !occurrence.isVirtual;
        return (
          <li key={occurrence.id}>
            <div
              role={isActionable ? "button" : undefined}
              tabIndex={isActionable ? 0 : undefined}
              onClick={isActionable ? () => onOpen(occurrence.id) : undefined}
              onKeyDown={isActionable ? onRowKeyDown(() => onOpen(occurrence.id)) : undefined}
              aria-selected={selectedId === occurrence.id || undefined}
              className={`group flex h-10 items-center gap-6 -mx-3 pr-3 md:-mx-2 md:pr-2 md:rounded-md text-sm transition-colors ${nestedInsetClass} ${
                isActionable ? `${interactiveRowClass} text-gray-700 dark:text-gray-300` : "text-gray-500 dark:text-gray-400"
              } ${selectedId === occurrence.id ? selectedRowClass : ""}`}
            >
              <span className="min-w-0 flex-1 truncate tabular-nums">
                {longDate.format(parseCalendarDate(occurrence.dueDate))}
              </span>
              <span className="shrink-0 tabular-nums">
                {formatMoney(occurrence.amount, locale, occurrence.currency)}
              </span>
              <span className="-ml-4 hidden w-7 shrink-0 md:block" onClick={(e) => e.stopPropagation()}>
                {isActionable && <RowActions options={buildActions(occurrence)} />}
              </span>
            </div>
          </li>
        );
      })}
      {onMergeSeries && (
        <li>
          <button
            type="button"
            onClick={() => onMergeSeries(item.occurrences)}
            className={`flex h-10 w-[calc(100%+1.5rem)] items-center gap-2 -mx-3 pr-3 text-left text-sm font-medium text-indigo-600 transition-colors hover:bg-gray-50 dark:text-indigo-400 dark:hover:bg-white/[0.025] cursor-pointer md:-mx-2 md:w-[calc(100%+1rem)] md:rounded-md md:pr-2 ${nestedInsetClass}`}
          >
            <ArrowsPointingInIcon className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{t("Оплатить одним платежом")}</span>
            <span className="shrink-0 tabular-nums">{totalText}</span>
            <span className="hidden w-7 shrink-0 md:block" aria-hidden="true" />
          </button>
        </li>
      )}
      {onCompleteSeries && (
        <li>
          <button
            type="button"
            onClick={() => onCompleteSeries(item.occurrences)}
            className={`flex h-10 w-[calc(100%+1.5rem)] items-center gap-2 -mx-3 pr-3 text-left text-sm text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/[0.025] dark:hover:text-gray-100 cursor-pointer md:-mx-2 md:w-[calc(100%+1rem)] md:rounded-md md:pr-2 ${nestedInsetClass}`}
          >
            <CheckCircleIcon className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{t("Отметить все выполненными")}</span>
          </button>
        </li>
      )}
    </ul>
  );

  return (
    <ul data-mobile-payment-list className={className}>
      {items.map((item) => {
        const { payment, occurrences } = item;
        const isSeries = occurrences.length > 1;
        const isExpanded = isSeries && expanded.has(item.key);
        const due = parseCalendarDate(occurrences[0].dueDate);
        const dueText = dueLabel(due);
        const isToday = daysUntil(due) === 0;
        // Виртуальные (ещё не созданные) экземпляры серии открыть нельзя; строку серии — можно
        const isActionable = isSeries || !payment.isVirtual;
        const isSelected = !isSeries && selectedId === payment.id;
        const amountText = isSeries
          ? formatCurrencyTotals(occurrences, locale)
          : formatMoney(payment.amount, locale, payment.currency);
        const seriesLabel = t("Пропущенные платежи: {1}", occurrences.length);
        const activate = (): void => {
          if (isSeries) toggle(item.key);
          else if (isActionable) onOpen(payment.id);
        };
        const dueClass = dueToneClass(tone === "overdue" ? "overdue" : isToday ? "today" : null);

        return (
          <li key={item.key} className="group/item">
            <div
              role={isActionable ? "button" : undefined}
              tabIndex={isActionable ? 0 : undefined}
              onClick={activate}
              onKeyDown={isActionable ? onRowKeyDown(activate) : undefined}
              aria-expanded={isSeries ? isExpanded : undefined}
              aria-selected={isSelected || undefined}
              className={`${compactRowClass} ${isActionable ? interactiveRowClass : ""} ${
                isSelected ? selectedRowClass : ""
              }`}
            >
              <PaymentIconBadge payment={payment} />
              <span className={`${compactRowBodyClass} ${isExpanded ? "border-b-0" : ""}`}>
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="truncate text-sm font-medium text-gray-900 dark:text-gray-50"
                      title={payment.title}
                    >
                      {payment.title}
                    </span>
                    {isSeries && (
                      <span
                        title={seriesLabel}
                        aria-label={seriesLabel}
                        className="inline-flex h-[18px] shrink-0 items-center gap-0.5 rounded-sm bg-red-50 pl-1 pr-0.5 text-xs font-medium tabular-nums text-red-600 dark:bg-red-500/10 dark:text-red-400"
                      >
                        ×{occurrences.length}
                        <ChevronDownIcon
                          aria-hidden="true"
                          className={`size-3 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                        />
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                    <span className={`tabular-nums ${dueClass}`}>{dueText}</span>
                  </span>
                </span>
                <span className="shrink-0 text-sm font-medium tabular-nums text-gray-900 dark:text-gray-50">
                  {amountText}
                </span>
                <span className="-ml-4 hidden w-7 shrink-0 md:block" onClick={(e) => e.stopPropagation()}>
                  {isActionable && (
                    <RowActions options={isSeries ? buildSeriesActions(item) : buildActions(payment)} />
                  )}
                </span>
              </span>
            </div>
            {isExpanded && renderOccurrences(item, amountText)}
          </li>
        );
      })}
    </ul>
  );
};

export default CompactPaymentList;
