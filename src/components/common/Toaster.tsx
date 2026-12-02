import { CheckCircle2, Info, XCircle } from 'lucide-react';
import { useToast } from '@/stores/toast';
export function Toaster() {
  const { items, dismiss } = useToast();
  return (
    <div className="pointer-events-none fixed inset-x-3 top-3 z-[60] flex flex-col items-center gap-2" role="status" aria-live="polite">
      {items.map((t) => {
        const Icon = t.type === 'success' ? CheckCircle2 : t.type === 'error' ? XCircle : Info;
        return <button key={t.id} onClick={() => dismiss(t.id)} className={`pointer-events-auto flex max-w-md animate-fade-up items-center gap-2 rounded-xl px-4 py-3 text-sm text-white shadow-glow ${t.type === 'success' ? 'bg-emerald-600' : t.type === 'error' ? 'bg-red-600' : 'bg-slate-700'}`}><Icon size={18} aria-hidden />{t.text}</button>;
      })}
    </div>
  );
}
