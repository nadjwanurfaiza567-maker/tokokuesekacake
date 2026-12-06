import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../api/client';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import PageIntro from '../components/PageIntro';
import ProductDetailModal from '../components/ProductDetailModal';
import ProductCard from '../components/ProductCard';

export default function CatalogPage() {
  const { addItem } = useCart();
  const { user } = useAuth();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [categoryId, setCategoryId] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState(null);

  useEffect(() => {
    api('/categories').then(setCategories).catch((requestError) => setError(requestError.message));
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (categoryId) params.set('categoryId', categoryId);
    if (query.trim()) params.set('q', query.trim());
    api(`/products${params.size ? `?${params}` : ''}`)
      .then(setProducts)
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, [categoryId, query]);

  return (
    <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:py-20">
      <PageIntro eyebrow="Katalog Seka" title="Temukan teman manis harimu." description="Pilih kue favoritmu. Stok yang tampil diperbarui langsung dari toko." />
      <div className="mb-8 flex flex-col gap-4 rounded-2xl bg-[#fff5ef] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setCategoryId('')} className={`rounded-full px-4 py-2 text-sm font-semibold ${!categoryId ? 'bg-cocoa text-white' : 'bg-white text-cocoa/70 hover:text-rose'}`}>Semua</button>
          {categories.map((category) => <button key={category.id} onClick={() => setCategoryId(String(category.id))} className={`rounded-full px-4 py-2 text-sm font-semibold ${categoryId === String(category.id) ? 'bg-cocoa text-white' : 'bg-white text-cocoa/70 hover:text-rose'}`}>{category.name}</button>)}
        </div>
        <label className="flex min-w-56 items-center gap-2 rounded-full border border-cocoa/10 bg-white px-4 py-2.5 text-cocoa/50">
          <Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari kue..." className="w-full bg-transparent text-sm text-cocoa outline-none placeholder:text-cocoa/40" />
        </label>
      </div>
      {error && <p className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {loading ? <p className="py-16 text-center text-cocoa/60">Memuat katalog...</p> : products.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{products.map((product) => <ProductCard key={product.id} product={product} onClick={setSelectedProduct} />)}</div>
      ) : <div className="rounded-2xl border border-dashed border-cocoa/20 py-16 text-center text-cocoa/60">Belum ada produk yang cocok. Coba kategori lain, ya.</div>}
      {selectedProduct && <ProductDetailModal key={selectedProduct.id} product={selectedProduct} onClose={() => setSelectedProduct(null)} onAdd={addItem} canAddToCart={!user || user.role === 'pelanggan'} />}
    </section>
  );
}
