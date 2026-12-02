import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download } from 'lucide-react';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';

export function InstallButton() {
  const { t } = useTranslation();
  const { canPrompt, showManualHelp, installed, install, suppressed } = useInstallPrompt();
  const [help, setHelp] = useState(false);
  if (installed || suppressed || (!canPrompt && !showManualHelp)) return null;
  return (
    <div className="relative">
      <button className="btn-accent text-sm" onClick={() => (canPrompt ? void install() : setHelp((v) => !v))}>
        <Download size={16} aria-hidden /> {t('install.button')}
      </button>
      {help && <p role="status" className="absolute end-0 z-20 mt-2 w-64 card p-3 text-sm">{t('install.ios')}</p>}
    </div>
  );
}
