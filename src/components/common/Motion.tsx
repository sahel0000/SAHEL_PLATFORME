import { useEffect, useMemo, useRef, useState } from 'react';

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Animated number (count-up). Instant under prefers-reduced-motion. */
export function CountUp({ value, format }: { value: number; format?: (n: number) => string }) {
  const [n, setN] = useState(reduced() ? value : 0); const raf = useRef(0);
  useEffect(() => {
    if (reduced()) { setN(value); return; }
    const from = 0, t0 = performance.now(), dur = 900;
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / dur); setN(Math.round(from + (value - from) * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf.current = requestAnimationFrame(tick); };
    raf.current = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf.current);
  }, [value]);
  return <>{format ? format(n) : n}</>;
}

/** One-shot celebration confetti (pure CSS). */
export function Confetti() {
  const pieces = useMemo(() => Array.from({ length: 36 }, (_, i) => ({ i, left: Math.random() * 100, delay: Math.random() * 0.8, size: 6 + Math.random() * 8, hue: i % 3 })), []);
  if (reduced()) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {pieces.map((p) => <span key={p.i} className="absolute top-0 animate-confetti rounded-sm" style={{ left: `${p.left}%`, width: p.size, height: p.size * 0.6, animationDelay: `${p.delay}s`, background: p.hue === 0 ? 'rgb(var(--brand))' : p.hue === 1 ? '#0E8A9A' : 'rgb(var(--brand-dark))' }} />)}
    </div>
  );
}
