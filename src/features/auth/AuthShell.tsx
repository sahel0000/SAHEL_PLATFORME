import type { ReactNode } from 'react';
import { LangSwitch, ThemeToggle } from '@/components/common/Controls';
import { Brand } from '@/components/common/Brand';
import { ThemePicker } from '@/components/common/ThemePicker';

export function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-gradient-to-br from-brand-light via-white to-cyan-50 p-4 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800">
      <div aria-hidden className="absolute -top-24 end-[-60px] h-72 w-72 animate-float rounded-full bg-brand/30 blur-3xl" />
      <div className="absolute end-3 top-3 flex gap-2"><LangSwitch /><ThemePicker /><ThemeToggle /></div>
      <div className="card relative w-full max-w-md animate-fade-up space-y-5 p-7">
        <Brand size={48} />
        <h1 className="text-xl font-bold">{title}</h1>
        {children}
      </div>
    </div>
  );
}
