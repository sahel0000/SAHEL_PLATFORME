import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { db } from '@/lib/supabase';
import { useAuth } from '@/stores/auth';
import { markAllRead, markRead, notifications } from '@/services/api';
import { useL } from '@/hooks/useL';
import { fmtDateTime } from '@/lib/format';

const T: Record<string, [string, string, string]> = {
  new_order: ['طلب جديد', 'Nouvelle commande', 'New order'], low_stock: ['مخزون منخفض', 'Stock bas', 'Low stock'], new_review: ['تقييم جديد', 'Nouvel avis', 'New review'], review_reported: ['تم الإبلاغ عن تقييم', 'Avis signalé', 'Review reported'],
  payment_approved: ['تمت الموافقة على الدفع — الاشتراك فعّال', 'Paiement approuvé — abonnement actif', 'Payment approved — plan active'], payment_rejected: ['تم رفض الدفع', 'Paiement rejeté', 'Payment rejected'],
  subscription_expiring: ['اشتراكك ينتهي قريبًا', 'Abonnement bientôt expiré', 'Plan expires soon'], subscription_expired: ['انتهى الاشتراك: المتجر في الخطة المجانية', 'Abonnement expiré : plan gratuit', 'Plan expired: back to free plan'],
  subscription_extended: ['تم تمديد اشتراكك', 'Abonnement prolongé', 'Plan extended'], staff_added: ['تمت إضافتك إلى فريق متجر', 'Ajouté à une équipe', 'Added to a store team'],
  store_created: ['متجر جديد', 'Nouvelle boutique', 'New store'], store_suspended: ['تم إيقاف المتجر', 'Boutique suspendue', 'Store suspended'], store_active: ['تم تفعيل المتجر', 'Boutique réactivée', 'Store reactivated'], store_rejected: ['تم رفض المتجر', 'Boutique rejetée', 'Store rejected'],
};
export default function Notifications() {
  const { l, lang } = useL(); const uid = useAuth((s) => s.session!.user.id); const qc = useQueryClient();
  const q = useQuery({ queryKey: ['notifs', uid], queryFn: notifications });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['notifs'] }); void qc.invalidateQueries({ queryKey: ['notif-count'] }); };
  useEffect(() => {
    const ch = db().channel(`n-${uid}`).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` }, refresh).subscribe();
    return () => { void db().removeChannel(ch); };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- subscribe once per user
  }, [uid]);
  return (
    <section className="mx-auto max-w-2xl space-y-3">
      <div className="flex items-center justify-between"><h1 className="text-xl font-bold">{l('الإشعارات', 'Notifications', 'Notifications')}</h1><button className="btn-ghost text-sm" onClick={() => void markAllRead(uid).then(refresh)}>{l('تحديد الكل كمقروء', 'Tout marquer lu', 'Mark all read')}</button></div>
      {q.data?.length === 0 && <p className="text-muted">{l('لا توجد إشعارات', 'Aucune notification', 'No notifications')}</p>}
      {q.data?.map((n: { id: string; type: string; title: string; body: string | null; read_at: string | null; created_at: string }) => (
        <button key={n.id} onClick={() => void markRead(n.id).then(refresh)} className={`card flex w-full animate-fade-up items-start gap-3 p-3 text-start ${n.read_at ? 'opacity-70' : 'border-s-4 border-brand'}`}>
          <Bell size={18} className="mt-1 shrink-0 text-brand" aria-hidden /><span><b className="block">{T[n.type] ? l(...T[n.type]!) : n.title}</b>{n.body && <span className="block text-sm text-muted">{n.body}</span>}<span className="text-xs text-muted">{fmtDateTime(n.created_at, lang)}</span></span></button>))}
    </section>
  );
}
