import { useCallback, useEffect, useMemo, useState } from 'react';
import { ImagePlus, Plus, Save, Trash2 } from 'lucide-react';
import { api, apiForm, formatRupiah } from '../api/client';
import MapView from '../components/MapView';
import ProductImage from '../components/ProductImage';

const emptyProduct = { name: '', description: '', imageUrl: '', categoryId: '', price: '', stock: '0' };
const emptyZone = { name: '', deliveryFee: '', area: '' };
const emptyStore = { name: '', address: '', phone: '', openingHours: '', lat: '', lng: '' };

export default function SellerManagementPage({ token }) {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [zones, setZones] = useState([]);
  const [store, setStore] = useState(null);
  const [categoryName, setCategoryName] = useState('');
  const [editingCategory, setEditingCategory] = useState(null);
  const [productForm, setProductForm] = useState(emptyProduct);
  const [productImage, setProductImage] = useState(null);
  const [productPreview, setProductPreview] = useState('');
  const [editingProduct, setEditingProduct] = useState(null);
  const [stockEdits, setStockEdits] = useState({});
  const [storeForm, setStoreForm] = useState(emptyStore);
  const [zoneForm, setZoneForm] = useState(emptyZone);
  const [editingZone, setEditingZone] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadData = useCallback(async () => {
    const [categoryData, productData, storeData, zoneData] = await Promise.all([
      api('/seller/categories', { token }),
      api('/seller/products', { token, cache: 'no-store' }),
      api('/seller/store', { token }),
      api('/seller/zones', { token })
    ]);
    setCategories(categoryData);
    setProducts(productData);
    setStore(storeData);
    setZones(zoneData);
    setStockEdits(Object.fromEntries(productData.map((product) => [product.id, String(product.stock)])));
    const [lng, lat] = storeData.location.coordinates;
    setStoreForm({
      name: storeData.name,
      address: storeData.address,
      phone: storeData.phone || '',
      openingHours: storeData.openingHours || '',
      lat: String(lat),
      lng: String(lng)
    });
  }, [token]);

  useEffect(() => {
    loadData().catch((requestError) => setError(requestError.message));
  }, [loadData]);

  useEffect(() => {
    if (!productImage) {
      setProductPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(productImage);
    setProductPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [productImage]);

  const storeForMap = useMemo(() => store ? [store] : [], [store]);

  async function runAction(action, successText) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
      await loadData();
      setMessage(successText);
      return true;
    } catch (requestError) {
      setError(requestError.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveCategory(event) {
    event.preventDefault();
    const editingId = editingCategory && editingCategory.id;
    const success = await runAction(
      () => api(editingId ? `/seller/categories/${editingId}` : '/seller/categories', {
        method: editingId ? 'PUT' : 'POST',
        token,
        body: { name: categoryName }
      }),
      'Kategori tersimpan.'
    );
    if (success) {
      setCategoryName('');
      setEditingCategory(null);
    }
  }

  async function saveProduct(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    const form = new FormData();
    form.append('name', productForm.name);
    form.append('description', productForm.description);
    form.append('categoryId', String(Number(productForm.categoryId)));
    form.append('price', String(Number(productForm.price)));
    form.append('stock', String(Number(productForm.stock)));
    if (productForm.imageUrl.trim()) form.append('imageUrl', productForm.imageUrl.trim());
    if (productImage) form.append('image', productImage);
    try {
      await apiForm(
        editingProduct ? `/seller/products/${editingProduct}` : '/seller/products',
        form,
        { method: editingProduct ? 'PUT' : 'POST', token }
      );
      await loadData();
      setProductForm(emptyProduct);
      setProductImage(null);
      setEditingProduct(null);
      setMessage('Produk tersimpan.');
    } catch (requestError) {
      setError(requestError.message);
      await loadData().catch((loadError) => setError(`${requestError.message} Data belum dapat dimuat ulang: ${loadError.message}`));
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
    await runAction(
      () => api(`/seller/products/${product.id}/stock`, { method: 'PATCH', token, body: { stock } }),
      `Stok ${product.name} diperbarui.`
    );
  }

  async function saveStore(event) {
    event.preventDefault();
    await runAction(
      () => api('/seller/store', {
        method: 'PUT',
        token,
        body: {
          name: storeForm.name,
          address: storeForm.address,
          phone: storeForm.phone || null,
          openingHours: storeForm.openingHours || null,
          location: { lat: Number(storeForm.lat), lng: Number(storeForm.lng) }
        }
      }),
      'Informasi toko tersimpan.'
    );
  }

  async function saveZone(event) {
    event.preventDefault();
    let area;
    try {
      area = JSON.parse(zoneForm.area);
    } catch {
      setError('GeoJSON area tidak dapat dibaca. Periksa format JSON.');
      return;
    }
    const id = editingZone;
    const success = await runAction(
      () => api(id ? `/seller/zones/${id}` : '/seller/zones', {
        method: id ? 'PUT' : 'POST',
        token,
        body: { name: zoneForm.name, deliveryFee: Number(zoneForm.deliveryFee), area }
      }),
      'Zona pengiriman tersimpan.'
    );
    if (success) {
      setZoneForm(emptyZone);
      setEditingZone(null);
    }
  }

  function chooseStoreLocation(point) {
    setStoreForm((current) => ({ ...current, lat: point.lat.toFixed(7), lng: point.lng.toFixed(7) }));
  }

  function editProduct(product) {
    setEditingProduct(product.id);
    setProductForm({
      name: product.name,
      description: product.description || '',
      imageUrl: product.imageUrl || '',
      categoryId: String(product.categoryId),
      price: String(product.price),
      stock: String(product.stock)
    });
    setProductImage(null);
  }

  const lowStockCount = products.filter((product) => Number(product.stock) <= 5).length;

  return (
    <div className="space-y-7">
      {message && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{message}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl bg-[#fff5ef] p-5"><p className="text-sm font-bold uppercase tracking-wider text-cocoa/55">Jumlah produk</p><p className="mt-2 font-display text-3xl font-semibold text-rose">{products.length}</p></article>
        <article className="rounded-2xl bg-[#fff5ef] p-5"><p className="text-sm font-bold uppercase tracking-wider text-cocoa/55">Stok menipis (≤ 5)</p><p className="mt-2 font-display text-3xl font-semibold text-rose">{lowStockCount}</p></article>
        <article className="rounded-2xl bg-[#fff5ef] p-5"><p className="text-sm font-bold uppercase tracking-wider text-cocoa/55">Zona pengantaran</p><p className="mt-2 font-display text-3xl font-semibold text-rose">{zones.length}</p></article>
      </div>

      <div className="grid gap-7 xl:grid-cols-2">
        <section className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="font-display text-2xl font-semibold text-cocoa">Data toko & titik peta</h2>
          <p className="mt-2 text-sm leading-6 text-cocoa/60">Klik peta atau ubah koordinat untuk memperbarui lokasi toko.</p>
          <form onSubmit={saveStore} className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="field-label">Nama toko<input required maxLength="100" value={storeForm.name} onChange={(event) => setStoreForm({ ...storeForm, name: event.target.value })} className="field-input" /></label>
            <label className="field-label">Telepon<input maxLength="20" value={storeForm.phone} onChange={(event) => setStoreForm({ ...storeForm, phone: event.target.value })} className="field-input" /></label>
            <label className="field-label sm:col-span-2">Alamat<input required maxLength="5000" value={storeForm.address} onChange={(event) => setStoreForm({ ...storeForm, address: event.target.value })} className="field-input" /></label>
            <label className="field-label sm:col-span-2">Jam buka<input maxLength="50" value={storeForm.openingHours} onChange={(event) => setStoreForm({ ...storeForm, openingHours: event.target.value })} className="field-input" /></label>
            <label className="field-label">Latitude<input required type="number" step="any" min="-90" max="90" value={storeForm.lat} onChange={(event) => setStoreForm({ ...storeForm, lat: event.target.value })} className="field-input" /></label>
            <label className="field-label">Longitude<input required type="number" step="any" min="-180" max="180" value={storeForm.lng} onChange={(event) => setStoreForm({ ...storeForm, lng: event.target.value })} className="field-input" /></label>
            {store && <div className="sm:col-span-2"><MapView stores={storeForMap} zones={zones} selectedLocation={storeForm.lat && storeForm.lng ? { lat: Number(storeForm.lat), lng: Number(storeForm.lng) } : null} onLocationSelect={chooseStoreLocation} className="h-56" /></div>}
            <button disabled={busy || !store} className="inline-flex items-center justify-center gap-2 rounded-full bg-rose px-5 py-3 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-2"><Save size={16} /> Simpan informasi toko</button>
          </form>
        </section>

        <section className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="font-display text-2xl font-semibold text-cocoa">Kategori produk</h2>
          <form onSubmit={saveCategory} className="mt-4 flex flex-wrap gap-2">
            <input required maxLength="100" value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="Nama kategori" className="field-input min-w-48 flex-1" />
            <button disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-rose px-4 py-2.5 text-sm font-semibold text-white"><Save size={15} /> {editingCategory ? 'Simpan' : 'Tambah'}</button>
            {editingCategory && <button type="button" onClick={() => { setEditingCategory(null); setCategoryName(''); }} className="rounded-full border border-cocoa/15 px-4 py-2 text-sm">Batal</button>}
          </form>
          <div className="mt-4 divide-y divide-cocoa/10">
            {categories.map((category) => <div key={category.id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className="font-medium text-cocoa">{category.name}</span>
              <div className="flex gap-4">
                <button type="button" onClick={() => { setEditingCategory(category); setCategoryName(category.name); }} className="font-semibold text-rose">Ubah</button>
                <button type="button" onClick={() => window.confirm(`Hapus kategori "${category.name}"?`) && runAction(() => api(`/seller/categories/${category.id}`, { method: 'DELETE', token }), 'Kategori dihapus.')} aria-label={`Hapus kategori ${category.name}`} className="text-cocoa/45 hover:text-red-600"><Trash2 size={17} /></button>
              </div>
            </div>)}
            {!categories.length && <p className="py-4 text-sm text-cocoa/55">Belum ada kategori.</p>}
          </div>
        </section>
      </div>

      <section className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
        <h2 className="font-display text-2xl font-semibold text-cocoa">{editingProduct ? 'Ubah produk' : 'Tambah produk'}</h2>
        <form onSubmit={saveProduct} className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <label className="field-label">Nama produk<input required maxLength="150" value={productForm.name} onChange={(event) => setProductForm({ ...productForm, name: event.target.value })} className="field-input" /></label>
          <label className="field-label">Kategori<select required value={productForm.categoryId} onChange={(event) => setProductForm({ ...productForm, categoryId: event.target.value })} className="field-input"><option value="">Pilih kategori</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <label className="field-label">Harga (Rp)<input required min="1" step="1" type="number" value={productForm.price} onChange={(event) => setProductForm({ ...productForm, price: event.target.value })} className="field-input" /></label>
          <label className="field-label">Stok<input required min="0" step="1" type="number" value={productForm.stock} onChange={(event) => setProductForm({ ...productForm, stock: event.target.value })} className="field-input" /></label>
          <label className="field-label">URL foto produk (opsional)<input maxLength="255" value={productForm.imageUrl} onChange={(event) => setProductForm({ ...productForm, imageUrl: event.target.value })} placeholder="https://..." className="field-input" /></label>
          <label className="field-label">Upload foto JPG/PNG/WEBP<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setProductImage(event.target.files?.[0] || null)} className="field-input text-sm" /></label>
          <label className="field-label sm:col-span-2 xl:col-span-3">Deskripsi<textarea maxLength="5000" value={productForm.description} onChange={(event) => setProductForm({ ...productForm, description: event.target.value })} rows="3" className="field-input" /></label>
          {(productPreview || productForm.imageUrl) && <div className="h-32 w-40 overflow-hidden rounded-xl bg-blush"><ProductImage src={productPreview || productForm.imageUrl} alt={productForm.name || 'Pratinjau produk'} /></div>}
          <div className="flex flex-wrap items-end gap-2 sm:col-span-2 xl:col-span-3">
            <button disabled={busy || !categories.length} className="inline-flex items-center gap-2 rounded-full bg-rose px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"><Plus size={16} /> {editingProduct ? 'Simpan perubahan' : 'Simpan produk'}</button>
            {editingProduct && <button type="button" onClick={() => { setEditingProduct(null); setProductForm(emptyProduct); setProductImage(null); }} className="rounded-full border border-cocoa/15 px-4 py-3 text-sm">Batal</button>}
          </div>
        </form>
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {products.map((product) => <article key={product.id} className="rounded-xl bg-cream p-4">
            <div className="flex items-center gap-3">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-blush"><ProductImage src={product.imageUrl} alt={product.name} /></div>
              <div className="min-w-0 flex-1"><p className="truncate font-semibold text-cocoa">{product.name}</p><p className="mt-1 text-sm text-cocoa/55">{product.categoryName} · {formatRupiah(product.price)}</p><p className={`mt-1 text-sm font-semibold ${Number(product.stock) <= 5 ? 'text-amber-800' : 'text-green-800'}`}>{product.stock} stok{Number(product.stock) <= 5 ? ' · menipis' : ''}</p></div>
              <div className="flex gap-3"><button type="button" onClick={() => editProduct(product)} className="text-sm font-semibold text-rose">Ubah</button><button type="button" onClick={() => window.confirm(`Hapus produk "${product.name}"?`) && runAction(() => api(`/seller/products/${product.id}`, { method: 'DELETE', token }), 'Produk dihapus.')} aria-label={`Hapus ${product.name}`} className="text-cocoa/45 hover:text-red-600"><Trash2 size={17} /></button></div>
            </div>
            <form onSubmit={(event) => { event.preventDefault(); updateStock(product); }} className="mt-3 flex items-center gap-2 border-t border-cocoa/10 pt-3">
              <label className="sr-only" htmlFor={`stock-${product.id}`}>Stok {product.name}</label>
              <input id={`stock-${product.id}`} type="number" min="0" step="1" value={stockEdits[product.id] ?? product.stock} onChange={(event) => setStockEdits({ ...stockEdits, [product.id]: event.target.value })} className="field-input mt-0 py-2" />
              <button disabled={busy} className="shrink-0 rounded-full bg-cocoa px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Perbarui stok</button>
            </form>
          </article>)}
        </div>
      </section>

      <section className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
        <h2 className="font-display text-2xl font-semibold text-cocoa">{editingZone ? 'Ubah zona pengiriman' : 'Zona pengiriman & ongkir'}</h2>
        <form onSubmit={saveZone} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="field-label">Nama zona<input required maxLength="100" value={zoneForm.name} onChange={(event) => setZoneForm({ ...zoneForm, name: event.target.value })} className="field-input" /></label>
          <label className="field-label">Ongkir (Rp)<input required min="0" step="1" type="number" value={zoneForm.deliveryFee} onChange={(event) => setZoneForm({ ...zoneForm, deliveryFee: event.target.value })} className="field-input" /></label>
          <label className="field-label sm:col-span-2">Area GeoJSON Polygon<textarea required value={zoneForm.area} onChange={(event) => setZoneForm({ ...zoneForm, area: event.target.value })} placeholder={'{"type":"Polygon","coordinates":[[[106.45,-3.0],[106.48,-3.0],[106.48,-3.03],[106.45,-3.03],[106.45,-3.0]]]}'} rows="5" className="field-input font-mono text-sm" /></label>
          <div className="flex gap-2 sm:col-span-2">
            <button disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-rose px-5 py-3 text-sm font-semibold text-white"><Save size={16} /> Simpan zona</button>
            {editingZone && <button type="button" onClick={() => { setEditingZone(null); setZoneForm(emptyZone); }} className="rounded-full border border-cocoa/15 px-4 py-3 text-sm">Batal</button>}
          </div>
        </form>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {zones.map((zone) => <article key={zone.id} className="flex items-center justify-between gap-3 rounded-xl bg-cream p-4">
            <div><p className="font-semibold text-cocoa">{zone.name}</p><p className="mt-1 text-sm text-cocoa/60">{formatRupiah(zone.deliveryFee)}</p></div>
            <div className="flex gap-4"><button type="button" onClick={() => { setEditingZone(zone.id); setZoneForm({ name: zone.name, deliveryFee: String(zone.deliveryFee), area: JSON.stringify(zone.area, null, 2) }); }} className="font-semibold text-rose">Ubah</button><button type="button" onClick={() => window.confirm(`Hapus zona "${zone.name}"?`) && runAction(() => api(`/seller/zones/${zone.id}`, { method: 'DELETE', token }), 'Zona dihapus.')} aria-label={`Hapus zona ${zone.name}`} className="text-cocoa/45 hover:text-red-600"><Trash2 size={17} /></button></div>
          </article>)}
          {!zones.length && <p className="py-4 text-sm text-cocoa/55">Belum ada zona pengiriman.</p>}
        </div>
      </section>
    </div>
  );
}
