import { useEffect, useState } from 'react';
import { Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { formatRupiah } from '../api/client';
import ProductImage from './ProductImage';

export default function ProductDetailModal({ product, onClose, onAdd, canAddToCart = true }) {
  const [quantity, setQuantity] = useState(1);
  const stock = Number(product.stock);

  useEffect(() => {
    function closeOnEscape(event) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-detail-title"
      onClick={onClose}
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/55 p-4"
    >
      <article onClick={(event) => event.stopPropagation()} className="relative grid max-h-[92vh] w-full max-w-4xl overflow-auto rounded-[1.5rem] bg-white shadow-2xl md:grid-cols-2">
        <button type="button" aria-label="Tutup detail produk" onClick={onClose} className="absolute right-4 top-4 z-10 rounded-full bg-white/90 p-2 text-cocoa shadow">
          <X size={19} />
        </button>
        <div className="h-64 bg-blush sm:h-80 md:h-full md:min-h-[440px]">
          <ProductImage src={product.imageUrl} alt={product.name} />
        </div>
        <div className="flex flex-col p-6 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-rose">{product.categoryName || 'Seka pilihan'}</p>
          <h2 id="product-detail-title" className="mt-3 font-display text-3xl font-semibold leading-tight text-cocoa">{product.name}</h2>
          <p className="mt-4 text-2xl font-bold text-rose">{formatRupiah(product.price)}</p>
          <p className={`mt-3 text-sm font-semibold ${stock <= 5 ? 'text-amber-800' : 'text-green-800'}`}>
            {stock < 1 ? 'Stok sedang habis' : `Sisa stok ${stock} produk`}
          </p>
          <div className="mt-6 flex-1 border-t border-cocoa/10 pt-5">
            <h3 className="text-sm font-bold text-cocoa">Tentang produk</h3>
            <p className="mt-2 whitespace-pre-line text-sm leading-6 text-cocoa/70">{product.description || 'Dibuat segar dengan bahan pilihan oleh Seka Cake.'}</p>
          </div>
          {canAddToCart && <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 rounded-full border border-cocoa/15 p-1.5">
              <button type="button" aria-label="Kurangi jumlah" onClick={() => setQuantity((current) => Math.max(1, current - 1))} disabled={quantity <= 1} className="rounded-full p-2 text-cocoa hover:bg-blush disabled:opacity-40"><Minus size={16} /></button>
              <span aria-live="polite" className="min-w-6 text-center font-semibold text-cocoa">{quantity}</span>
              <button type="button" aria-label="Tambah jumlah" onClick={() => setQuantity((current) => Math.min(stock, current + 1))} disabled={quantity >= stock} className="rounded-full p-2 text-cocoa hover:bg-blush disabled:opacity-40"><Plus size={16} /></button>
            </div>
            <button type="button" onClick={() => { onAdd(product, quantity); onClose(); }} disabled={stock < 1} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-rose px-5 py-3 font-semibold text-white hover:bg-cocoa disabled:cursor-not-allowed disabled:opacity-50">
              <ShoppingBag size={17} /> {stock < 1 ? 'Stok habis' : 'Tambah ke Keranjang'}
            </button>
          </div>}
        </div>
      </article>
    </div>
  );
}
