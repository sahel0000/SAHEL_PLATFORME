import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Flag, Star } from 'lucide-react';
import { merchantReviews, setReviewStatus } from '@/services/api';
import { useMerchantStore } from '@/hooks/useMerchantStore';
import { useL } from '@/hooks/useL';
import { fmtDate, publicUrl } from '@/lib/format';
import { errText, toast } from '@/stores/toast';
import { useTitle } from '@/hooks/useTitle';

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function Reviews() {
  const { l, lang } = useL(); useTitle(l('التقييمات', 'Avis', 'Reviews'));
  const { store, can } = useMerchantStore(); const qc = useQueryClient(); const sid = store!.id; const edit = can('reviews.moderate');
  const q = useQuery({ queryKey: ['reviews', sid], queryFn: () => merchantReviews(sid) });
  const m = useMutation({ mutationFn: (v: { id: string; s: string }) => setReviewStatus(v.id, v.s), onSuccess: () => void qc.invalidateQueries({ queryKey: ['reviews'] }), onError: (e) => toast.err(errText(e, l)) });
  return (
    <section className="space-y-3"><h1 className="text-xl font-bold">{l('تقييمات المنتجات', 'Avis produits', 'Product reviews')}</h1>
      <p className="text-sm text-muted">{l('تقييمات المشترين الموثّقين (بعد التسليم) تنتظر موافقتك قبل ظهورها.', 'Avis d\'acheteurs vérifiés (après livraison) : validez-les avant publication.', 'Verified-buyer reviews (after delivery) wait for your approval before appearing.')}</p>
      {q.data?.length === 0 && <p className="text-muted">{l('لا توجد تقييمات', 'Aucun avis', 'No reviews')}</p>}
      {q.data?.map((r: any) => (
        <article key={r.id} className="card animate-fade-up space-y-1 p-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2"><b>{r.customer_name}</b><span className="flex">{Array.from({ length: 5 }, (_, i) => <Star key={i} size={14} className={i < r.rating ? 'fill-brand text-brand' : 'text-gray-300'} />)}</span></div>
          <p className="text-xs text-muted">{r.products?.title} · {fmtDate(r.created_at, lang)} · {r.status}</p>
          {r.comment && <p>{r.comment}</p>}{r.photo_path && <img src={publicUrl('review-photos', r.photo_path)} alt="" className="h-24 rounded-lg" loading="lazy" />}
          {r.reported && <p className="flex items-center gap-1 text-red-600"><Flag size={14} />{l('تم الإبلاغ', 'Signalé', 'Reported')}: {r.report_reason}</p>}
          {edit && <div className="flex gap-1">{r.status !== 'approved' && <button className="btn-primary px-3 py-1 text-xs" onClick={() => m.mutate({ id: r.id, s: 'approved' })}>{l('موافقة', 'Approuver', 'Approve')}</button>}{r.status !== 'hidden' && <button className="btn-ghost px-3 py-1 text-xs" onClick={() => m.mutate({ id: r.id, s: 'hidden' })}>{l('إخفاء', 'Masquer', 'Hide')}</button>}</div>}</article>))}
    </section>
  );
}
