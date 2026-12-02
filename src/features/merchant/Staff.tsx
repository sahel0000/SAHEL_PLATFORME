import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addStaff, removeStaff, staffMembers, staffRoles, storeAudit, updateStaff } from '@/services/api';
import { useMerchantStore } from '@/hooks/useMerchantStore';
import { useL } from '@/hooks/useL';
import { fmtDateTime } from '@/lib/format';
import { errText, toast } from '@/stores/toast';
import { useTitle } from '@/hooks/useTitle';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PERMS = ['products.manage', 'orders.view', 'orders.manage', 'inventory.manage', 'delivery.manage', 'coupons.manage', 'reviews.moderate', 'analytics.view', 'settings.manage'];

export default function Staff() {
  const { l, ar, lang } = useL(); useTitle(l('الفريق', 'Équipe', 'Team'));
  const { store } = useMerchantStore(); const qc = useQueryClient(); const sid = store!.id;
  const roles = useQuery({ queryKey: ['roles'], queryFn: staffRoles }); const members = useQuery({ queryKey: ['staff', sid], queryFn: () => staffMembers(sid) }); const audit = useQuery({ queryKey: ['audit', sid], queryFn: () => storeAudit(sid) });
  const [email, setEmail] = useState(''); const [role, setRole] = useState('order_manager');
  const refresh = () => void qc.invalidateQueries({ queryKey: ['staff'] });
  const add = useMutation({ mutationFn: () => addStaff(sid, email.trim(), role), onSuccess: () => { setEmail(''); refresh(); toast.ok(l('تمت الإضافة', 'Ajouté', 'Added')); }, onError: (e) => toast.err(errText(e, l)) });
  const upd = useMutation({ mutationFn: (v: { id: string; p: Record<string, unknown> }) => updateStaff(v.id, v.p), onSuccess: refresh, onError: (e) => toast.err(errText(e, l)) });
  const del = useMutation({ mutationFn: (id: string) => removeStaff(id), onSuccess: refresh, onError: (e) => toast.err(errText(e, l)) });
  const rname = (r: any) => (ar ? r.name_ar : lang === 'en' ? r.name_en : r.name_fr);
  return (
    <section className="space-y-4"><h1 className="text-xl font-bold">{l('فريق العمل والصلاحيات', 'Équipe & permissions', 'Team & permissions')}</h1>
      <div className="card flex flex-wrap gap-2 p-4"><input className="input max-w-xs" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={l('بريد الموظف (مسجّل في Sahel)', 'E-mail du collaborateur (inscrit sur Sahel)', 'Staff email (registered on Sahel)')} aria-label="email" />
        <select className="input max-w-[200px]" value={role} onChange={(e) => setRole(e.target.value)} aria-label="role">{roles.data?.map((r: any) => <option key={r.code} value={r.code}>{rname(r)}</option>)}</select>
        <button className="btn-accent text-sm" disabled={!email || add.isPending} onClick={() => add.mutate()}>{l('إضافة', 'Ajouter', 'Add')}</button>
        <p className="w-full text-xs text-muted">{l('يجب أن يكون الموظف قد أنشأ حسابًا في Sahel أولًا.', 'La personne doit d\'abord créer un compte Sahel.', 'The person must create a Sahel account first.')}</p></div>
      {members.data?.length === 0 && <p className="text-muted">{l('لا يوجد موظفون', 'Aucun collaborateur', 'No staff yet')}</p>}
      {members.data?.map((m: any) => (
        <div key={m.id} className="card animate-fade-up space-y-2 p-3 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><b>{rname(roles.data?.find((r: any) => r.code === m.role) ?? { name_ar: m.role, name_fr: m.role, name_en: m.role })}</b><span className="text-xs text-muted" dir="ltr">{m.user_id.slice(0, 8)}</span>
          <div className="flex gap-1"><button className="btn-ghost px-2 py-1 text-xs" onClick={() => upd.mutate({ id: m.id, p: { is_active: !m.is_active } })}>{m.is_active ? l('تعطيل', 'Désactiver', 'Deactivate') : l('تفعيل', 'Activer', 'Activate')}</button>
            <button className="btn-ghost px-2 py-1 text-xs text-red-600" onClick={() => { if (confirm(l('سحب الوصول؟', 'Révoquer ?', 'Revoke access?'))) del.mutate(m.id); }}>{l('سحب', 'Révoquer', 'Revoke')}</button></div></div>
          <div className="flex flex-wrap gap-1">{PERMS.map((p) => { const on = m.permissions.includes(p); return <button key={p} onClick={() => upd.mutate({ id: m.id, p: { permissions: on ? m.permissions.filter((x: string) => x !== p) : [...m.permissions, p] } })} className={`rounded-full px-2 py-0.5 text-xs transition ${on ? 'bg-brand text-white' : 'bg-gray-100 dark:bg-slate-700'}`}>{p}</button>; })}</div></div>))}
      <section className="card p-4"><h2 className="mb-2 font-bold">{l('سجل النشاط', "Journal d'activité", 'Activity log')}</h2>
        <ul className="max-h-72 divide-y overflow-y-auto text-xs dark:divide-slate-700">{audit.data?.map((a: any) => <li key={a.id} className="py-1.5">{fmtDateTime(a.created_at, lang)} · <b>{a.action}</b> {a.entity} <span className="text-muted" dir="ltr">{a.actor_id?.slice(0, 8)}</span></li>)}</ul></section>
    </section>
  );
}
