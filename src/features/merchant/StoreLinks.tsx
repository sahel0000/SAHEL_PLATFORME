import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, LayoutDashboard, MessageCircle, QrCode, Share2, Store as StoreIcon } from 'lucide-react';
import { useL } from '@/hooks/useL';
import { toast } from '@/stores/toast';

/* One row: label + link + copy/open buttons */
function LinkRow({ icon: Icon, label, url, open }: { icon: typeof StoreIcon; label: string; url: string; open?: boolean }) {
  const { l } = useL(); const [done, setDone] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(url); setDone(true); toast.ok(l('تم نسخ الرابط', 'Lien copié', 'Link copied')); setTimeout(() => setDone(false), 1800); } catch { toast.err(l('تعذّر النسخ', 'Copie impossible', 'Copy failed')); } };
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-brand-light/70 p-3 dark:bg-slate-700">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand to-brand-dark text-white"><Icon size={18} aria-hidden /></span>
      <div className="min-w-0 flex-1"><p className="text-xs font-semibold text-muted">{label}</p><p className="truncate font-bold" dir="ltr">{url.replace(/^https?:\/\//, '')}</p></div>
      <button onClick={() => void copy()} className="btn-ghost px-3" aria-label={l('نسخ', 'Copier', 'Copy')}>{done ? <Check size={16} className="animate-pop text-emerald-600" /> : <Copy size={16} />}</button>
      {open && <a href={url} target="_blank" rel="noopener noreferrer" className="btn-ghost px-3" aria-label="open"><ExternalLink size={16} /></a>}
    </div>
  );
}

/** Store link + dashboard link with copy, share, WhatsApp and QR code. */
export function StoreLinkCard({ slug, name, highlight = false }: { slug: string; name: string; highlight?: boolean }) {
  const { l } = useL(); const origin = location.origin; const storeUrl = `${origin}/store/${slug}`; const adminUrl = `${origin}/merchant`;
  const [qr, setQr] = useState<string | null>(null); const [showQr, setShowQr] = useState(false);
  useEffect(() => { if (showQr && !qr) void import('qrcode').then((m) => m.toDataURL(storeUrl, { width: 320, margin: 1, color: { dark: '#202124', light: '#ffffff' } })).then(setQr); }, [showQr, qr, storeUrl]);
  const share = async () => { const data = { title: name, text: l(`تفضل متجري: ${name}`, `Découvrez ma boutique : ${name}`, `Check out my store: ${name}`), url: storeUrl }; if (navigator.share) { try { await navigator.share(data); } catch { /* cancelled */ } } else { await navigator.clipboard.writeText(storeUrl); toast.ok(l('تم نسخ الرابط', 'Lien copié', 'Link copied')); } };
  return (
    <section className={`card space-y-3 p-4 md:p-5 ${highlight ? 'animate-fade-up ring-2 ring-brand/40' : ''}`}>
      <LinkRow icon={StoreIcon} label={l('رابط متجرك (شاركه مع زبائنك)', 'Lien de votre boutique (à partager)', 'Your store link (share it with customers)')} url={storeUrl} open />
      <LinkRow icon={LayoutDashboard} label={l('رابط لوحة التحكم الخاصة بك', 'Lien de votre tableau de bord', 'Your dashboard link')} url={adminUrl} open />
      <div className="flex flex-wrap gap-2">
        <button className="btn-accent flex-1" onClick={() => void share()}><Share2 size={18} aria-hidden />{l('مشاركة', 'Partager', 'Share')}</button>
        <a className="btn flex-1 bg-[#25D366] text-white shadow-soft" href={`https://wa.me/?text=${encodeURIComponent(`${name} — ${storeUrl}`)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden />WhatsApp</a>
        <button className="btn-ghost flex-1" onClick={() => setShowQr((v) => !v)} aria-expanded={showQr}><QrCode size={18} aria-hidden />QR</button>
      </div>
      {showQr && <div className="animate-scale-in text-center">{qr ? <><img src={qr} alt="QR" className="mx-auto h-48 w-48 rounded-2xl bg-white p-2 shadow-soft" /><a href={qr} download={`${slug}-qr.png`} className="mt-2 inline-block text-sm text-brand-dark underline">{l('تنزيل QR', 'Télécharger le QR', 'Download QR')}</a></> : <div className="skeleton mx-auto h-48 w-48" />}</div>}
    </section>
  );
}
