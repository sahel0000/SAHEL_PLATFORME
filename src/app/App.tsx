import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { RequireAuth, RequireSuperAdmin } from '@/components/common/Guards';
import { Toaster } from '@/components/common/Toaster';
import { envErrors } from '@/lib/supabase';
import { resolveStoreByHost } from '@/services/api';
import { useMerchantStore } from '@/hooks/useMerchantStore';
import { StoreProvider, ShopLayout, StoreRoute } from '@/features/storefront/StoreShell';
import { LoginPage, RegisterPage } from '@/features/auth/AuthPages';
import { ErrorBoundary } from './ErrorBoundary';

const Landing = lazy(() => import('@/features/landing/Landing'));
const ShopHome = lazy(() => import('@/features/storefront/ShopPages').then((m) => ({ default: m.ShopHome })));
const ProductPage = lazy(() => import('@/features/storefront/ShopPages').then((m) => ({ default: m.ProductPage })));
const CartPage = lazy(() => import('@/features/storefront/ShopPages').then((m) => ({ default: m.CartPage })));
const CheckoutPage = lazy(() => import('@/features/storefront/Checkout').then((m) => ({ default: m.CheckoutPage })));
const OrderSuccess = lazy(() => import('@/features/storefront/Checkout').then((m) => ({ default: m.OrderSuccess })));
const TrackPage = lazy(() => import('@/features/storefront/Checkout').then((m) => ({ default: m.TrackPage })));
const PoliciesPage = lazy(() => import('@/features/storefront/Checkout').then((m) => ({ default: m.PoliciesPage })));
const MerchantLayout = lazy(() => import('@/features/merchant/MerchantLayout').then((m) => ({ default: m.MerchantLayout })));
const Onboarding = lazy(() => import('@/features/merchant/Onboarding'));
const Overview = lazy(() => import('@/features/merchant/Overview'));
const Products = lazy(() => import('@/features/merchant/Products'));
const ProductForm = lazy(() => import('@/features/merchant/ProductForm'));
const Orders = lazy(() => import('@/features/merchant/Orders'));
const Delivery = lazy(() => import('@/features/merchant/Delivery'));
const Coupons = lazy(() => import('@/features/merchant/Coupons'));
const Reviews = lazy(() => import('@/features/merchant/Reviews'));
const Staff = lazy(() => import('@/features/merchant/Staff'));
const Plan = lazy(() => import('@/features/merchant/Plan'));
const Settings = lazy(() => import('@/features/merchant/Settings'));
const Notifications = lazy(() => import('@/features/merchant/Notifications'));
const AdminLayout = lazy(() => import('@/features/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const adm = <K extends string>(k: K) => lazy(() => import('@/features/admin/AdminPages').then((m) => ({ default: (m as unknown as Record<K, () => JSX.Element>)[k] })));
const AOverview = adm('Overview'), AMerchants = adm('Merchants'), AStores = adm('Stores'), APayments = adm('Payments'), ASubs = adm('Subscriptions'), AReviews = adm('ReportedReviews'), ASettings = adm('PlatformSettings'), AAudit = adm('Audit');

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } } });
const PLATFORM_HOSTS = ['localhost', '127.0.0.1', ...(((import.meta.env.VITE_PLATFORM_HOST as string | undefined) ?? '').split(',').map((h) => h.trim()).filter(Boolean))];
const isPlatformHost = (h: string) => PLATFORM_HOSTS.includes(h) || h.endsWith('.vercel.app') || h.endsWith('.localhost');

function ConfigError() {
  return <main className="mx-auto max-w-md p-8"><h1 className="mb-2 text-xl font-bold">Configuration</h1><p>Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (see .env.example), then rebuild.</p><ul className="mt-3 list-disc ps-5 text-sm text-muted" dir="ltr">{envErrors.map((e) => <li key={e}>{e}</li>)}</ul></main>;
}

const Fallback = () => <div className="skeleton m-4 h-64" />;

/** Merchant area: forces onboarding when the user has no store yet. */
function MerchantGate() {
  const { store, loading } = useMerchantStore();
  if (loading) return <Fallback />;
  if (!store) return <Onboarding />;
  return <MerchantLayout />;
}

/** On a verified custom domain the whole site IS that merchant's store (served at "/"). */
function CustomDomainApp({ host }: { host: string }) {
  const q = useQuery({ queryKey: ['host', host], queryFn: () => resolveStoreByHost(host), staleTime: 300_000 });
  if (q.isLoading) return <Fallback />;
  if (!q.data) return <div className="grid min-h-screen place-items-center p-6 text-center"><p>This domain is not connected to an active store.</p></div>;
  return (
    <StoreProvider slug={q.data} base="">
      <Routes><Route element={<ShopLayout />}><Route index element={<ShopHome />} /><Route path="product/:id" element={<ProductPage />} /><Route path="cart" element={<CartPage />} /><Route path="checkout" element={<CheckoutPage />} /><Route path="order-success" element={<OrderSuccess />} /><Route path="track" element={<TrackPage />} /><Route path="policies" element={<PoliciesPage />} /><Route path="*" element={<Navigate to="/" replace />} /></Route></Routes>
    </StoreProvider>
  );
}

function PlatformApp() {
  return (
    <Routes>
      <Route index element={<Landing />} />
      <Route path="login" element={<LoginPage />} /><Route path="register" element={<RegisterPage />} />
      <Route path="store/:slug" element={<StoreRoute />}><Route index element={<ShopHome />} /><Route path="product/:id" element={<ProductPage />} /><Route path="cart" element={<CartPage />} /><Route path="checkout" element={<CheckoutPage />} /><Route path="order-success" element={<OrderSuccess />} /><Route path="track" element={<TrackPage />} /><Route path="policies" element={<PoliciesPage />} /></Route>
      <Route element={<RequireAuth />}>
        <Route path="merchant" element={<MerchantGate />}>
          <Route index element={<Overview />} /><Route path="products" element={<Products />} /><Route path="products/new" element={<ProductForm />} /><Route path="products/:id" element={<ProductForm />} /><Route path="orders" element={<Orders />} /><Route path="delivery" element={<Delivery />} />
          <Route path="coupons" element={<Coupons />} /><Route path="reviews" element={<Reviews />} /><Route path="staff" element={<Staff />} /><Route path="plan" element={<Plan />} /><Route path="settings" element={<Settings />} /><Route path="notifications" element={<Notifications />} />
        </Route>
        <Route path="admin" element={<RequireSuperAdmin />}><Route element={<AdminLayout />}><Route index element={<AOverview />} /><Route path="merchants" element={<AMerchants />} /><Route path="stores" element={<AStores />} /><Route path="payments" element={<APayments />} /><Route path="subscriptions" element={<ASubs />} /><Route path="reviews" element={<AReviews />} /><Route path="settings" element={<ASettings />} /><Route path="audit" element={<AAudit />} /></Route></Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  const [host] = useState(location.hostname); useEffect(() => { document.documentElement.dataset.app = 'sahel'; }, []);
  if (envErrors.length) return <ConfigError />;
  return (
    <ErrorBoundary><QueryClientProvider client={queryClient}><BrowserRouter><Suspense fallback={<Fallback />}>{isPlatformHost(host) ? <PlatformApp /> : <CustomDomainApp host={host} />}</Suspense><Toaster /></BrowserRouter></QueryClientProvider></ErrorBoundary>
  );
}
