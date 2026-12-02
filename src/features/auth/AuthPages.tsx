import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { db } from '@/lib/supabase';
import { useAuth } from '@/stores/auth';
import { useL } from '@/hooks/useL';
import { PHONE_RE } from '@/lib/format';
import { toast } from '@/stores/toast';
import { AuthShell } from './AuthShell';

export function LoginPage() {
  const { l } = useL(); const nav = useNavigate(); const loc = useLocation(); const session = useAuth((s) => s.session);
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const dest = (loc.state as { from?: string } | null)?.from ?? '/merchant';
  if (session) return <Navigate to={dest} replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    const { error } = await db().auth.signInWithPassword({ email: email.trim(), password: pw }); setBusy(false);
    if (error) setErr(l('بيانات الدخول غير صحيحة', 'Identifiants incorrects', 'Wrong email or password')); else nav(dest);
  };
  return (
    <AuthShell title={l('تسجيل الدخول', 'Connexion', 'Sign in')}>
      <form onSubmit={(e) => void submit(e)} className="space-y-4">
        <input className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={l('البريد الإلكتروني', 'E-mail', 'Email')} aria-label="email" />
        <input className="input" type="password" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} placeholder={l('كلمة المرور', 'Mot de passe', 'Password')} aria-label="password" />
        {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
        <button className="btn-accent w-full" disabled={busy}>{l('دخول', 'Se connecter', 'Sign in')}</button>
        <p className="text-sm text-muted">{l('ليس لديك حساب؟', "Pas de compte ?", 'No account?')} <Link className="text-brand-dark underline" to="/register">{l('أنشئ حسابًا', 'Créer un compte', 'Create one')}</Link></p>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { l, lang } = useL(); const nav = useNavigate(); const session = useAuth((s) => s.session);
  const [f, setF] = useState({ name: '', phone: '', email: '', pw: '', pw2: '' }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  if (session) return <Navigate to="/merchant" replace />;
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    if (f.name.trim().length < 2) return setErr(l('الاسم قصير جدًا', 'Nom trop court', 'Name too short'));
    if (!PHONE_RE.test(f.phone.replace(/\s/g, ''))) return setErr(l('رقم هاتف غير صالح', 'Téléphone invalide', 'Invalid phone'));
    if (f.pw.length < 8) return setErr(l('كلمة المرور 8 أحرف على الأقل', '8 caractères minimum', '8 characters minimum'));
    if (f.pw !== f.pw2) return setErr(l('كلمتا المرور غير متطابقتين', 'Les mots de passe diffèrent', 'Passwords do not match'));
    setBusy(true);
    const { data, error } = await db().auth.signUp({ email: f.email.trim(), password: f.pw, options: { data: { full_name: f.name.trim(), phone: f.phone.replace(/\s/g, ''), language: lang } } });
    setBusy(false);
    if (error) return setErr(error.message);
    // Sahel never sends or requires e-mail: "Confirm email" must be OFF in Supabase (docs/SUPABASE_SETUP.md), so signUp returns a session directly.
    if (!data.session) {
      const login = await db().auth.signInWithPassword({ email: f.email.trim(), password: f.pw });
      if (login.error) return setErr(l('تعذّر فتح الحساب: يجب تعطيل «تأكيد البريد» في إعدادات Supabase.', 'Connexion impossible : désactivez « Confirm email » dans Supabase.', 'Sign-in failed: turn off “Confirm email” in Supabase settings.'));
    }
    toast.ok(l('تم إنشاء الحساب', 'Compte créé', 'Account created')); nav('/merchant');
  };
  return (
    <AuthShell title={l('إنشاء حساب تاجر', 'Créer un compte commerçant', 'Create a merchant account')}>
      <form onSubmit={(e) => void submit(e)} className="space-y-3" noValidate>
        <input className="input" autoComplete="name" value={f.name} onChange={set('name')} placeholder={l('الاسم الكامل', 'Nom complet', 'Full name')} aria-label="name" />
        <input className="input" dir="ltr" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} placeholder="0550 00 00 00" aria-label="phone" />
        <input className="input" type="email" autoComplete="email" value={f.email} onChange={set('email')} placeholder={l('البريد الإلكتروني', 'E-mail', 'Email')} aria-label="email" />
        <input className="input" type="password" autoComplete="new-password" value={f.pw} onChange={set('pw')} placeholder={l('كلمة المرور', 'Mot de passe', 'Password')} aria-label="password" />
        <input className="input" type="password" autoComplete="new-password" value={f.pw2} onChange={set('pw2')} placeholder={l('تأكيد كلمة المرور', 'Confirmer', 'Confirm password')} aria-label="confirm" />
        {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
        <button className="btn-accent w-full" disabled={busy}>{l('إنشاء الحساب', 'Créer le compte', 'Create account')}</button>
        <p className="text-sm text-muted">{l('لديك حساب؟', 'Déjà inscrit ?', 'Have an account?')} <Link className="text-brand-dark underline" to="/login">{l('دخول', 'Connexion', 'Sign in')}</Link></p>
      </form>
    </AuthShell>
  );
}
