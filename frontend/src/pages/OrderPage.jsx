import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, formatRupiah } from '../api/client';
import OrderProgress from '../components/OrderProgress';
import PageIntro from '../components/PageIntro';
import PaymentProofPanel from '../components/PaymentProofPanel';
import ProductImage from '../components/ProductImage';
import { useAuth } from '../context/AuthContext';

export default function OrderPage() {
  const { id } = useParams();
  const { token } = useAuth();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api(`/orders/${id}`, { token }).then(setOrder).catch((requestError) => setError(requestError.message));
  }, [id, token]);

  return (
    <section className="mx-auto max-w-3xl px-5 py-14 sm:px-8 lg:py-20">
      {error ? <div className="rounded-2xl bg-red-50 p-6 text-red-800">{error}</div> : !order ? <p className="py-12 text-center text-cocoa/60">Memuat pesanan...</p> : (
        <>
          <PageIntro eyebrow={`Pesanan #${order.id}`} title="Terima kasih sudah memesan." description="Status pesananmu akan diperbarui oleh tim Seka Cake." />
          <div className="rounded-[1.5rem] border border-cocoa/10 bg-white p-6 shadow-soft sm:p-8">
            <div className="flex items-center justify-between border-b border-cocoa/10 pb-4"><span className="text-sm text-cocoa/60">Status pesanan</span><strong className="rounded-full bg-blush px-4 py-2 text-sm text-rose">{order.status}</strong></div>
            <div className="my-7"><OrderProgress status={order.status} /></div>
            <p className="mt-4 text-sm leading-6 text-cocoa/65">{order.customerName} · {order.address}</p>
            <div className="mt-6 space-y-3">
              {order.items.map((item) => <div key={item.productId} className="flex items-center justify-between gap-4 text-sm">
                <div className="flex items-center gap-3"><div className="h-14 w-14 overflow-hidden rounded-lg bg-blush"><ProductImage src={item.imageUrl} alt={item.productName} productName={item.productName} /></div><span className="text-cocoa/70">{item.productName} × {item.quantity}</span></div>
                <span className="font-medium text-cocoa">{formatRupiah(item.unitPrice * item.quantity)}</span>
              </div>)}
            </div>
            <PaymentProofPanel
              order={order}
              token={token}
              allowUpload
              onUploaded={() => api(`/orders/${id}`, { token }).then(setOrder)}
            />
            <div className="mt-5 flex justify-between border-t border-cocoa/10 pt-5 font-semibold text-cocoa"><span>Total pesanan</span><span>{formatRupiah(order.totalAmount)}</span></div>
          </div>
        </>
      )}
      <Link to="/" className="mt-7 inline-flex rounded-full border border-cocoa/15 px-5 py-3 text-sm font-semibold text-cocoa hover:border-rose">Kembali ke beranda</Link>
    </section>
  );
}
