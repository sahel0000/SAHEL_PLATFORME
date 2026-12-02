import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/stores/auth';
import { useMerchant } from '@/stores/merchant';
import { myStores, subscriptionState } from '@/services/api';

/** The merchant's current store (owner or staff), its permissions and plan. All real enforcement is in Postgres. */
export function useMerchantStore() {
  const uid = useAuth((s) => s.session?.user.id); const { storeId, setStore } = useMerchant();
  const stores = useQuery({ queryKey: ['my-stores', uid], queryFn: () => myStores(uid!), enabled: !!uid });
  const list = stores.data ?? [];
  const store = list.find((s) => s.id === storeId) ?? list[0] ?? null;
  const plan = useQuery({ queryKey: ['plan', store?.id], queryFn: () => subscriptionState(store!.id), enabled: !!store });
  const can = (perm: string) => !!store && (store.isOwner || (store.perms ?? []).includes(perm));
  return { stores: list, store, loading: stores.isLoading, plan: plan.data ?? 'free', can, setStore, refetch: () => { void stores.refetch(); void plan.refetch(); } };
}
export const FREE_LIMIT = 3;
