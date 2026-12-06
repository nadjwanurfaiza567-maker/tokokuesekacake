import { CakeSlice, Plus } from 'lucide-react';
import { formatRupiah } from '../api/client';

const cardColors = ['bg-blush', 'bg-[#f3e8d6]', 'bg-[#e9eee2]', 'bg-[#f2e7e2]'];

export default function ProductCard({ product, onAdd }) {
  const soldOut = Number(product.stock) < 1;
  return (
    <article className="overflow-hidden rounded-[1.4rem] border border-cocoa/5 bg-white shadow-soft transition duration-300 hover:-translate-y-1">
      <div className={`relative flex h-48 items-center justify-center ${cardColors[product.id % cardColors.length]}`}>
        <div className="absolute left-5 top-5 rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-cocoa/70">
          {product.categoryName || 'Seka pilihan'}
        </div>
        <span className="rounded-full bg-white/60 p-7 text-rose"><CakeSlice size={48} strokeWidth={1.2} /></span>
        <div className="absolute bottom-4 right-5 h-2 w-14 rounded-full bg-white/60" />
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
          <button type="button" onClick={() => onAdd(product)} disabled={soldOut} className="inline-flex items-center gap-2 rounded-full bg-cocoa px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose disabled:cursor-not-allowed disabled:opacity-40">
            <Plus size={16} /> {soldOut ? 'Habis' : 'Tambah'}
          </button>
        </div>
      </div>
    </article>
  );
}
