import { useCallback, useEffect, useState } from 'react';
import { BarChart3, ClipboardList, LogOut, MessageCircle, RefreshCw, Store } from 'lucide-react';
import { api, formatRupiah } from '../api/client';
import { useAuth } from '../context/AuthContext';
import OrderProgress from '../components/OrderProgress';
import PageIntro from '../components/PageIntro';
import PaymentProofPanel from '../components/PaymentProofPanel';
import ProductImage from '../components/ProductImage';
import PrintReceiptButton from '../components/PrintReceiptButton';
import SellerChatPanel from '../components/SellerChatPanel';
import SellerManagementPage from './SellerManagementPage';
import SellerSalesReportPage from './SellerSalesReportPage';

const tabs = [
  { id: 'orders', label: 'Pesanan Masuk', Icon: ClipboardList },
  { id: 'chat', label: 'Forum Chat Pelanggan', Icon: MessageCircle },
  { id: 'management', label: 'Kelola Produk & Toko', Icon: Store },
  { id: 'reports', label: 'Laporan Penjualan & Omzet', Icon: BarChart3 }
];

export default function SellerDashboardPage() {
  const { token, user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('orders');
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const loadOrders = useCallback(async () => {
    setOrders(await api('/seller/orders', { token }));
  }, [token]);

  useEffect(() => {
    loadOrders().catch((requestError) => {
      if (requestError.status === 401) logout();
      setError(requestError.message);
    });
  }, [loadOrders, logout]);

  async function changeStatus(order, status) {
    if (status === 'CANCELLED' && !window.confirm(`Batalkan pesanan #${order.id}? Stok akan dikembalikan.`)) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api(`/seller/orders/${order.id}/status`, { method: 'PATCH', token, body: { status } });
      await loadOrders();
      setMessage(`Status pesanan #${order.id} diperbarui.`);
    } catch (requestError) {
      if (requestError.status === 401) logout();
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmPayment(order) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api(`/seller/orders/${order.id}/payment-status`, { method: 'PATCH', token, body: { status: 'PAID' } });
      await loadOrders();
      setMessage(`Pembayaran pesanan #${order.id} dikonfirmasi.`);
    } catch (requestError) {
      if (requestError.status === 401) logout();
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function refreshOrders() {
    setBusy(true);
    setError('');
    try {
      await loadOrders();
      setMessage('Daftar pesanan diperbarui.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  const pendingCount = orders.filter((order) => order.status === 'PENDING').length;

  return (
    <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:py-16">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <PageIntro eyebrow="Operasional toko" title="Dapur Seka hari ini." description={`Halo ${user.fullName}. Kelola pesanan dan operasional toko dari satu tempat.`} />
        <div className="flex gap-2">
          {activeTab === 'orders' && <button type="button" onClick={refreshOrders} disabled={busy} className="inline-flex items-center gap-2 rounded-full border border-cocoa/15 px-4 py-2.5 text-sm font-semibold text-cocoa disabled:opacity-50"><RefreshCw size={15} /> Muat ulang</button>}
          <button type="button" onClick={logout} className="inline-flex items-center gap-2 rounded-full bg-cocoa px-4 py-2.5 text-sm font-semibold text-white"><LogOut size={15} /> Keluar</button>
        </div>
      </div>

      <div className="mb-7 grid gap-4 sm:grid-cols-2">
        <article className="rounded-2xl bg-[#fff5ef] p-5">
          <p className="text-sm font-bold uppercase tracking-wider text-cocoa/55">Toko</p>
          <p className="mt-2 flex items-center gap-2 font-semibold text-cocoa"><Store size={17} className="text-rose" /> Toko #{user.storeId || 'belum diatur'}</p>
          <p className="mt-1 text-sm text-cocoa/55">Informasi, lokasi, dan zona dikelola pada tab Kelola Produk & Toko.</p>
        </article>
        <article className="rounded-2xl bg-[#fff5ef] p-5">
          <p className="text-sm font-bold uppercase tracking-wider text-cocoa/55">Perlu diproses</p>
          <p className="mt-2 font-display text-3xl font-semibold text-rose">{pendingCount}</p>
        </article>
      </div>

      {message && <p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-800">{message}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <div role="tablist" aria-label="Menu pengelolaan toko" className="mb-6 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {tabs.map(({ id, label, Icon }) => <button
          key={id}
          type="button"
          role="tab"
          id={`seller-tab-${id}`}
          aria-selected={activeTab === id}
          aria-controls={activeTab === id ? 'seller-active-panel' : undefined}
          onClick={() => { setActiveTab(id); setMessage(''); setError(''); }}
          className={`flex min-h-14 items-center justify-center gap-2 rounded-xl border px-3 py-3 text-center text-sm font-semibold transition ${activeTab === id ? 'border-cocoa bg-cocoa text-white' : 'border-cocoa/10 bg-white text-cocoa/70 hover:border-rose hover:text-rose'}`}
        >
          <Icon size={17} /> {label}
        </button>)}
      </div>

      <div id="seller-active-panel" role="tabpanel" aria-labelledby={`seller-tab-${activeTab}`}>
        {activeTab === 'orders' && <section className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center justify-between gap-3"><h2 className="font-display text-2xl font-semibold text-cocoa">Pesanan masuk</h2><span className="rounded-full bg-blush px-3 py-1 text-sm font-bold text-rose">{orders.length}</span></div>
          <div className="mt-5 space-y-4">
            {orders.map((order) => (
              <article key={order.id} className="rounded-2xl bg-cream p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="font-semibold text-cocoa">#{order.id} · {order.customerName}</p><p className="mt-1 text-sm text-cocoa/55">{new Date(order.orderDate).toLocaleString('id-ID')} · {formatRupiah(order.totalAmount)}</p></div>
                  <select aria-label={`Status pesanan ${order.id}`} value={order.status} disabled={busy || ['COMPLETED', 'CANCELLED'].includes(order.status)} onChange={(event) => changeStatus(order, event.target.value)} className="rounded-full border border-cocoa/15 bg-white px-3 py-2 text-sm font-semibold text-cocoa disabled:opacity-70">
                    <option value={order.status}>{order.status}</option>
                    {order.status === 'PENDING' && <><option value="PROCESSING">PROCESSING</option><option value="CANCELLED">CANCELLED</option></>}
                    {order.status === 'PROCESSING' && <><option value="COMPLETED">COMPLETED</option><option value="CANCELLED">CANCELLED</option></>}
                  </select>
                </div>
                <p className="mt-3 text-sm text-cocoa/65">{order.deliveryMethod === 'PICKUP' ? 'Ambil di toko' : 'Diantar kurir'} · {order.paymentMethod === 'TRANSFER_BANK' ? 'Transfer bank' : 'Tunai'} · Pembayaran: {order.paymentStatus || 'UNPAID'}</p>
                <div className="my-5"><OrderProgress status={order.status} /></div>
                <div className="space-y-2 border-t border-cocoa/10 pt-3">
                  {order.items.map((item) => <div key={item.productId} className="flex items-center justify-between gap-3 text-sm">
                    <div className="flex items-center gap-3"><div className="h-12 w-12 overflow-hidden rounded-lg bg-white"><ProductImage src={item.imageUrl} alt={item.productName} productName={item.productName} /></div><span className="text-cocoa/70">{item.productName} × {item.quantity}</span></div>
                    <span className="text-cocoa">{formatRupiah(item.unitPrice * item.quantity)}</span>
                  </div>)}
                </div>
                <p className="mt-3 text-sm leading-5 text-cocoa/55">{order.address}{order.phone ? ` · ${order.phone}` : ''}</p>
                <PaymentProofPanel order={order} token={token} canConfirm onConfirm={() => confirmPayment(order)} busy={busy} />
                <div className="mt-3 flex justify-end"><PrintReceiptButton order={order} /></div>
              </article>
            ))}
            {!orders.length && <p className="py-8 text-center text-sm text-cocoa/55">Belum ada pesanan untuk toko ini.</p>}
          </div>
        </section>}
        {activeTab === 'chat' && <SellerChatPanel token={token} active />}
        {activeTab === 'management' && <SellerManagementPage token={token} />}
        {activeTab === 'reports' && <SellerSalesReportPage token={token} />}
      </div>
    </section>
  );
}
