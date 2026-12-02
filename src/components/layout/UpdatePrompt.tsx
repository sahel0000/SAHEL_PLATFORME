import { useRegisterSW } from 'virtual:pwa-register/react';
import { useTranslation } from 'react-i18next';

export function UpdatePrompt() {
  const { t } = useTranslation();
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div role="alert" className="fixed inset-x-3 bottom-20 z-50 card flex items-center justify-between gap-3 p-3 md:bottom-4 md:start-4 md:end-auto">
      <span>{t('install.update')}</span>
      <button className="btn-primary text-sm" onClick={() => void updateServiceWorker(true)}>{t('install.refresh')}</button>
    </div>
  );
}
