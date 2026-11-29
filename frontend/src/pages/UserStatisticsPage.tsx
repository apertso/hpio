import { useEffect, useState, type JSX } from "react";
import { ArrowPathIcon, ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/outline";
import userApi, { type UserStatistics } from "../api/userApi";
import { HeaderIconButton, PageContent, PageHeader, Panel } from "../components/layout/Page";
import PageMeta from "../components/PageMeta";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { usePageTitle } from "../context/PageTitleContext";
import { getPageMetadata } from "../utils/pageMetadata";

interface ReportState {
  status: "loading" | "error" | "ready";
  data?: UserStatistics;
  page: number;
}

function StatisticsReport({ data, pagination }: {
  data: UserStatistics;
  pagination: JSX.Element | null;
}): JSX.Element {
  const { t, locale } = useLanguage();
  const { user } = useAuth();
  const number = new Intl.NumberFormat(locale);
  let timeZone = user?.timezone || "UTC";
  try {
    new Intl.DateTimeFormat(locale, { timeZone });
  } catch {
    timeZone = "UTC";
  }
  const date = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", timeZone });
  const clock = new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone });
  const metrics = [
    { label: t("Всего аккаунтов"), value: data.totalUsers },
    { label: t("Новые за 7 дней"), value: data.newUsers },
    { label: t("Активные за 7 дней"), value: data.activeUsers },
  ];

  return (
    <>
      <Panel bodyClassName="p-4 md:p-6">
        <dl className="grid grid-cols-3 gap-x-3 gap-y-1 md:gap-x-6">
          {metrics.map(({ label, value }) => (
            <div key={label} className="row-span-2 grid min-w-0 grid-rows-subgrid">
              <dt className="text-pretty text-sm font-medium text-gray-600 dark:text-gray-400">
                {label}
              </dt>
              <dd className="text-2xl font-semibold tabular-nums text-gray-900 dark:text-gray-50 md:text-3xl">
                {number.format(value)}
              </dd>
            </div>
          ))}
        </dl>
      </Panel>

      <Panel title={t("Список аккаунтов")} actions={pagination}>
        {data.users.length === 0 ? (
          <p className="p-4 text-sm text-gray-600 dark:text-gray-400 md:p-6">
            {t("Аккаунтов пока нет.")}
          </p>
        ) : (
          <table className="w-full table-fixed text-left text-sm">
            <thead className="border-b border-[var(--ui-border)] text-xs text-gray-600 dark:text-gray-400">
              <tr>
                <th scope="col" className="w-2/5 py-3 pl-4 pr-2 font-medium sm:w-1/2 md:pl-6">{t("Аккаунт")}</th>
                <th scope="col" className="px-2 py-3 font-medium">{t("Дата регистрации")}</th>
                <th scope="col" aria-sort="descending" className="py-3 pl-2 pr-4 font-medium md:pr-6">
                  {t("Последняя активность")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ui-border)] text-gray-700 dark:text-gray-200">
              {data.users.map((account) => {
                const lastActive = account.lastActiveAt ? new Date(account.lastActiveAt) : null;
                return (
                  <tr key={account.id} className="align-top">
                    <th scope="row" className="py-3 pl-4 pr-2 font-medium [overflow-wrap:anywhere] md:pl-6">
                      <span className="block text-gray-900 dark:text-gray-50">{account.name}</span>
                      <span className="block font-normal text-gray-600 dark:text-gray-400">{account.email}</span>
                    </th>
                    <td className="px-2 py-3 tabular-nums">
                      <time dateTime={account.createdAt}>{date.format(new Date(account.createdAt))}</time>
                    </td>
                    <td className="py-3 pl-2 pr-4 tabular-nums md:pr-6">
                      {lastActive ? (
                        <time dateTime={lastActive.toISOString()}>
                          <span className="block">{date.format(lastActive)}</span>
                          <span className="block text-xs text-gray-600 dark:text-gray-400">{clock.format(lastActive)}</span>
                        </time>
                      ) : (
                        <span className="text-gray-600 dark:text-gray-400">{t("Активность не зафиксирована")}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Panel>
    </>
  );
}

export default function UserStatisticsPage(): JSX.Element {
  const { t } = useLanguage();
  const { setPageTitle } = usePageTitle();
  const title = t("Статистика пользователей");
  const [report, setReport] = useState<ReportState>({ status: "loading", page: 1 });
  const [request, setRequest] = useState({ page: 1 });

  useEffect(() => {
    setPageTitle(title);
  }, [setPageTitle, title]);

  useEffect(() => {
    const controller = new AbortController();
    void userApi.getStatistics(request.page, controller.signal).then(
      (data) => {
        if (controller.signal.aborted) return;
        if (request.page > data.pageCount) {
          setRequest({ page: data.pageCount });
          return;
        }
        setReport({ status: "ready", data, page: request.page });
      },
      () => {
        if (!controller.signal.aborted) setReport({ status: "error", page: request.page });
      },
    );
    return () => controller.abort();
  }, [request]);

  const loading = report.status === "loading";
  const loadPage = (page: number): void => {
    setReport((previous) => ({ ...previous, status: "loading" }));
    setRequest({ page });
  };

  const pagination = report.data && report.data.pageCount > 1 ? (
    <div className="flex items-center gap-1">
      <span aria-live="polite" className="px-1 text-xs tabular-nums text-gray-600 dark:text-gray-400">
        {t("Страница {1} из {2}", report.page, report.data.pageCount)}
      </span>
      <HeaderIconButton label={t("Назад")} icon={<ChevronLeftIcon />} disabled={loading || report.page === 1} onClick={() => loadPage(report.page - 1)} />
      <HeaderIconButton label={t("Далее")} icon={<ChevronRightIcon />} disabled={loading || report.page === report.data.pageCount} onClick={() => loadPage(report.page + 1)} />
    </div>
  ) : null;

  return (
    <>
      <PageMeta {...getPageMetadata("user-statistics")} />
      <PageHeader
        title={title}
        actions={<HeaderIconButton label={t("Обновить")} icon={<ArrowPathIcon />} disabled={loading} onClick={() => loadPage(report.page)} />}
      />
      <PageContent>
        <div className="mx-auto max-w-5xl space-y-4" aria-busy={loading}>
          {loading && !report.data && (
            <div aria-hidden="true" className="ui-skeleton-delayed space-y-4 motion-safe:animate-pulse">
              <Panel bodyClassName="grid grid-cols-3 gap-3 p-4 md:gap-6 md:p-6">
                {Array.from({ length: 3 }, (_, index) => (
                  <div key={index} className="space-y-2">
                    <div className="h-4 w-24 max-w-full rounded-sm bg-gray-200 dark:bg-white/10" />
                    <div className="h-8 w-16 rounded-sm bg-gray-200 dark:bg-white/10" />
                  </div>
                ))}
              </Panel>
              <Panel title={t("Список аккаунтов")} bodyClassName="divide-y divide-[var(--ui-border)] px-4 md:px-6">
                {Array.from({ length: 4 }, (_, index) => (
                  <div key={index} className="grid grid-cols-3 gap-3 py-4 md:gap-6">
                    <div className="h-4 w-24 max-w-full rounded-sm bg-gray-200 dark:bg-white/10" />
                    <div className="h-4 w-16 max-w-full rounded-sm bg-gray-200 dark:bg-white/10" />
                    <div className="h-4 w-20 max-w-full rounded-sm bg-gray-200 dark:bg-white/10" />
                  </div>
                ))}
              </Panel>
            </div>
          )}
          {report.status === "error" && (
            <Panel bodyClassName="p-4 md:p-6">
              <p role="alert" className="mb-2 text-sm text-gray-700 dark:text-gray-200">
                {t("Не удалось загрузить статистику пользователей.")}
              </p>
              <button type="button" onClick={() => loadPage(report.page)} className="cursor-pointer rounded-sm text-sm font-medium text-indigo-700 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-indigo-300">
                {t("Обновить")}
              </button>
            </Panel>
          )}
          {report.data && <StatisticsReport data={report.data} pagination={pagination} />}
        </div>
      </PageContent>
    </>
  );
}
