export interface Wilaya { code: number; name_ar: string; name_fr: string }
export interface Store {
  id: string; slug: string; name: string; description: string | null; logo_path: string | null; banner_path: string | null; primary_color: string;
  contact_phone: string | null; whatsapp: string | null; contact_email: string | null; social: Record<string, string>; seo_title: string | null; seo_description: string | null;
  policies: string | null; terms: string | null; status: string;
}
export interface Category { id: string; name: string; slug: string; sort_order: number; is_active: boolean }
export interface Variant { id: string; product_id: string; attributes: Record<string, string>; sku: string | null; price_dzd: number | null; stock: number; image_path: string | null; is_available: boolean }
export interface ProductImage { id: string; path: string; color: string | null; sort_order: number }
export interface Product {
  id: string; store_id: string; category_id: string | null; title: string; description: string | null; video_url: string | null; price_dzd: number; sale_price_dzd: number | null;
  sku: string | null; track_stock: boolean; stock: number; low_stock_threshold: number; is_published: boolean; is_featured: boolean; rating_avg: number; rating_count: number; created_at: string;
  product_images?: ProductImage[]; product_variants?: Variant[];
}
export interface CartLine { productId: string; variantId: string | null; qty: number }
export type OrderStatus = 'new' | 'confirmed' | 'preparing' | 'shipped' | 'delivered' | 'cancelled' | 'returned';
export const ORDER_STATUSES: OrderStatus[] = ['new', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled', 'returned'];
