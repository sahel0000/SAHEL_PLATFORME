import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

interface AuthState { session: Session | null; isSuperAdmin: boolean; ready: boolean; init: () => Promise<void> }
// isSuperAdmin only chooses which screens to show; every privileged operation is re-authorized by RLS / SECURITY DEFINER functions.
async function checkAdmin(uid: string) { if (!supabase) return false; const { data } = await supabase.from('super_admins').select('user_id').eq('user_id', uid).maybeSingle(); return !!data; }
let started = false;
export const useAuth = create<AuthState>((set) => ({
  session: null, isSuperAdmin: false, ready: false,
  init: async () => {
    if (started) return; started = true;
    if (!supabase) { set({ ready: true }); return; }
    const { data } = await supabase.auth.getSession();
    set({ session: data.session, isSuperAdmin: data.session ? await checkAdmin(data.session.user.id) : false, ready: true });
    supabase.auth.onAuthStateChange((_e, session) => { set({ session }); if (session) void checkAdmin(session.user.id).then((isSuperAdmin) => set({ isSuperAdmin })); else set({ isSuperAdmin: false }); });
  },
}));
