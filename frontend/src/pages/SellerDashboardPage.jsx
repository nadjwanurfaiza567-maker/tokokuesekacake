import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, LogOut, RefreshCw, Save, Store } from 'lucide-react';
import { api, formatRupiah } from '../api/client';
import { useAuth } from '../context/AuthContext';
import OrderProgress from '../components/OrderProgress';
import PageIntro from '../components/PageIntro';
import PaymentProofPanel from '../components/PaymentProofPanel';
import ProductImage from '../components/ProductImage';
import SellerChatPanel from '../components/SellerChatPanel';
import PrintReceiptButton from '../components/PrintReceiptButton';

export default function SellerDashboardPage() {
  const { token, user, logout } = useAuth();
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [stockEdits, setStockEdits] = useState({});
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    const [orderData, productData] = await Promise.all([
      api('/seller/orders', { token }),
      api('/seller/products', { token })
    ]);
    setOrders(orderData);
    setProducts(productData);
    setStockEdits(Object.fromEntries(productData.map((product) => [product.id, String(product.stock)])));
  }, [token]);

  useEffect(() => {
    loadData().catch((requestError) => {
      if (requestError.status === 401) logout();
      setError(requestError.message);
    });
  }, [loadData, logout]);

  async function changeStatus(order, status) {
    if (status === 'CANCELLED' && !window.confirm(`Batalkan pesanan #${order.id}? Stok akan dikembalikan.`)) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api(`/seller/orders/${order.id}/status`, { method: 'PATCH', token, body: { status } });
      await loadData();
      setMessage(`Status pesanan #${order.id} diperbarui.`);
    } catch (requestError) {
      if (requestError.status === 401) logout();
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function updateStock(product) {
    const stock = Number(stockEdits[product.id]);
    if (!Number.isSafeInteger(stock) || stock < 0) {
      setError('Stok harus berupa bilangan bulat nol atau lebih.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api(`/seller/products/${product.id}/stock`, { method: 'PATCH', token, body: { stock } });
      await loadData();
      setMessage(`Stok ${product.name} berhasil diperbarui.`);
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
      await loadData();
      setMessage(`Pembayaran pesanan #${order.id} dikonfirmasi.`);
    } catch (requestError) {
      if (requestError.status === 401) logout();
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  const pendingCount = orders.filter((order) => order.status === 'PENDING').length;
  const lowStock = products.filter((product) => Number(product.stock) <= 5).length;

  return (
    <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:py-16">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <PageIntro eyebrow="Operasional toko" title="Dapur Seka hari ini." description={`Halo ${user.fullName}. Proses pesanan dan perbarui persediaan toko.`} />
        <div className="flex gap-2">
          <button onClick={() => { setBusy(true); loadData().catch((e) => setError(e.message)).finally(() => setBusy(false)); }} disabled={busy} className="inline-flex items-center gap-2 rounded-full border border-cocoa/15 px-4 py-2.5 text-sm font-semibold text-cocoa"><RefreshCw size={15} /> Muat ulang</button>
          <button onClick={logout} className="inline-flex items-center gap-2 rounded-full bg-cocoa px-4 py-2.5 text-sm font-semibold text-white"><LogOut size={15} /> Keluar</button>
        </div>
      </div>
      <div className="mb-7 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-[#fff5ef] p-5"><p className="text-xs font-bold uppercase tracking-wider text-cocoa/55">Toko</p><p className="mt-2 flex items-center gap-2 font-semibold text-cocoa"><Store size={17} className="text-rose" /> Toko #{user.storeId || 'belum diatur'}</p><p className="mt-1 text-xs text-cocoa/50">Jl. Jenderal Sudirman, Toboali</p></div>
        <div className="rounded-2xl bg-[#fff5ef] p-5"><p className="text-xs font-bold uppercase tracking-wider text-cocoa/55">Perlu diproses</p><p className="mt-2 font-display text-3xl font-semibold text-rose">{pendingCount}</p></div>
        <div className="rounded-2xl bg-[#fff5ef] p-5"><p className="text-xs font-bold uppercase tracking-wider text-cocoa/55">Stok menipis (≤ 5)</p><p className="mt-2 flex items-center gap-2 font-display text-3xl font-semibold text-rose">{lowStock}<AlertTriangle size={20} /></p></div>
      </div>
      {message && <p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-800">{message}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <div className="grid gap-8 xl:grid-cols-[1.25fr_.75fr]">
        <section className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center justify-between"><h2 className="font-display text-2xl font-semibold text-cocoa">Pesanan masuk</h2><span className="rounded-full bg-blush px-3 py-1 text-xs font-bold text-rose">{orders.length}</span></div>
          <div className="mt-5 space-y-4">
            {orders.map((order) => (
              <article key={order.id} className="rounded-2xl bg-cream p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="font-semibold text-cocoa">#{order.id} · {order.customerName}</p><p className="mt-1 text-xs text-cocoa/55">{new Date(order.orderDate).toLocaleString('id-ID')} · {formatRupiah(order.totalAmount)}</p></div>
                  <select aria-label={`Status pesanan ${order.id}`} value={order.status} disabled={busy || ['COMPLETED', 'CANCELLED'].includes(order.status)} onChange={(event) => changeStatus(order, event.target.value)} className="rounded-full border border-cocoa/15 bg-white px-3 py-2 text-xs font-semibold text-cocoa disabled:opacity-70">
                    <option value={order.status}>{order.status}</option>
                    {order.status === 'PENDING' && <><option value="PROCESSING">PROCESSING</option><option value="CANCELLED">CANCELLED</option></>}
                    {order.status === 'PROCESSING' && <><option value="COMPLETED">COMPLETED</option><option value="CANCELLED">CANCELLED</option></>}
                  </select>
                </div>
                <div className="my-5"><OrderProgress status={order.status} /></div>
                <div className="space-y-2 border-t border-cocoa/10 pt-3">
                  {order.items.map((item) => <div key={item.productId} className="flex items-center justify-between gap-3 text-sm">
                    <div className="flex items-center gap-3"><div className="h-12 w-12 overflow-hidden rounded-lg bg-white"><ProductImage src={item.imageUrl} alt={item.productName} /></div><span className="text-cocoa/70">{item.productName} × {item.quantity}</span></div>
                    <span className="text-cocoa">{formatRupiah(item.unitPrice * item.quantity)}</span>
                  </div>)}
                </div>
                <p className="mt-3 text-xs leading-5 text-cocoa/55">{order.address}{order.phone ? ` · ${order.phone}` : ''}</p>
                <PaymentProofPanel order={order} token={token} canConfirm onConfirm={() => confirmPayment(order)} busy={busy} />
                <div className="mt-3 flex justify-end"><PrintReceiptButton order={order} /></div>
              </article>
            ))}
            {!orders.length && <p className="py-8 text-center text-sm text-cocoa/55">Belum ada pesanan untuk toko ini.</p>}
          </div>
        </section>

        <section className="h-fit rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="font-display text-2xl font-semibold text-cocoa">Persediaan harian</h2>
          <p className="mt-2 text-xs leading-5 text-cocoa/55">Produk dan stok disimpan bersama dalam tabel products; schema saat ini tidak memisahkan stok per toko.</p>
          <div className="mt-5 divide-y divide-cocoa/10">
            {products.map((product) => (
              <div key={product.id} className="py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3"><div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-blush"><ProductImage src={product.imageUrl} alt={product.name} /></div><div><p className="font-semibold text-cocoa">{product.name}</p><p className="mt-1 text-xs text-cocoa/55">{product.categoryName} · {formatRupiah(product.price)}</p></div></div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${product.stock <= 5 ? 'bg-amber-50 text-amber-800' : 'bg-green-50 text-green-800'}`}>{product.stock} stok</span>
                </div>
                <div className="mt-3 flex gap-2">
                  <input aria-label={`Stok ${product.name}`} type="number" min="0" step="1" value={stockEdits[product.id] ?? product.stock} onChange={(event) => setStockEdits({ ...stockEdits, [product.id]: event.target.value })} className="field-input mt-0 py-2" />
                  <button disabled={busy} onClick={() => updateStock(product)} className="inline-flex shrink-0 items-center gap-2 rounded-full bg-cocoa px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"><Save size={14} /> Simpan</button>
                </div>
              </div>
            ))}
            {!products.length && <p className="py-8 text-sm text-cocoa/55">Belum ada produk dalam katalog.</p>}
          </div>
        </section>
      </div>
      <div className="mt-8"><SellerChatPanel token={token} /></div>
    </section>
  );
}
