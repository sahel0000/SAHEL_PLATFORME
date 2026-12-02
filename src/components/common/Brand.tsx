import { Link } from 'react-router-dom';
/** The Sahel platform logo (orange/turquoise "S"). Used everywhere instead of text-only branding. */
export function Logo({ size = 40, className = '' }: { size?: number; className?: string }) {
  return <img src="/icons/icon-192.png" alt="Sahel" width={size} height={size} className={`rounded-[22%] shadow-soft ${className}`} />;
}
export function Brand({ to = '/', size = 40, text = true, className = '' }: { to?: string; size?: number; text?: boolean; className?: string }) {
  return (
    <Link to={to} className={`group inline-flex items-center gap-2.5 font-black tracking-tight ${className}`} aria-label="Sahel">
      <Logo size={size} className="transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110" />
      {text && <span className="bg-gradient-to-r from-brand to-brand-dark bg-clip-text text-2xl text-transparent">Sahel</span>}
    </Link>
  );
}
