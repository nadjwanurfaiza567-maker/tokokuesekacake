import { ArrowUpRight } from 'lucide-react';
import { formatRupiah } from '../api/client';
import ProductImage from './ProductImage';

export default function ProductCard({ product, onClick }) {
  const soldOut = Number(product.stock) < 1;
  return (
    <button
      type="button"
      onClick={() => onClick(product)}
      aria-label={`Lihat detail ${product.name}`}
      className="block w-full overflow-hidden rounded-[1.4rem] border border-cocoa/5 bg-white text-left shadow-soft transition duration-300 hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-rose"
    >
      <div className="relative h-52 overflow-hidden bg-blush">
        <ProductImage src={product.imageUrl} alt={product.name} productName={product.name} />
        <div className="absolute left-5 top-5 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-cocoa/70">
          {product.categoryName || 'Seka pilihan'}
        </div>
      </div>
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-semibold text-cocoa">{product.name}</h3>
            {product.description && <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-cocoa/60">{product.description}</p>}
          </div>
          <p className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${product.stock <= 5 && !soldOut ? 'bg-amber-50 text-amber-800' : 'bg-cream text-rose'}`}>
            {soldOut ? 'Habis' : product.stock <= 5 ? `Menipis · ${Number(product.stock)}` : `${Number(product.stock)} stok`}
          </p>
        </div>
        <div className="mt-5 flex items-center justify-between border-t border-cocoa/10 pt-4">
          <span className="font-semibold text-cocoa">{formatRupiah(product.price)}</span>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-rose">{soldOut ? 'Habis' : 'Lihat detail'} <ArrowUpRight size={15} /></span>
        </div>
      </div>
    </button>
  );
}
