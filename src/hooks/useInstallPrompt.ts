import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'sahel.install.dismissedAt';
const COOLDOWN_MS = 7 * 24 * 3600 * 1000;

export function isStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
export function isIOS(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function useInstallPrompt() {
  const [evt, setEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isStandalone());

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setEvt(e as BeforeInstallPromptEvent); };
    const onInstalled = () => { setInstalled(true); setEvt(null); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  const recentlyDismissed = Number(localStorage.getItem(DISMISS_KEY) ?? 0) > Date.now() - COOLDOWN_MS;
  return {
    installed,
    canPrompt: !!evt && !installed,
    showManualHelp: !installed && !evt && isIOS(),   // iOS Safari has no install event
    suppressed: recentlyDismissed,
    install: async () => {
      if (!evt) return;
      await evt.prompt();
      const { outcome } = await evt.userChoice;
      if (outcome === 'dismissed') localStorage.setItem(DISMISS_KEY, String(Date.now()));
      setEvt(null);
    },
  };
}
