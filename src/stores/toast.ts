import { create } from 'zustand';
export interface Toast { id: number; type: 'success' | 'error' | 'info'; text: string }
interface T { items: Toast[]; push: (type: Toast['type'], text: string) => void; dismiss: (id: number) => void }
let n = 0;
export const useToast = create<T>((set, get) => ({
  items: [],
  push: (type, text) => { const id = ++n; set({ items: [...get().items.slice(-3), { id, type, text }] }); setTimeout(() => get().dismiss(id), 4500); },
  dismiss: (id) => set({ items: get().items.filter((x) => x.id !== id) }),
}));
export const toast = { ok: (t: string) => useToast.getState().push('success', t), err: (t: string) => useToast.getState().push('error', t), info: (t: string) => useToast.getState().push('info', t) };
/** Maps database error codes (raised by our functions) to readable text. */
export function errText(e: unknown, l: (a: string, f: string, e?: string) => string): string {
  const m = (e as Error)?.message ?? '';
  const M: Record<string, [string, string, string]> = {
    out_of_stock: ['الكمية غير متوفرة', 'Stock insuffisant', 'Not enough stock'], variant_unavailable: ['هذا الخيار غير متوفر', 'Variante indisponible', 'Variant unavailable'], variant_required: ['اختر اللون/المقاس', 'Choisissez une variante', 'Choose a variant'],
    invalid_phone: ['رقم هاتف غير صالح', 'Téléphone invalide', 'Invalid phone'], invalid_name: ['الاسم قصير', 'Nom trop court', 'Name too short'], invalid_address: ['العنوان غير كامل', 'Adresse incomplète', 'Incomplete address'],
    delivery_unavailable: ['التوصيل غير متاح لهذه الولاية', 'Livraison indisponible pour cette wilaya', 'Delivery unavailable for this wilaya'], delivery_type_unavailable: ['نوع التوصيل غير متاح', 'Type de livraison indisponible', 'Delivery type unavailable'],
    payment_method_unavailable: ['طريقة الدفع غير متاحة', 'Moyen de paiement indisponible', 'Payment method unavailable'], coupon_invalid: ['كوبون غير صالح', 'Coupon invalide', 'Invalid coupon'], coupon_expired: ['انتهت صلاحية الكوبون', 'Coupon expiré', 'Coupon expired'],
    coupon_exhausted: ['تم استنفاد الكوبون', 'Coupon épuisé', 'Coupon used up'], coupon_min_order: ['الحد الأدنى للطلب غير مستوفى', 'Montant minimum non atteint', 'Minimum order not reached'], coupon_not_applicable: ['الكوبون لا ينطبق على هذه المنتجات', 'Coupon non applicable', 'Coupon not applicable'],
    store_unavailable: ['المتجر غير متاح حاليًا', 'Boutique indisponible', 'Store unavailable'], product_unavailable: ['المنتج غير متاح', 'Produit indisponible', 'Product unavailable'],
    slug_taken: ['هذا الرابط مستعمل', 'Ce lien est déjà pris', 'This URL is taken'], slug_invalid: ['رابط غير صالح', 'Lien invalide', 'Invalid URL'], slug_reserved: ['رابط محجوز', 'Lien réservé', 'Reserved URL'],
    order_not_delivered: ['يمكن التقييم بعد التسليم فقط', "Avis possible après livraison", 'Reviews open after delivery'], order_not_found: ['طلب غير موجود', 'Commande introuvable', 'Order not found'], already_reviewed: ['تم تقييم هذا المنتج', 'Déjà évalué', 'Already reviewed'],
    user_not_found: ['المستخدم غير مسجّل بعد', "Cet utilisateur n'a pas encore de compte", 'No account for this e-mail yet'], subscription_required: ['اشتراك المتجر منتهٍ', 'Abonnement expiré', 'Subscription expired'],
    free_plan_limit: ['وصلت للحد المجاني (3 منتجات). فعّل الاشتراك لإضافة المزيد', 'Limite du plan gratuit atteinte (3 produits). Passez au payant', 'Free plan limit reached (3 products). Upgrade to add more'],
    forbidden: ['غير مسموح', 'Non autorisé', 'Not allowed'], order_closed: ['الطلب مغلق', 'Commande clôturée', 'Order is closed'], invalid_transition: ['انتقال غير صالح', 'Transition invalide', 'Invalid transition'],
    activation_requires_payment_approval: ['التفعيل يتطلب الموافقة على الدفع', 'Activation après validation du paiement', 'Activation requires payment approval'],
  };
  const k = Object.keys(M).find((x) => m.includes(x)); if (k) return l(...M[k]!);
  if (/row-level security|permission denied/i.test(m)) return l('غير مسموح أو الاشتراك منتهٍ', 'Non autorisé ou abonnement expiré', 'Not allowed or subscription expired');
  if (/duplicate key/i.test(m)) return l('القيمة موجودة مسبقًا', 'Valeur déjà existante', 'Already exists');
  return m || l('حدث خطأ', 'Une erreur est survenue', 'Something went wrong');
}
