import { Link } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { formatRupiah } from '../api/client';
import PageIntro from '../components/PageIntro';
import ProductImage from '../components/ProductImage';
import { useCart } from '../context/CartContext';

export default function CartPage() {
  const { items, subtotal, setQuantity, syncError } = useCart();
  return (
    <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-20">
      <PageIntro eyebrow="Keranjang" title="Pilihan manismu." description="Periksa kembali pesanan sebelum menentukan lokasi pengantaran." />
      {syncError && <p role="alert" className="mb-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Data produk terbaru belum dapat dimuat: {syncError}. Harga dan stok akan tetap diperiksa kembali saat checkout.</p>}
      {!items.length ? (
        <div className="rounded-[1.8rem] bg-[#fff5ef] px-6 py-16 text-center">
          <ShoppingBag className="mx-auto text-rose" size={40} strokeWidth={1.3} />
          <h2 className="mt-4 font-display text-2xl font-semibold text-cocoa">Keranjangmu masih kosong</h2>
          <p className="mt-2 text-cocoa/65">Pilih kue favorit untuk memulai pesanan.</p>
          <Link to="/katalog" className="mt-6 inline-flex rounded-full bg-rose px-5 py-3 font-semibold text-white">Buka katalog</Link>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
          <div className="space-y-3">
            {items.map((item) => (
              <article key={item.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-cocoa/10 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex min-w-56 flex-1 items-center gap-4"><div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-blush"><ProductImage src={item.imageUrl} alt={item.name} /></div><div><h2 className="font-display text-xl font-semibold text-cocoa">{item.name}</h2><p className="mt-1 text-sm text-cocoa/60">{formatRupiah(item.price)} per buah</p></div></div>
                <div className="flex items-center gap-3">
                  <button aria-label={`Kurangi ${item.name}`} onClick={() => setQuantity(item.id, item.quantity - 1)} className="rounded-full border border-cocoa/15 p-2 text-cocoa hover:border-rose"><Minus size={15} /></button>
                  <span className="min-w-6 text-center font-semibold text-cocoa">{item.quantity}</span>
                  <button aria-label={`Tambah ${item.name}`} disabled={item.quantity >= item.stock} onClick={() => setQuantity(item.id, item.quantity + 1)} className="rounded-full border border-cocoa/15 p-2 text-cocoa hover:border-rose disabled:opacity-40"><Plus size={15} /></button>
                  <button aria-label={`Hapus ${item.name}`} onClick={() => setQuantity(item.id, 0)} className="ml-1 rounded-full p-2 text-cocoa/40 hover:bg-red-50 hover:text-red-600"><Trash2 size={17} /></button>
                </div>
                <p className="w-full text-right font-semibold text-cocoa sm:w-auto">{formatRupiah(item.price * item.quantity)}</p>
              </article>
            ))}
            <Link to="/katalog" className="inline-flex items-center gap-2 pt-3 text-sm font-semibold text-rose hover:text-cocoa">Lanjut belanja <ArrowRight size={15} /></Link>
          </div>
          <aside className="h-fit rounded-[1.5rem] bg-[#fff5ef] p-6">
            <h2 className="font-display text-2xl font-semibold text-cocoa">Ringkasan</h2>
            <div className="mt-5 flex justify-between border-b border-cocoa/10 pb-4 text-sm text-cocoa/65"><span>Subtotal</span><span>{formatRupiah(subtotal)}</span></div>
            <div className="flex justify-between py-4 text-sm text-cocoa/65"><span>Ongkos kirim</span><span>Dihitung berikutnya</span></div>
            <Link to="/checkout" className="mt-2 flex items-center justify-center gap-2 rounded-full bg-rose px-5 py-3.5 font-semibold text-white hover:bg-cocoa">Lanjut checkout <ArrowRight size={16} /></Link>
          </aside>
        </div>
      )}
    </section>
  );
}
