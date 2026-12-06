import { useState } from 'react';
import { ChevronDown, Menu, ShoppingBag, X } from 'lucide-react';
import { Link, Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { useCart } from './context/CartContext';
import { dashboardPath, useAuth } from './context/AuthContext';
import RoleRoute from './components/RoleRoute';
import AuthPage from './pages/AuthPage';
import CartPage from './pages/CartPage';
import CatalogPage from './pages/CatalogPage';
import CheckoutPage from './pages/CheckoutPage';
import HomePage from './pages/HomePage';
import MyOrdersPage from './pages/MyOrdersPage';
import OrderPage from './pages/OrderPage';
import SellerDashboardPage from './pages/SellerDashboardPage';
import RoleDashboardPage from './pages/RoleDashboardPage';
import ChatWidget from './components/ChatWidget';

const links = [
  { to: '/', label: 'Beranda', end: true },
  { to: '/katalog', label: 'Katalog' }
];

function Header() {
  const { count } = useCart();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const canShop = !user || user.role === 'pelanggan';
  const accountLink = user
    ? { to: dashboardPath(user.role), label: user.role === 'penjual' ? 'Ruang penjual' : 'Akun saya' }
    : { to: '/login', label: 'Masuk' };
  const mobileLinks = [
    ...links,
    accountLink,
    ...(user && user.role === 'pelanggan' ? [{ to: '/pesanan-saya', label: 'Pesanan Saya' }] : []),
    ...(!user ? [{ to: '/register', label: 'Daftar' }] : []),
    ...(canShop ? [{ to: '/keranjang', label: 'Keranjang' }] : [])
  ];
  return (
    <header className="sticky top-0 z-[1000] border-b border-cocoa/10 bg-cream/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-5 px-5 py-3.5 sm:px-8">
        <Link to="/" onClick={() => setOpen(false)} className="flex shrink-0 items-center gap-2.5">
          <img src="/logo-sekacake.svg" alt="Logo Seka Cake" className="h-10 w-10 rounded-full" />
          <span><span className="block font-display text-xl font-bold leading-none text-cocoa">Seka Cake</span><span className="mt-1 block text-xs font-bold uppercase tracking-[.2em] text-cocoa/50">Toboali · Bangka Selatan</span></span>
        </Link>
        <nav className="hidden items-center gap-7 md:flex">
          {links.map((link) => <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => `text-sm font-semibold transition ${isActive ? 'text-rose' : 'text-cocoa/65 hover:text-rose'}`}>{link.label}</NavLink>)}
          <NavLink to={accountLink.to} className={({ isActive }) => `text-sm font-semibold transition ${isActive ? 'text-rose' : 'text-cocoa/65 hover:text-rose'}`}>{accountLink.label}</NavLink>
          {user && user.role === 'pelanggan' && <NavLink to="/pesanan-saya" className={({ isActive }) => `text-sm font-semibold transition ${isActive ? 'text-rose' : 'text-cocoa/65 hover:text-rose'}`}>Pesanan Saya</NavLink>}
          {!user && <Link to="/register" className="text-sm font-semibold text-cocoa/65 transition hover:text-rose">Daftar</Link>}
          {user && <button onClick={logout} className="text-sm font-semibold text-cocoa/65 transition hover:text-rose">Keluar</button>}
          {canShop && <Link to="/keranjang" className="relative inline-flex items-center gap-2 rounded-full bg-cocoa px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose"><ShoppingBag size={16} /> Keranjang{count > 0 && <span className="ml-1 rounded-full bg-white px-2 py-0.5 text-xs font-bold text-rose">{count}</span>}</Link>}
        </nav>
        <div className="flex items-center gap-2 md:hidden">
          {canShop && <Link aria-label={`Keranjang, ${count} item`} to="/keranjang" className="relative rounded-full border border-cocoa/10 p-2.5 text-cocoa"><ShoppingBag size={18} />{count > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose px-1 text-xs font-bold text-white">{count}</span>}</Link>}
          <button aria-label={open ? 'Tutup menu' : 'Buka menu'} onClick={() => setOpen(!open)} className="rounded-full border border-cocoa/10 p-2.5 text-cocoa">{open ? <X size={18} /> : <Menu size={18} />}</button>
        </div>
      </div>
      {open && <nav className="border-t border-cocoa/10 bg-cream px-5 py-3 md:hidden">{mobileLinks.map((link) => <NavLink key={link.to} to={link.to} end={link.end} onClick={() => setOpen(false)} className={({ isActive }) => `flex items-center justify-between border-b border-cocoa/5 py-3 text-sm font-semibold ${isActive ? 'text-rose' : 'text-cocoa/70'}`}>{link.label}<ChevronDown size={14} className="-rotate-90" /></NavLink>)}{user && <button onClick={() => { logout(); setOpen(false); }} className="w-full border-b border-cocoa/5 py-3 text-left text-sm font-semibold text-cocoa/70">Keluar</button>}</nav>}
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-12 bg-cocoa text-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-9 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div><p className="font-display text-xl font-semibold">Seka Cake</p><p className="mt-1 text-sm text-white/60">Manisnya dekat di hati · Toboali</p></div>
        <p className="text-xs text-white/50">Dibuat dengan sepenuh hati di Bangka Selatan.</p>
      </div>
    </footer>
  );
}

function CartAccessRoute() {
  const { loading, user } = useAuth();
  if (loading) return <div className="mx-auto max-w-3xl px-5 py-20 text-center text-cocoa/60">Memeriksa sesi...</div>;
  if (user && user.role === 'penjual') return <Navigate to="/penjual" replace />;
  return <CartPage />;
}

function App() {
  const { sessionError, user } = useAuth();
  return (
    <div className="flex min-h-screen flex-col">
      {sessionError && <p role="status" className="bg-amber-50 px-5 py-2 text-center text-xs text-amber-900">{sessionError}</p>}
      <Header />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/katalog" element={<CatalogPage />} />
          <Route path="/keranjang" element={<CartAccessRoute />} />
          <Route path="/checkout" element={<RoleRoute roles={['pelanggan']}><CheckoutPage /></RoleRoute>} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="/penjual" element={<RoleRoute roles={['penjual']}><SellerDashboardPage /></RoleRoute>} />
          <Route path="/pelanggan" element={<RoleRoute roles={['pelanggan']}><RoleDashboardPage role="pelanggan" /></RoleRoute>} />
          <Route path="/pesanan-saya" element={<RoleRoute roles={['pelanggan']}><MyOrdersPage /></RoleRoute>} />
          <Route path="/pesanan/:id" element={<RoleRoute roles={['pelanggan']}><OrderPage /></RoleRoute>} />
          <Route path="*" element={<section className="mx-auto max-w-xl px-5 py-24 text-center"><h1 className="font-display text-4xl font-semibold text-cocoa">Halaman tidak ditemukan</h1><Link to="/" className="mt-5 inline-block text-rose underline">Kembali ke beranda</Link></section>} />
        </Routes>
      </main>
      {user && user.role === 'pelanggan' && <ChatWidget />}
      <Footer />
    </div>
  );
}

export default App;
