import { useLanguage } from "../context/LanguageContext";
import React, { useState } from "react";
import ReactDOM from "react-dom";
import {
  ShieldCheckIcon,
  DevicePhoneMobileIcon,
  SparklesIcon,
} from "@heroicons/react/24/outline";
import { openNotificationSettings } from "../api/notificationPermission";
import { useToast } from "../context/ToastContext";
import MobilePanel from "./MobilePanel";
import { Button } from "./Button";
import logger from "../utils/logger";

interface NotificationOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
}

type ContentVariant = "desktop" | "mobile";

const NotificationOnboardingModal: React.FC<
  NotificationOnboardingModalProps
> = ({ isOpen, onClose, onComplete }) => {
  const { t } = useLanguage();
  const [isLoading, setIsLoading] = useState(false);
  const { showToast } = useToast();

  if (!isOpen) return null;

  const handleContinue = async (): Promise<void> => {
    setIsLoading(true);
    try {
      await openNotificationSettings();
      onComplete();
    } catch (error: unknown) {
      logger.error("Failed to open bank notification settings:", error);
      showToast(t("Не удалось открыть настройки"), "error");
    } finally {
      setIsLoading(false);
    }
  };

  const renderAutomationContent = () => (
    <>
      <div className="border-b border-[var(--ui-border)] px-6 pt-7 pb-5 text-center">
        <div className="inline-flex items-center justify-center size-10 rounded-lg border border-[var(--ui-border)] bg-gray-50 dark:bg-white/[0.04] mb-3">
          <SparklesIcon className="size-5 text-indigo-600 dark:text-indigo-400" />
        </div>
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-50 mb-1">
          {t("Автоматизация платежей")}
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t("Экономьте время на записи повторяющихся платежей")}
        </p>
      </div>

      <div className="p-5 space-y-5">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0 size-8 rounded-md border border-[var(--ui-border)] bg-gray-50 text-gray-500 dark:bg-white/[0.04] dark:text-gray-400 flex items-center justify-center">
            <DevicePhoneMobileIcon className="size-4" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-1">
              {t("Умное распознавание")}
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t("Приложение анализирует уведомления от банковских приложений и автоматически создаёт записи о платежах")}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-4">
          <div className="flex-shrink-0 size-8 rounded-md border border-[var(--ui-border)] bg-gray-50 text-gray-500 dark:bg-white/[0.04] dark:text-gray-400 flex items-center justify-center">
            <ShieldCheckIcon className="size-4" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-1">
              {t("Конфиденциальность")}
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t("Анализ происходит ")}<strong>{t("только на вашем устройстве")}</strong>{t(". Текст уведомлений никогда не отправляется на сервер")}
            </p>
          </div>
        </div>

        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg p-4">
          <p className="text-sm text-amber-800 dark:text-amber-200">
            <strong>{t("Требуется разрешение:")}</strong>{t(" Для работы функции необходимо предоставить доступ к уведомлениям в системных настройках Android.")}
          </p>
        </div>
      </div>

      <div className="px-6 pb-6 space-y-3">
        <Button
          variant="primary"
          size="large"
          className="w-full"
          onClick={handleContinue}
          loading={isLoading}
          label={t("Открыть настройки")}
        ></Button>
        <Button
          variant="ghost"
          className="w-full"
          onClick={onComplete}
          label={t("Пропустить")}
          loading={isLoading}
        ></Button>
      </div>
    </>
  );

  const renderContent = (variant: ContentVariant) => (
    <div
      className={`bg-[var(--ui-surface)] border border-[var(--ui-border)] shadow-2xl overflow-hidden ${
        variant === "mobile" ? "rounded-lg" : "rounded-lg w-full max-w-md"
      }`}
    >
      {renderAutomationContent()}
    </div>
  );

  return (
    <>
      {ReactDOM.createPortal(
        <div className="hidden md:flex fixed inset-0 bg-black/50 backdrop-blur-sm justify-center items-center z-50 p-4">
          {renderContent("desktop")}
        </div>,
        document.body
      )}
      <MobilePanel isOpen={isOpen} onClose={onClose} title="">
        {renderContent("mobile")}
      </MobilePanel>
    </>
  );
};

export default NotificationOnboardingModal;
