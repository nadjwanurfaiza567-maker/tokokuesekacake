import { useEffect, useState } from 'react';
import { CheckCircle2, LocateFixed, MapPinned, PackageCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, formatRupiah } from '../api/client';
import MapView from '../components/MapView';
import PageIntro from '../components/PageIntro';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function CheckoutPage() {
  const { items, subtotal, clearCart } = useCart();
  const { token, user } = useAuth();
  const [stores, setStores] = useState([]);
  const [zones, setZones] = useState([]);
  const [storeId, setStoreId] = useState('');
  const [location, setLocation] = useState(null);
  const [customer, setCustomer] = useState({
    name: user && user.fullName ? user.fullName : '',
    phone: user && user.phone ? user.phone : '',
    address: ''
  });
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    api('/stores').then((data) => {
      setStores(data);
      if (data.length) setStoreId(String(data[0].id));
    }).catch((requestError) => setError(requestError.message));
    api('/zones').then(setZones).catch((requestError) => setError(requestError.message));
  }, []);

  function changeLocation(point) {
    setLocation(point);
    setQuote(null);
    setError('');
    if (!storeId) return;
    setBusy(true);
    api('/zones/quote', {
      method: 'POST',
      body: { storeId: Number(storeId), location: point }
    }).then((result) => {
      setQuote(result);
      if (!result.eligible) setError(`${result.message} Jarak dari toko sekitar ${result.distanceMeters.toLocaleString('id-ID')} m.`);
    }).catch((requestError) => setError(requestError.message))
      .finally(() => setBusy(false));
  }

  function useCurrentLocation() {
    setError('');
    if (!navigator.geolocation) {
      setError('Browser ini tidak menyediakan fitur lokasi. Silakan pilih titik di peta.');
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (position) => changeLocation({ lat: position.coords.latitude, lng: position.coords.longitude }),
      (geoError) => {
        setBusy(false);
        setError(geoError.code === geoError.PERMISSION_DENIED
          ? 'Izin lokasi ditolak. Anda tetap dapat memilih titik di peta.'
          : 'Lokasi saat ini tidak dapat diperoleh. Silakan pilih titik di peta.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  }

  async function submitOrder(event) {
    event.preventDefault();
    if (!quote || !quote.eligible || !items.length) return;
    setBusy(true);
    setError('');
    try {
      const order = await api('/orders', {
        method: 'POST',
        token,
        body: {
          storeId: Number(storeId),
          customer: { ...customer, location },
          items: items.map((item) => ({ productId: item.id, quantity: item.quantity }))
        }
      });
      clearCart();
      setReceipt(order);
    } catch (requestError) {
      setError(requestError.message);
      setQuote(null);
    } finally {
      setBusy(false);
    }
  }

  if (receipt) {
    return (
      <section className="mx-auto max-w-2xl px-5 py-20 text-center sm:px-8">
        <div className="rounded-[2rem] bg-[#f4eee5] p-8 sm:p-12">
          <CheckCircle2 size={54} className="mx-auto text-leaf" strokeWidth={1.5} />
          <p className="mt-5 text-xs font-bold uppercase tracking-[.2em] text-rose">Pesanan berhasil</p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-cocoa">Terima kasih, ya!</h1>
          <p className="mt-4 text-cocoa/70">Pesanan <strong>#{receipt.orderId}</strong> sudah tercatat. Simpan nomor ini untuk cek status.</p>
          <div className="mx-auto mt-7 max-w-sm rounded-2xl bg-white p-5 text-left">
            <div className="flex justify-between text-sm text-cocoa/65"><span>Status</span><strong className="text-cocoa">{receipt.status}</strong></div>
            <div className="mt-3 flex justify-between text-sm text-cocoa/65"><span>Ongkir · {receipt.zone.name}</span><span>{formatRupiah(receipt.deliveryFee)}</span></div>
            <div className="mt-3 flex justify-between border-t border-cocoa/10 pt-3 font-semibold text-cocoa"><span>Total</span><span>{formatRupiah(receipt.totalAmount)}</span></div>
          </div>
          <Link to={`/pesanan/${receipt.orderId}`} className="mt-7 inline-flex items-center gap-2 rounded-full bg-cocoa px-6 py-3 font-semibold text-white hover:bg-rose"><PackageCheck size={17} /> Lihat detail pesanan</Link>
        </div>
      </section>
    );
  }

  if (!items.length) {
    return <section className="mx-auto max-w-3xl px-5 py-20 text-center sm:px-8"><h1 className="font-display text-4xl font-semibold text-cocoa">Belum ada yang di-checkout</h1><p className="mt-3 text-cocoa/65">Isi keranjang terlebih dahulu, nanti kami siapkan kuenya.</p><Link to="/katalog" className="mt-6 inline-flex rounded-full bg-rose px-5 py-3 font-semibold text-white">Pilih kue</Link></section>;
  }

  return (
    <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:py-20">
      <PageIntro eyebrow="Checkout" title="Ke mana kue ini akan berlabuh?" description="Pilih titik pengantaran pada peta, cek ongkir, lalu lengkapi data penerima." />
      {error && <p role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      <div className="grid gap-8 xl:grid-cols-[1.05fr_.95fr]">
        <div className="space-y-5">
          <div className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center justify-between gap-4">
              <div><h2 className="font-display text-2xl font-semibold text-cocoa">Lokasi pengantaran</h2><p className="mt-1 text-sm text-cocoa/60">Klik peta untuk cek zona dan ongkir otomatis.</p></div>
              <MapPinned className="shrink-0 text-rose" />
            </div>
            {stores.length > 1 && <select value={storeId} onChange={(event) => { setStoreId(event.target.value); setQuote(null); }} className="mt-5 w-full rounded-xl border border-cocoa/15 bg-cream px-4 py-3 text-cocoa"><option value="">Pilih toko</option>{stores.map((store) => <option key={store.id} value={store.id}>{store.name}</option>)}</select>}
            <MapView stores={stores} zones={zones.filter((zone) => !storeId || zone.storeId === Number(storeId))} selectedLocation={location} onLocationSelect={changeLocation} className="mt-5 h-[340px]" />
            <button type="button" disabled={busy} onClick={useCurrentLocation} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border border-rose px-5 py-3 font-semibold text-rose hover:bg-blush disabled:opacity-40"><LocateFixed size={17} /> Gunakan lokasi GPS</button>
            {busy && <p className="mt-3 text-center text-sm text-cocoa/60">Memeriksa titik lokasi...</p>}
            {quote && quote.eligible && <p className="mt-3 rounded-xl bg-green-50 p-3 text-sm text-green-800">Zona {quote.zone.name} · ongkir {formatRupiah(quote.deliveryFee)} · jarak toko {quote.distanceMeters.toLocaleString('id-ID')} m</p>}
          </div>
          <form id="checkout-form" onSubmit={submitOrder} className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="font-display text-2xl font-semibold text-cocoa">Data penerima</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="field-label">Nama lengkap<input required maxLength="100" value={customer.name} onChange={(event) => setCustomer({ ...customer, name: event.target.value })} className="field-input" /></label>
              <label className="field-label">Nomor telepon<input required type="tel" maxLength="20" value={customer.phone} onChange={(event) => setCustomer({ ...customer, phone: event.target.value })} className="field-input" /></label>
              <label className="field-label sm:col-span-2">Alamat lengkap<input required maxLength="2000" value={customer.address} onChange={(event) => setCustomer({ ...customer, address: event.target.value })} className="field-input" /></label>
            </div>
            <p className="mt-4 text-xs leading-5 text-cocoa/55">Pin peta tersimpan sebagai lokasi pengantaran. Pastikan pin dan alamat yang ditulis sesuai.</p>
          </form>
        </div>
        <aside className="h-fit rounded-[1.5rem] bg-[#fff5ef] p-6 sm:p-8">
          <h2 className="font-display text-2xl font-semibold text-cocoa">Pesananmu</h2>
          <div className="mt-5 space-y-4">
            {items.map((item) => <div key={item.id} className="flex justify-between gap-4 text-sm"><span className="text-cocoa/70">{item.name} <strong className="text-cocoa">× {item.quantity}</strong></span><span className="shrink-0 font-medium text-cocoa">{formatRupiah(item.price * item.quantity)}</span></div>)}
          </div>
          <div className="mt-5 space-y-3 border-t border-cocoa/10 pt-5 text-sm">
            <div className="flex justify-between text-cocoa/65"><span>Subtotal</span><span>{formatRupiah(subtotal)}</span></div>
            <div className="flex justify-between text-cocoa/65"><span>Ongkir</span><span>{quote && quote.eligible ? formatRupiah(quote.deliveryFee) : 'Cek lokasi dulu'}</span></div>
            <div className="flex justify-between border-t border-cocoa/10 pt-4 text-base font-semibold text-cocoa"><span>Total</span><span>{formatRupiah(subtotal + (quote && quote.eligible ? quote.deliveryFee : 0))}</span></div>
          </div>
          <button form="checkout-form" type="submit" disabled={busy || !quote || !quote.eligible} className="mt-6 w-full rounded-full bg-rose px-5 py-3.5 font-semibold text-white hover:bg-cocoa disabled:cursor-not-allowed disabled:opacity-40">{busy ? 'Memproses pesanan...' : `Buat pesanan sebagai ${user && user.fullName}`}</button>
        </aside>
      </div>
    </section>
  );
}
