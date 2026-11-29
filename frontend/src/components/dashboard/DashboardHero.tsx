// src/components/dashboard/DashboardHero.tsx
import React from "react";
import { CheckCircleIcon } from "@heroicons/react/20/solid";
import { ChevronDownIcon } from "@heroicons/react/24/outline";
import { useLanguage } from "../../context/LanguageContext";
import { PaymentData } from "../../types/paymentData";
import { formatCurrencyTotals, groupCurrencyTotals } from "../../utils/currencies";
import { PaymentStatusIcon } from "../PaymentRowList";
import Money from "./Money";
import {
  PrimaryActionButton,
  type PagePrimaryAction,
} from "../layout/AppHeader";

interface DashboardHeroProps {
  /** Просроченные платежи */
  overdue: PaymentData[];
  /** Платежи со сроком сегодня */
  dueToday: PaymentData[];
  currency: string;
  /** Раскрыт ли список просроченных платежей под суммой */
  isOverdueOpen: boolean;
  onToggleOverdue: () => void;
  /** id блока со списком просроченных — для aria-controls */
  overdueListId: string;
  /** Данные ещё не пришли: показываем заглушку того же размера вместо «0 ₽» */
  isLoading?: boolean;
  /** Основное действие (добавить платёж) — на десктопе стоит справа, вровень с суммой */
  action?: PagePrimaryAction;
  /**
   * На мобильных кнопка меню плавает слева сверху: подпись «К оплате» встаёт
   * на одну строку с ней, а сумма идёт ниже от обычного края
   */
  wrapMenuButton?: boolean;
}

/**
 * Верх главной страницы: сколько нужно заплатить сейчас (сегодня и просроченное)
 * и вход в список просроченных платежей.
 */
const DashboardHero: React.FC<DashboardHeroProps> = ({
  overdue,
  dueToday,
  currency,
  isOverdueOpen,
  onToggleOverdue,
  overdueListId,
  isLoading = false,
  action,
  wrapMenuButton = false,
}) => {
  const { t, locale } = useLanguage();
  const totals = groupCurrencyTotals([...overdue, ...dueToday]);

  // Подпись стоит на одной высоте с плавающей кнопкой меню (size-10 в полосе h-14, см. HEADER_NAV_BUTTON_CLASS)
  // и в 8px правее неё, а сумма и строка статуса начинаются от обычного края страницы
  const labelClass = `text-sm text-gray-500 dark:text-gray-400 ${
    wrapMenuButton ? "-mt-2 flex min-h-10 items-center pl-11 md:mt-0 md:block md:min-h-0 md:pl-0" : ""
  }`;
  const topRowClass = "flex items-end justify-between gap-4";

  // Кнопка только для десктопа: на мобильных её роль выполняет плавающая кнопка
  const actionButton = action ? (
    <PrimaryActionButton
      action={action}
      className="mb-1.5 hidden md:inline-flex"
    />
  ) : null;

  if (isLoading) {
    return (
      <section aria-busy="true" className="ui-skeleton-delayed">
        <div className={topRowClass}>
          <div>
            <p className={labelClass}>{t("К оплате")}</p>
            <div className="mt-1 flex h-[2.6rem] items-center">
              <div className="h-9 w-56 rounded-md bg-gray-100 animate-pulse dark:bg-white/[0.06]" />
            </div>
          </div>
          {actionButton}
        </div>
        <div className="mt-2 flex h-7 items-center">
          <div className="h-4 w-32 rounded-sm bg-gray-100 animate-pulse dark:bg-white/[0.04]" />
        </div>
      </section>
    );
  }

  const hasOverdue = overdue.length > 0;
  const isAllPaid = !hasOverdue && dueToday.length === 0;

  return (
    <section className="ui-fade-in min-w-0">
      <div className={topRowClass}>
        <div className="min-w-0">
          <p className={labelClass}>{t("К оплате")}</p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-2">
            {(totals.length ? totals : [{ amount: 0, currency }]).map((total, index) => (
              <React.Fragment key={total.currency}>
                {index > 0 && <span className="text-xl text-gray-400">+</span>}
                <Money
                  amount={total.amount}
                  currency={total.currency}
                  className="text-4xl font-semibold tracking-tight text-gray-900 dark:text-gray-50"
                  minorClassName="text-lg font-medium text-gray-400 dark:text-gray-500"
                />
              </React.Fragment>
            ))}
          </div>
        </div>
        {actionButton}
      </div>

      {/* Строка статуса: просроченные раскрываются по нажатию. Если к оплате только
          просроченное, сумма уже показана выше — оставляем одно количество. */}
      {hasOverdue && (
        <button
          type="button"
          onClick={onToggleOverdue}
          aria-expanded={isOverdueOpen}
          aria-controls={overdueListId}
          className="-ml-2 mt-2 inline-flex h-8 max-w-full items-center gap-2 rounded-md px-2 text-sm text-gray-700 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-white/[0.06] dark:hover:text-gray-100 cursor-pointer"
        >
          <PaymentStatusIcon payment={{ status: "overdue" } as PaymentData} />
          <span className="font-medium">
            {t("Просрочено")}: <span className="tabular-nums">{overdue.length}</span>
          </span>
          {dueToday.length > 0 && (
            <span className="truncate tabular-nums text-gray-500 dark:text-gray-400">
              <span aria-hidden="true" className="mr-2 text-gray-300 dark:text-gray-600">·</span>
              {formatCurrencyTotals(overdue, locale)}
            </span>
          )}
          <ChevronDownIcon
            aria-hidden="true"
            className={`size-3.5 shrink-0 text-gray-400 transition-transform dark:text-gray-500 ${
              isOverdueOpen ? "rotate-180" : ""
            }`}
          />
        </button>
      )}
      {isAllPaid && (
        <p className="mt-2 flex h-8 items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400">
          <CheckCircleIcon className="size-4 text-green-600 dark:text-green-400" />
          {t("Всё оплачено — можно выдохнуть")}
        </p>
      )}
    </section>
  );
};

export default DashboardHero;
