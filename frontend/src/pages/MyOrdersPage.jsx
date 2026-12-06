import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatRupiah } from '../api/client';
import OrderProgress from '../components/OrderProgress';
import PageIntro from '../components/PageIntro';
import PaymentProofPanel from '../components/PaymentProofPanel';
import ProductImage from '../components/ProductImage';
import { useAuth } from '../context/AuthContext';

export default function MyOrdersPage() {
  const { token } = useAuth();
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(() => {
    setLoading(true);
    api('/orders/mine', { token })
      .then(setOrders)
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, [token]);

  useEffect(() => { loadOrders(); }, [loadOrders]);

  return (
    <section className="mx-auto max-w-5xl px-5 py-14 sm:px-8 lg:py-20">
      <PageIntro eyebrow="Pesanan saya" title="Perjalanan pesananmu." description="Lihat status terbaru dan progress kue yang sedang disiapkan." />
      {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      {loading ? <p className="py-12 text-center text-cocoa/60">Memuat pesanan...</p>
        : orders.length ? <div className="space-y-5">
          {orders.map((order) => (
            <article key={order.id} className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-xs font-bold uppercase tracking-wider text-rose">Pesanan #{order.id}</p><p className="mt-1 text-sm text-cocoa/55">{new Date(order.orderDate).toLocaleString('id-ID')}</p></div>
                <span className="rounded-full bg-blush px-3 py-1.5 text-xs font-bold text-rose">{order.status}</span>
              </div>
              <div className="my-7"><OrderProgress status={order.status} /></div>
              <div className="space-y-2 border-t border-cocoa/10 pt-4">
                {order.items.map((item) => <div key={item.productId} className="flex items-center justify-between gap-4 text-sm">
                  <div className="flex items-center gap-3"><div className="h-14 w-14 overflow-hidden rounded-lg bg-blush"><ProductImage src={item.imageUrl} alt={item.productName} productName={item.productName} /></div><span className="text-cocoa/70">{item.productName} × {item.quantity}</span></div>
                  <span className="font-medium text-cocoa">{formatRupiah(item.unitPrice * item.quantity)}</span>
                </div>)}
              </div>
              <PaymentProofPanel order={order} token={token} allowUpload onUploaded={loadOrders} />
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-cocoa/10 pt-4">
                <span className="text-sm text-cocoa/60">Total <strong className="ml-2 text-cocoa">{formatRupiah(order.totalAmount)}</strong></span>
                <Link to={`/pesanan/${order.id}`} className="text-sm font-semibold text-rose hover:text-cocoa">Detail pesanan →</Link>
              </div>
            </article>
          ))}
          <button onClick={loadOrders} className="rounded-full border border-cocoa/15 px-5 py-2.5 text-sm font-semibold text-cocoa hover:border-rose">Perbarui status</button>
        </div> : <div className="rounded-2xl bg-[#fff5ef] p-10 text-center"><p className="font-display text-2xl font-semibold text-cocoa">Belum ada pesanan</p><p className="mt-2 text-sm text-cocoa/60">Pilih kue favoritmu untuk membuat pesanan pertama.</p><Link to="/katalog" className="mt-5 inline-flex rounded-full bg-rose px-5 py-3 text-sm font-semibold text-white">Buka katalog</Link></div>}
    </section>
  );
}
