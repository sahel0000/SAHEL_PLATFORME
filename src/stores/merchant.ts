import { create } from 'zustand';
interface M { storeId: string | null; setStore: (id: string | null) => void }
const KEY = 'sahel.store';
export const useMerchant = create<M>((set) => ({
  storeId: (() => { try { return localStorage.getItem(KEY); } catch { return null; } })(),
  setStore: (id) => { try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch { /* storage unavailable */ } set({ storeId: id }); },
}));
