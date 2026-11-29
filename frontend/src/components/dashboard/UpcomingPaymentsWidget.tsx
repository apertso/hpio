// src/components/dashboard/UpcomingPaymentsWidget.tsx
import React from "react";
import { Link } from "react-router-dom";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { useLanguage } from "../../context/LanguageContext";
import { PaymentData } from "../../types/paymentData";
import CompactPaymentList, {
  compactRowBodyClass,
  compactRowClass,
} from "./CompactPaymentList";

interface UpcomingPaymentsWidgetProps {
  /** Ближайшие платежи (сегодня и позже) в хронологическом порядке */
  payments: PaymentData[];
  /** Первая загрузка: показываем заглушку той же высоты */
  isLoading?: boolean;
  /** Идёт обновление уже показанных данных */
  isRefreshing?: boolean;
  error?: string | null;
  onOpen: (id: string) => void;
  onComplete: (payment: PaymentData) => void;
  onDelete: (payment: PaymentData) => void;
  /** Подсвеченная строка (пока открыта мобильная панель действий) */
  selectedId?: string | null;
  /** Сколько строк рисовать в заглушке */
  skeletonRows?: number;
}

/**
 * Компактный виджет главной: несколько ближайших платежей и переход ко всем платежам.
 */
const UpcomingPaymentsWidget: React.FC<UpcomingPaymentsWidgetProps> = ({
  payments,
  isLoading = false,
  isRefreshing = false,
  error = null,
  onOpen,
  onComplete,
  onDelete,
  selectedId = null,
  skeletonRows = 5,
}) => {
  const { t } = useLanguage();

  const header = (
    <header className="flex h-9 items-center justify-between gap-3">
      <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-50">
        {t("Ближайшие платежи")}
      </h2>
      <Link
        to="/payments"
        className="-mr-2 inline-flex h-7 items-center gap-0.5 rounded-md pl-2 pr-1.5 text-sm text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/[0.06] dark:hover:text-gray-100 cursor-pointer"
      >
        {t("Смотреть все")}
        <ChevronRightIcon aria-hidden="true" className="size-3.5" />
      </Link>
    </header>
  );

  if (isLoading) {
    return (
      <section className="min-w-0" aria-busy="true">
        {header}
        {/* Заглушка повторяет форму строк, чтобы при появлении данных ничего не прыгало */}
        <ul className="ui-skeleton-delayed mt-1">
          {Array.from({ length: skeletonRows }).map((_, i) => (
            <li key={i} className="group/item">
              <div className={compactRowClass}>
                <span className="size-9 shrink-0 rounded-full bg-gray-100 animate-pulse dark:bg-white/[0.06]" />
                <span className={compactRowBodyClass}>
                  <span className="min-w-0 flex-1 space-y-1.5">
                    <span
                      className="block h-3 rounded-sm bg-gray-100 animate-pulse dark:bg-white/[0.06]"
                      style={{ width: `${[9, 7, 10, 8, 6][i % 5]}rem` }}
                    />
                    <span className="block h-2.5 w-16 rounded-sm bg-gray-100 animate-pulse dark:bg-white/[0.04]" />
                  </span>
                  <span className="h-3 w-16 shrink-0 rounded-sm bg-gray-100 animate-pulse dark:bg-white/[0.06] md:mr-9" />
                </span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section className="min-w-0">
      {header}
      {error ? (
        <div className="ui-alert-error mt-2" role="alert">
          {error}
        </div>
      ) : payments.length === 0 ? (
        <p className="flex h-14 items-center text-sm text-gray-500 dark:text-gray-400">
          {t("Нет предстоящих платежей")}
        </p>
      ) : (
        <CompactPaymentList
          className={`ui-fade-in ui-dim-transition mt-1 ${isRefreshing ? "ui-refreshing" : ""}`}
          items={payments.map((payment) => ({ key: payment.id, payment, occurrences: [payment] }))}
          onOpen={onOpen}
          onComplete={onComplete}
          onDelete={onDelete}
          selectedId={selectedId}
        />
      )}
    </section>
  );
};

export default UpcomingPaymentsWidget;
