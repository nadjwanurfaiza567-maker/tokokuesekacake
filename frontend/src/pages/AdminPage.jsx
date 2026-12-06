import { useCallback, useEffect, useState } from 'react';
import { ImagePlus, LogOut, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { api, formatRupiah, uploadFile } from '../api/client';
import { useAuth } from '../context/AuthContext';
import PageIntro from '../components/PageIntro';
import MapView from '../components/MapView';
import PaymentProofPanel from '../components/PaymentProofPanel';
import ProductImage from '../components/ProductImage';
import PrintReceiptButton from '../components/PrintReceiptButton';

const emptyProduct = { name: '', description: '', imageUrl: '', categoryId: '', price: '', stock: '0' };
const emptyZone = { name: '', storeId: '', deliveryFee: '', area: '' };
const emptyStore = { name: '', address: '', phone: '', openingHours: '', lat: '', lng: '' };

export default function AdminPage() {
  const { token, logout } = useAuth();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [zones, setZones] = useState([]);
  const [stores, setStores] = useState([]);
  const [orders, setOrders] = useState([]);
  const [report, setReport] = useState(null);
  const [categoryName, setCategoryName] = useState('');
  const [editingCategory, setEditingCategory] = useState(null);
  const [productForm, setProductForm] = useState(emptyProduct);
  const [productImage, setProductImage] = useState(null);
  const [productImagePreview, setProductImagePreview] = useState('');
  const [editingProduct, setEditingProduct] = useState(null);
  const [zoneForm, setZoneForm] = useState(emptyZone);
  const [editingZone, setEditingZone] = useState(null);
  const [storeForm, setStoreForm] = useState(emptyStore);
  const [editingStore, setEditingStore] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!productImage) {
      setProductImagePreview('');
      return undefined;
    }
    const url = URL.createObjectURL(productImage);
    setProductImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [productImage]);

  const loadData = useCallback(async (activeToken = token) => {
    const options = { token: activeToken };
    const [categoryData, productData, zoneData, orderData, storeData, reportData] = await Promise.all([
      api('/admin/categories', options),
      api('/admin/products', options),
      api('/admin/zones', options),
      api('/admin/orders', options),
      api('/admin/stores', options),
      api('/admin/reports/summary', options)
    ]);
    setCategories(categoryData);
    setProducts(productData);
    setZones(zoneData);
    setOrders(orderData);
    setStores(storeData);
    setReport(reportData);
  }, [token]);

  useEffect(() => {
    if (!token) return;
    loadData().catch((requestError) => {
      if (requestError.status === 401) signOut();
      else setError(requestError.message);
    });
  }, [token, loadData]);

  function signOut() {
    logout();
    setCategories([]);
    setProducts([]);
    setZones([]);
    setOrders([]);
  }

  function saveStore(event) {
    event.preventDefault();
    const body = {
      name: storeForm.name,
      address: storeForm.address,
      phone: storeForm.phone || null,
      openingHours: storeForm.openingHours || null,
      location: { lat: Number(storeForm.lat), lng: Number(storeForm.lng) }
    };
    const method = editingStore ? 'PUT' : 'POST';
    const path = editingStore ? `/admin/stores/${editingStore}` : '/admin/stores';
    runAction(() => api(path, { method, token, body }), 'Data toko tersimpan.')
      .then((success) => { if (success) { setStoreForm(emptyStore); setEditingStore(null); } });
  }

  function startStoreEdit(store) {
    const [lng, lat] = store.location.coordinates;
    setEditingStore(store.id);
    setStoreForm({
      name: store.name,
      address: store.address,
      phone: store.phone || '',
      openingHours: store.openingHours || '',
      lat: String(lat),
      lng: String(lng)
    });
  }

  function chooseStoreLocation(point) {
    setStoreForm({ ...storeForm, lat: point.lat.toFixed(7), lng: point.lng.toFixed(7) });
  }

  async function runAction(action, successMessage) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
      await loadData();
      setMessage(successMessage);
      return true;
    } catch (requestError) {
      if (requestError.status === 401) signOut();
      setError(requestError.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function saveCategory(event) {
    event.preventDefault();
    const method = editingCategory ? 'PUT' : 'POST';
    const path = editingCategory ? `/admin/categories/${editingCategory.id}` : '/admin/categories';
    runAction(() => api(path, { method, token, body: { name: categoryName } }), 'Kategori tersimpan.')
      .then((success) => { if (success) { setCategoryName(''); setEditingCategory(null); } });
  }

  async function saveProduct(event) {
    event.preventDefault();
    const body = {
      ...productForm,
      imageUrl: productForm.imageUrl.trim() || null,
      categoryId: Number(productForm.categoryId),
      price: Number(productForm.price),
      stock: Number(productForm.stock)
    };
    const method = editingProduct ? 'PUT' : 'POST';
    const path = editingProduct ? `/admin/products/${editingProduct}` : '/admin/products';
    let imageUploadError = '';
    const success = await runAction(async () => {
      const saved = await api(path, { method, token, body });
      if (productImage) {
        try {
          await uploadFile(`/admin/products/${saved.id}/image`, productImage, { token });
        } catch (uploadError) {
          imageUploadError = uploadError.message;
        }
      }
    }, 'Produk tersimpan.');
    if (success) {
      setProductForm(emptyProduct);
      setProductImage(null);
      setEditingProduct(null);
      if (imageUploadError) setError(`Produk tersimpan, tetapi foto belum terunggah: ${imageUploadError}`);
    }
  }

  function startProductEdit(product) {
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function saveZone(event) {
    event.preventDefault();
    let area;
    try {
      area = JSON.parse(zoneForm.area);
    } catch {
      setError('GeoJSON area tidak dapat dibaca. Periksa format JSON.');
      return;
    }
    const body = { ...zoneForm, storeId: Number(zoneForm.storeId), deliveryFee: Number(zoneForm.deliveryFee), area };
    const method = editingZone ? 'PUT' : 'POST';
    const path = editingZone ? `/admin/zones/${editingZone}` : '/admin/zones';
    runAction(() => api(path, { method, token, body }), 'Zona tersimpan.')
      .then((success) => { if (success) { setZoneForm(emptyZone); setEditingZone(null); } });
  }

  function startZoneEdit(zone) {
    setEditingZone(zone.id);
    setZoneForm({
      name: zone.name,
      storeId: String(zone.storeId),
      deliveryFee: String(zone.deliveryFee),
      area: JSON.stringify(zone.area, null, 2)
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:py-16">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <PageIntro eyebrow="Panel admin" title="Dapur di balik layar." description="Kelola produk, stok, zona pengiriman, dan status pesanan." />
        <div className="flex gap-2">
          <button onClick={() => runAction(() => Promise.resolve(), 'Data diperbarui.')} disabled={busy} className="inline-flex items-center gap-2 rounded-full border border-cocoa/15 px-4 py-2.5 text-sm font-semibold text-cocoa hover:border-rose disabled:opacity-50"><RefreshCw size={15} /> Muat ulang</button>
          <button onClick={signOut} className="inline-flex items-center gap-2 rounded-full bg-cocoa px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose"><LogOut size={15} /> Keluar</button>
        </div>
      </div>
      {message && <p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-800">{message}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      {report && <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Total pesanan', report.summary.orderCount],
          ['Penjualan (tidak termasuk batal)', formatRupiah(report.summary.salesAmount)],
          ['Menunggu diproses', report.summary.pendingCount || 0],
          ['Pesanan selesai', report.summary.completedCount || 0]
        ].map(([label, value]) => <article key={label} className="rounded-2xl bg-[#fff5ef] p-5"><p className="text-xs font-bold uppercase tracking-wider text-cocoa/55">{label}</p><p className="mt-2 font-display text-2xl font-semibold text-rose">{value}</p></article>)}
      </div>}

      <div className="grid gap-8 xl:grid-cols-2">
        <div className="space-y-8">
          <section className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="font-display text-2xl font-semibold text-cocoa">{editingStore ? `Ubah toko #${editingStore}` : 'Data toko & titik peta'}</h2>
            <p className="mt-2 text-sm leading-6 text-cocoa/60">Klik peta untuk memperbarui titik lokasi. Marker berwarna menunjukkan toko yang terdaftar.</p>
            <form onSubmit={saveStore} className="mt-4 grid gap-3 sm:grid-cols-2">
              <input required maxLength="100" value={storeForm.name} onChange={(event) => setStoreForm({ ...storeForm, name: event.target.value })} placeholder="Nama toko" className="field-input" />
              <input maxLength="20" value={storeForm.phone} onChange={(event) => setStoreForm({ ...storeForm, phone: event.target.value })} placeholder="Telepon" className="field-input" />
              <input required maxLength="5000" value={storeForm.address} onChange={(event) => setStoreForm({ ...storeForm, address: event.target.value })} placeholder="Alamat toko (mis. Jl. Jenderal Sudirman)" className="field-input sm:col-span-2" />
              <input maxLength="50" value={storeForm.openingHours} onChange={(event) => setStoreForm({ ...storeForm, openingHours: event.target.value })} placeholder="Jam buka" className="field-input sm:col-span-2" />
              <label className="field-label">Latitude<input required type="number" step="any" min="-90" max="90" value={storeForm.lat} onChange={(event) => setStoreForm({ ...storeForm, lat: event.target.value })} className="field-input" /></label>
              <label className="field-label">Longitude<input required type="number" step="any" min="-180" max="180" value={storeForm.lng} onChange={(event) => setStoreForm({ ...storeForm, lng: event.target.value })} className="field-input" /></label>
              {stores.length > 0 && <div className="sm:col-span-2"><MapView stores={stores} zones={zones} selectedLocation={storeForm.lat && storeForm.lng ? { lat: Number(storeForm.lat), lng: Number(storeForm.lng) } : null} onLocationSelect={chooseStoreLocation} className="h-56" /></div>}
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <button disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-rose px-5 py-2.5 text-sm font-semibold text-white"><Save size={15} /> {editingStore ? 'Simpan toko' : 'Tambah toko'}</button>
                {editingStore && <button type="button" onClick={() => { setEditingStore(null); setStoreForm(emptyStore); }} className="rounded-full border px-4 py-2 text-sm">Batal</button>}
              </div>
            </form>
            <div className="mt-4 divide-y divide-cocoa/10">
              {stores.map((store) => <div key={store.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div><p className="font-semibold text-cocoa">#{store.id} · {store.name}</p><p className="mt-1 text-xs text-cocoa/55">{store.address}</p></div>
                <div className="flex gap-3"><button onClick={() => startStoreEdit(store)} className="font-semibold text-rose">Ubah</button><button onClick={() => { if (window.confirm(`Hapus toko "${store.name}"? Toko yang masih memiliki zona atau pesanan tidak dapat dihapus.`)) runAction(() => api(`/admin/stores/${store.id}`, { method: 'DELETE', token }), 'Toko dihapus.'); }} className="text-cocoa/40 hover:text-red-600"><Trash2 size={16} /></button></div>
              </div>)}
            </div>
          </section>

          <section className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="font-display text-2xl font-semibold text-cocoa">Kategori</h2>
            <form onSubmit={saveCategory} className="mt-4 flex flex-wrap gap-2">
              <input required maxLength="100" value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="Nama kategori" className="field-input min-w-48 flex-1" />
              <button disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-rose px-4 py-2.5 text-sm font-semibold text-white"><Save size={15} /> {editingCategory ? 'Simpan' : 'Tambah'}</button>
              {editingCategory && <button type="button" onClick={() => { setEditingCategory(null); setCategoryName(''); }} className="rounded-full border px-4 py-2 text-sm">Batal</button>}
            </form>
            <div className="mt-4 divide-y divide-cocoa/10">
              {categories.map((category) => <div key={category.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="font-medium text-cocoa">{category.name}</span><div className="flex gap-3"><button onClick={() => { setEditingCategory(category); setCategoryName(category.name); }} className="font-semibold text-rose">Ubah</button><button onClick={() => { if (window.confirm(`Hapus kategori "${category.name}"? Kategori yang berisi produk tidak dapat dihapus.`)) runAction(() => api(`/admin/categories/${category.id}`, { method: 'DELETE', token }), 'Kategori dihapus.'); }} aria-label="Hapus kategori" className="text-cocoa/40 hover:text-red-600"><Trash2 size={16} /></button></div></div>)}
              {!categories.length && <p className="py-4 text-sm text-cocoa/55">Belum ada kategori.</p>}
            </div>
          </section>

          <section className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="font-display text-2xl font-semibold text-cocoa">{editingProduct ? 'Ubah produk' : 'Tambah produk'}</h2>
            <form onSubmit={saveProduct} className="mt-4 grid gap-3 sm:grid-cols-2">
              <input required maxLength="150" value={productForm.name} onChange={(event) => setProductForm({ ...productForm, name: event.target.value })} placeholder="Nama produk" className="field-input" />
              <select required value={productForm.categoryId} onChange={(event) => setProductForm({ ...productForm, categoryId: event.target.value })} className="field-input"><option value="">Pilih kategori</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
              <input required min="1" step="1" type="number" value={productForm.price} onChange={(event) => setProductForm({ ...productForm, price: event.target.value })} placeholder="Harga (Rp)" className="field-input" />
              <input required min="0" step="1" type="number" value={productForm.stock} onChange={(event) => setProductForm({ ...productForm, stock: event.target.value })} placeholder="Stok" className="field-input" />
              <textarea maxLength="5000" value={productForm.description} onChange={(event) => setProductForm({ ...productForm, description: event.target.value })} placeholder="Deskripsi produk" rows="3" className="field-input sm:col-span-2" />
              <label className="field-label sm:col-span-2">URL foto produk (opsional)<input maxLength="255" type="text" value={productForm.imageUrl} onChange={(event) => setProductForm({ ...productForm, imageUrl: event.target.value })} placeholder="https://... atau file upload" className="field-input" /></label>
              <label className="field-label sm:col-span-2"><span className="inline-flex items-center gap-2"><ImagePlus size={16} className="text-rose" />Upload foto JPG/PNG/WEBP (maks. 5 MB)</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setProductImage(event.target.files && event.target.files[0] || null)} className="field-input text-sm" /></label>
              {(productImagePreview || productForm.imageUrl) && <div className="h-28 w-36 overflow-hidden rounded-xl bg-blush sm:col-span-2"><ProductImage src={productImagePreview || productForm.imageUrl} alt="Pratinjau foto produk" /></div>}
              <div className="flex gap-2 sm:col-span-2">
                <button disabled={busy || !categories.length} className="inline-flex items-center gap-2 rounded-full bg-rose px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><Plus size={15} /> {editingProduct ? 'Simpan perubahan' : 'Simpan produk'}</button>
                {editingProduct && <button type="button" onClick={() => { setEditingProduct(null); setProductForm(emptyProduct); setProductImage(null); }} className="rounded-full border px-4 py-2 text-sm">Batal</button>}
              </div>
            </form>
            <div className="mt-5 divide-y divide-cocoa/10">
              {products.map((product) => <div key={product.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="flex items-center gap-3"><div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-blush"><ProductImage src={product.imageUrl} alt={product.name} /></div><div><p className="font-semibold text-cocoa">{product.name}</p><p className="mt-1 text-xs text-cocoa/55">{product.categoryName} · {formatRupiah(product.price)} · stok <span className={product.stock <= 5 ? 'font-bold text-amber-700' : ''}>{product.stock}{product.stock <= 5 ? ' · menipis' : ''}</span></p></div></div>
                <div className="flex gap-3"><button onClick={() => startProductEdit(product)} className="font-semibold text-rose">Ubah</button><button onClick={() => { if (window.confirm(`Hapus produk "${product.name}"?`)) runAction(() => api(`/admin/products/${product.id}`, { method: 'DELETE', token }), 'Produk dihapus.'); }} aria-label={`Hapus ${product.name}`} className="text-cocoa/40 hover:text-red-600"><Trash2 size={16} /></button></div>
              </div>)}
              {!products.length && <p className="py-4 text-sm text-cocoa/55">Belum ada produk.</p>}
            </div>
          </section>
        </div>

        <div className="space-y-8">
          <section className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center justify-between gap-3"><div><h2 className="font-display text-2xl font-semibold text-cocoa">Ringkasan 7 hari</h2><p className="mt-1 text-xs text-cocoa/55">Nilai penjualan hanya dari pesanan selesai.</p></div></div>
            {report && <div className="mt-5 space-y-3">{report.dailySales.map((day) => <div key={day.date} className="flex items-center justify-between gap-4 rounded-xl bg-cream px-4 py-3 text-sm"><span className="text-cocoa/65">{new Date(day.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} · {day.orderCount} pesanan</span><strong className="text-cocoa">{formatRupiah(day.salesAmount)}</strong></div>)}{!report.dailySales.length && <p className="py-3 text-sm text-cocoa/55">Belum ada data penjualan.</p>}</div>}
          </section>

          <section className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="font-display text-2xl font-semibold text-cocoa">{editingZone ? 'Ubah zona pengiriman' : 'Zona pengiriman'}</h2>
            <form onSubmit={saveZone} className="mt-4 grid gap-3 sm:grid-cols-2">
              <input required maxLength="100" value={zoneForm.name} onChange={(event) => setZoneForm({ ...zoneForm, name: event.target.value })} placeholder="Nama zona" className="field-input" />
              <input required min="1" type="number" value={zoneForm.storeId} onChange={(event) => setZoneForm({ ...zoneForm, storeId: event.target.value })} placeholder="ID toko" className="field-input" />
              <input required min="0" step="1" type="number" value={zoneForm.deliveryFee} onChange={(event) => setZoneForm({ ...zoneForm, deliveryFee: event.target.value })} placeholder="Ongkir (Rp)" className="field-input sm:col-span-2" />
              <label className="field-label sm:col-span-2">Area GeoJSON Polygon<textarea required value={zoneForm.area} onChange={(event) => setZoneForm({ ...zoneForm, area: event.target.value })} placeholder={'{"type":"Polygon","coordinates":[[[107.8,-3.0],[107.9,-3.0],[107.9,-3.1],[107.8,-3.1],[107.8,-3.0]]]}'} rows="5" className="field-input mt-2 font-mono text-xs" /></label>
              <div className="flex gap-2 sm:col-span-2"><button disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-rose px-5 py-2.5 text-sm font-semibold text-white"><Save size={15} /> Simpan zona</button>{editingZone && <button type="button" onClick={() => { setEditingZone(null); setZoneForm(emptyZone); }} className="rounded-full border px-4 py-2 text-sm">Batal</button>}</div>
            </form>
            <div className="mt-4 divide-y divide-cocoa/10">
              {zones.map((zone) => <div key={zone.id} className="flex items-center justify-between gap-3 py-3 text-sm"><div><p className="font-semibold text-cocoa">{zone.name}</p><p className="mt-1 text-xs text-cocoa/55">Toko #{zone.storeId} · {formatRupiah(zone.deliveryFee)}</p></div><div className="flex gap-3"><button onClick={() => startZoneEdit(zone)} className="font-semibold text-rose">Ubah</button><button onClick={() => { if (window.confirm(`Hapus zona "${zone.name}"?`)) runAction(() => api(`/admin/zones/${zone.id}`, { method: 'DELETE', token }), 'Zona dihapus.'); }} aria-label={`Hapus zona ${zone.name}`} className="text-cocoa/40 hover:text-red-600"><Trash2 size={16} /></button></div></div>)}
              {!zones.length && <p className="py-4 text-sm text-cocoa/55">Belum ada zona.</p>}
            </div>
          </section>

          <section className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center justify-between gap-3"><h2 className="font-display text-2xl font-semibold text-cocoa">Pesanan terbaru</h2><span className="rounded-full bg-blush px-3 py-1 text-xs font-bold text-rose">{orders.length}</span></div>
            <div className="mt-4 space-y-3">
              {orders.map((order) => <article key={order.id} className="rounded-xl bg-cream p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="font-semibold text-cocoa">#{order.id} · {order.customerName}</p><p className="mt-1 text-xs text-cocoa/55">{new Date(order.orderDate).toLocaleString('id-ID')} · {formatRupiah(order.totalAmount)}</p></div>
                  <select aria-label={`Ubah status pesanan ${order.id}`} value={order.status} onChange={(event) => {
                    const status = event.target.value;
                    if (status === 'CANCELLED' && !window.confirm(`Batalkan pesanan #${order.id}? Stok akan dikembalikan.`)) {
                      event.target.value = order.status;
                      return;
                    }
                    runAction(() => api(`/admin/orders/${order.id}/status`, { method: 'PATCH', token, body: { status } }), 'Status pesanan diperbarui.');
                  }} className="rounded-full border border-cocoa/15 bg-white px-3 py-1.5 text-xs font-semibold text-cocoa">
                    <option value={order.status}>{order.status}</option>
                    {order.status === 'PENDING' && <><option value="PROCESSING">PROCESSING</option><option value="CANCELLED">CANCELLED</option></>}
                    {order.status === 'PROCESSING' && <><option value="COMPLETED">COMPLETED</option><option value="CANCELLED">CANCELLED</option></>}
                  </select>
                </div>
                <div className="mt-3 space-y-2">
                  {order.items.map((item) => <div key={item.productId} className="flex items-center gap-2 text-xs text-cocoa/65"><div className="h-9 w-9 overflow-hidden rounded-md bg-white"><ProductImage src={item.imageUrl} alt={item.productName} /></div><span>{item.productName} × {item.quantity}</span></div>)}
                </div>
                <p className="mt-1 text-xs text-cocoa/50">{order.address}{order.phone ? ` · ${order.phone}` : ''}</p>
                <PaymentProofPanel
                  order={order}
                  token={token}
                  canConfirm
                  busy={busy}
                  onConfirm={() => runAction(
                    () => api(`/admin/orders/${order.id}/payment-status`, { method: 'PATCH', token, body: { status: 'PAID' } }),
                    `Pembayaran pesanan #${order.id} dikonfirmasi.`
                  )}
                />
                <div className="mt-3 flex justify-end"><PrintReceiptButton order={order} /></div>
              </article>)}
              {!orders.length && <p className="py-5 text-center text-sm text-cocoa/55">Belum ada pesanan masuk.</p>}
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
