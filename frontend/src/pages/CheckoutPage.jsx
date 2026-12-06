import { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, Copy, LocateFixed, MapPinned, PackageCheck, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, BANGKA_BOUNDS, formatRupiah, isInsideBangkaBounds, uploadFile } from '../api/client';
import MapView from '../components/MapView';
import PageIntro from '../components/PageIntro';
import ProductImage from '../components/ProductImage';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

const bankAccounts = [
  { bank: 'Bank BCA', number: '8530-4421-90', owner: 'Seka Cake Toboali' },
  { bank: 'Bank BRI', number: '0189-01-045210-53-4', owner: 'Seka Cake Toboali' }
];
const bangkaMapBounds = [
  [BANGKA_BOUNDS.minLat, BANGKA_BOUNDS.minLng],
  [BANGKA_BOUNDS.maxLat, BANGKA_BOUNDS.maxLng]
];

export default function CheckoutPage() {
  const { items, subtotal, clearCart } = useCart();
  const { token, user } = useAuth();
  const [stores, setStores] = useState([]);
  const [zones, setZones] = useState([]);
  const [storeId, setStoreId] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState('DELIVERY');
  const [paymentMethod, setPaymentMethod] = useState('TUNAI');
  const [location, setLocation] = useState(null);
  const [customer, setCustomer] = useState({
    name: user && user.fullName ? user.fullName : '',
    phone: user && user.phone ? user.phone : '',
    address: ''
  });
  const [quote, setQuote] = useState(null);
  const [paymentFile, setPaymentFile] = useState(null);
  const [paymentPreview, setPaymentPreview] = useState('');
  const [error, setError] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const store = stores.find((entry) => String(entry.id) === String(storeId));

  useEffect(() => {
    api('/stores').then((data) => {
      setStores(data);
      if (data.length) setStoreId(String(data[0].id));
    }).catch((requestError) => setError(requestError.message));
    api('/zones').then(setZones).catch((requestError) => setError(requestError.message));
  }, []);

  useEffect(() => {
    if (!paymentFile) {
      setPaymentPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(paymentFile);
    setPaymentPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [paymentFile]);

  function changeLocation(point, nextStoreId = storeId) {
    setLocation(point);
    setQuote(null);
    setError('');
    if (!isInsideBangkaBounds(point)) {
      const message = 'Titik ini berada di luar area Pulau Bangka. Silakan pilih titik di dalam pulau atau ambil sendiri di toko.';
      setQuote({ eligible: false, message, reason: 'OUTSIDE_BANGKA_BOUNDS' });
      setError(message);
      setBusy(false);
      return;
    }
    if (!nextStoreId) return;
    setBusy(true);
    api('/zones/quote', {
      method: 'POST',
      body: { storeId: Number(nextStoreId), location: point }
    }).then((result) => {
      setQuote(result);
      if (!result.eligible) setError(result.message);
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

  async function copyAccount(number) {
    try {
      await navigator.clipboard.writeText(number);
      setCopyMessage(`Nomor rekening ${number} berhasil disalin.`);
    } catch {
      setCopyMessage('Nomor rekening tidak dapat disalin otomatis. Silakan salin secara manual.');
    }
  }

  async function submitOrder(event) {
    event.preventDefault();
    const deliveryAvailable = deliveryMethod === 'PICKUP' || (quote && quote.eligible);
    if (!deliveryAvailable || !items.length) return;
    if (paymentMethod === 'TRANSFER_BANK' && !paymentFile) {
      setError('Unggah bukti transfer agar pesanan dapat dikirim.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const order = await api('/orders', {
        method: 'POST',
        token,
        body: {
          storeId: Number(storeId),
          deliveryMethod,
          paymentMethod,
          customer: {
            ...customer,
            address: customer.address.trim(),
            location: deliveryMethod === 'DELIVERY' ? location : null
          },
          items: items.map((item) => ({ productId: item.id, quantity: item.quantity }))
        }
      });
      let paymentProofError = '';
      if (paymentMethod === 'TRANSFER_BANK' && paymentFile) {
        try {
          await uploadFile(`/orders/${order.orderId}/payment-proof`, paymentFile, { token });
        } catch (uploadError) {
          paymentProofError = uploadError.message;
        }
      }
      clearCart();
      setReceipt({ ...order, paymentProofError });
    } catch (requestError) {
      setError(requestError.message);
      if (requestError.code === 'INSUFFICIENT_STOCK' || requestError.code === 'OUTSIDE_DELIVERY_ZONE'
        || requestError.code === 'OUTSIDE_DELIVERY_RANGE' || requestError.code === 'OUTSIDE_BANGKA_BOUNDS') {
        setQuote(null);
      }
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
          <p className="mt-4 text-cocoa/70">Pesanan <strong>#{receipt.orderId}</strong> sudah tercatat.</p>
          <div className="mx-auto mt-7 max-w-sm rounded-2xl bg-white p-5 text-left">
            <div className="flex justify-between text-sm text-cocoa/65"><span>Pengambilan</span><strong className="text-cocoa">{receipt.deliveryMethod === 'PICKUP' ? 'Ambil di toko' : 'Diantar kurir'}</strong></div>
            {receipt.deliveryMethod === 'DELIVERY' && <div className="mt-3 flex justify-between text-sm text-cocoa/65"><span>Jarak · ongkir</span><span>{Number(receipt.distanceKm).toLocaleString('id-ID')} km · {formatRupiah(receipt.deliveryFee)}</span></div>}
            <div className="mt-3 flex justify-between text-sm text-cocoa/65"><span>Pembayaran</span><strong className="text-cocoa">{receipt.paymentMethod === 'TRANSFER_BANK' ? 'Transfer bank' : 'Tunai'}</strong></div>
            <div className="mt-3 flex justify-between border-t border-cocoa/10 pt-3 font-semibold text-cocoa"><span>Total</span><span>{formatRupiah(receipt.totalAmount)}</span></div>
          </div>
          {receipt.paymentProofError && <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-3 text-left text-sm text-amber-900">Pesanan sudah tercatat, tetapi bukti transfer belum terunggah: {receipt.paymentProofError}. Unggah kembali di halaman detail pesanan.</p>}
          <Link to={`/pesanan/${receipt.orderId}`} className="mt-7 inline-flex items-center gap-2 rounded-full bg-cocoa px-6 py-3 font-semibold text-white hover:bg-rose"><PackageCheck size={17} /> Lihat detail pesanan</Link>
        </div>
      </section>
    );
  }

  if (!items.length) {
    return <section className="mx-auto max-w-3xl px-5 py-20 text-center sm:px-8"><h1 className="font-display text-4xl font-semibold text-cocoa">Belum ada yang di-checkout</h1><p className="mt-3 text-cocoa/65">Isi keranjang terlebih dahulu, nanti kami siapkan kuenya.</p><Link to="/katalog" className="mt-6 inline-flex rounded-full bg-rose px-5 py-3 font-semibold text-white">Pilih kue</Link></section>;
  }

  const deliveryValid = deliveryMethod === 'PICKUP' || Boolean(quote && quote.eligible);
  const deliveryFee = deliveryMethod === 'PICKUP' ? 0 : quote && quote.eligible ? Number(quote.deliveryFee) : 0;

  return (
    <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:py-20">
      <PageIntro eyebrow="Checkout" title="Ke mana kue ini akan berlabuh?" description="Pilih diantar kurir atau ambil di toko, lalu lengkapi data dan pembayaran." />
      {error && <p role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      <div className="grid gap-8 xl:grid-cols-[1.05fr_.95fr]">
        <div className="space-y-5">
          <section className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="font-display text-2xl font-semibold text-cocoa">Cara menerima pesanan</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${deliveryMethod === 'DELIVERY' ? 'border-rose bg-blush/40' : 'border-cocoa/10'}`}>
                <input type="radio" name="deliveryMethod" value="DELIVERY" checked={deliveryMethod === 'DELIVERY'} onChange={() => { setDeliveryMethod('DELIVERY'); setError(''); }} className="mt-1 accent-rose" />
                <span><strong className="block text-sm text-cocoa">Diantar Kurir (Delivery)</strong><span className="mt-1 block text-xs text-cocoa/60">Cek titik pengantaran dan ongkir di peta.</span></span>
              </label>
              <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${deliveryMethod === 'PICKUP' ? 'border-rose bg-blush/40' : 'border-cocoa/10'}`}>
                <input type="radio" name="deliveryMethod" value="PICKUP" checked={deliveryMethod === 'PICKUP'} onChange={() => { setDeliveryMethod('PICKUP'); setError(''); }} className="mt-1 accent-rose" />
                <span><strong className="block text-sm text-cocoa">Ambil di Toko (Pickup)</strong><span className="mt-1 block text-xs text-cocoa/60">Ongkir Rp 0. Pesanan disiapkan untuk diambil.</span></span>
              </label>
            </div>
          </section>

          {deliveryMethod === 'DELIVERY' ? (
            <section className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex items-center justify-between gap-4">
                <div><h2 className="font-display text-2xl font-semibold text-cocoa">Lokasi pengantaran</h2><p className="mt-1 text-sm text-cocoa/60">Pilih titik di Pulau Bangka untuk mengecek jarak dan ongkir.</p></div>
                <MapPinned className="shrink-0 text-rose" />
              </div>
              {stores.length > 1 && <select value={storeId} onChange={(event) => { setStoreId(event.target.value); setQuote(null); if (location) changeLocation(location, event.target.value); }} className="mt-5 w-full rounded-xl border border-cocoa/15 bg-cream px-4 py-3 text-cocoa"><option value="">Pilih toko</option>{stores.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select>}
              <MapView
                stores={stores}
                zones={zones.filter((zone) => !storeId || zone.storeId === Number(storeId))}
                selectedLocation={location}
                onLocationSelect={changeLocation}
                allowedBounds={bangkaMapBounds}
                className="mt-5 h-[340px]"
              />
              <button type="button" disabled={busy} onClick={useCurrentLocation} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border border-rose px-5 py-3 font-semibold text-rose hover:bg-blush disabled:opacity-40"><LocateFixed size={17} /> Gunakan lokasi GPS</button>
              {busy && <p className="mt-3 text-center text-sm text-cocoa/60">Memeriksa jarak dan zona lokasi...</p>}
              {quote && quote.eligible && <p className="mt-3 rounded-xl bg-green-50 p-3 text-sm text-green-800">Zona {quote.zone.name} · jarak toko {Number(quote.distanceKm).toLocaleString('id-ID')} km · ongkir {formatRupiah(quote.deliveryFee)}</p>}
              {quote && !quote.eligible && <div className="mt-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-900"><strong>Di luar jangkauan kurir lokal.</strong><p className="mt-1">{quote.message} Anda tetap dapat memilih Ambil di Toko (Pickup) dengan ongkir Rp 0.</p>{quote.distanceKm != null && <p className="mt-1">Jarak dari toko: {Number(quote.distanceKm).toLocaleString('id-ID')} km.</p>}</div>}
            </section>
          ) : (
            <div className="flex items-start gap-3 rounded-[1.5rem] border border-cocoa/10 bg-[#fff5ef] p-5">
              <Store className="mt-1 shrink-0 text-rose" />
              <div><h2 className="font-display text-xl font-semibold text-cocoa">Ambil di Seka Cake</h2><p className="mt-1 text-sm leading-6 text-cocoa/65">{store ? `${store.name} · ${store.address}` : 'Jl. Jenderal Sudirman, Toboali, Bangka Selatan'}</p><p className="mt-2 text-sm font-semibold text-green-800">Ongkir Rp 0 · siapkan pesanan untuk diambil di toko.</p></div>
            </div>
          )}

          <form id="checkout-form" onSubmit={submitOrder} className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="font-display text-2xl font-semibold text-cocoa">Data pemesan</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="field-label">Nama lengkap<input required maxLength="100" value={customer.name} onChange={(event) => setCustomer({ ...customer, name: event.target.value })} className="field-input" /></label>
              <label className="field-label">Nomor telepon<input required type="tel" maxLength="20" value={customer.phone} onChange={(event) => setCustomer({ ...customer, phone: event.target.value })} className="field-input" /></label>
              <label className="field-label sm:col-span-2">{deliveryMethod === 'DELIVERY' ? 'Alamat lengkap pengantaran' : 'Catatan (opsional)'}<input required={deliveryMethod === 'DELIVERY'} maxLength="2000" value={customer.address} onChange={(event) => setCustomer({ ...customer, address: event.target.value })} className="field-input" placeholder={deliveryMethod === 'PICKUP' ? 'Contoh: waktu perkiraan pengambilan' : 'Alamat dan patokan rumah'} /></label>
            </div>
            {deliveryMethod === 'DELIVERY' && <p className="mt-4 text-xs leading-5 text-cocoa/55">Pin peta tersimpan sebagai lokasi pengantaran. Pastikan pin dan alamat yang ditulis sesuai.</p>}
          </form>

          <section className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="font-display text-2xl font-semibold text-cocoa">Metode pembayaran</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${paymentMethod === 'TUNAI' ? 'border-rose bg-blush/40' : 'border-cocoa/10'}`}>
                <input type="radio" name="paymentMethod" value="TUNAI" checked={paymentMethod === 'TUNAI'} onChange={() => setPaymentMethod('TUNAI')} className="accent-rose" />
                <Banknote size={19} className="text-rose" /><span className="text-sm font-semibold text-cocoa">Tunai saat diantar / diambil</span>
              </label>
              <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${paymentMethod === 'TRANSFER_BANK' ? 'border-rose bg-blush/40' : 'border-cocoa/10'}`}>
                <input type="radio" name="paymentMethod" value="TRANSFER_BANK" checked={paymentMethod === 'TRANSFER_BANK'} onChange={() => setPaymentMethod('TRANSFER_BANK')} className="accent-rose" />
                <span className="text-sm font-semibold text-cocoa">Transfer bank</span>
              </label>
            </div>
            {paymentMethod === 'TRANSFER_BANK' && (
              <div className="mt-4 rounded-xl bg-[#fff5ef] p-4">
                <h3 className="text-sm font-bold text-cocoa">Rekening Seka Cake Toboali</h3>
                <div className="mt-3 space-y-3">
                  {bankAccounts.map((account) => <div key={account.bank} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white p-3">
                    <div><p className="text-xs font-semibold text-cocoa/60">{account.bank}</p><p className="font-bold tracking-wide text-cocoa">{account.number}</p><p className="text-xs text-cocoa/55">a.n. {account.owner}</p></div>
                    <button type="button" onClick={() => copyAccount(account.number)} className="inline-flex items-center gap-1 rounded-full border border-cocoa/15 px-3 py-2 text-xs font-semibold text-cocoa hover:border-rose"><Copy size={13} /> Salin</button>
                  </div>)}
                </div>
                {copyMessage && <p role="status" className="mt-2 text-xs text-green-800">{copyMessage}</p>}
                <label className="field-label mt-4">Bukti transfer (JPG/PNG/WEBP, maks. 5 MB)
                  <input required type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { setPaymentFile(event.target.files && event.target.files[0] || null); setError(''); }} className="field-input text-sm" />
                </label>
                {paymentPreview && <img src={paymentPreview} alt="Pratinjau bukti transfer" className="mt-3 max-h-48 rounded-lg border border-cocoa/10 object-contain" />}
              </div>
            )}
          </section>
        </div>

        <aside className="h-fit rounded-[1.5rem] bg-[#fff5ef] p-6 sm:p-8">
          <h2 className="font-display text-2xl font-semibold text-cocoa">Pesananmu</h2>
          <div className="mt-5 space-y-4">
            {items.map((item) => <div key={item.id} className="flex items-center justify-between gap-4 text-sm">
              <div className="flex min-w-0 items-center gap-3"><div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white"><ProductImage src={item.imageUrl} alt={item.name} productName={item.name} /></div><span className="min-w-0 text-cocoa/70">{item.name} <strong className="text-cocoa">× {item.quantity}</strong></span></div>
              <span className="shrink-0 font-medium text-cocoa">{formatRupiah(item.price * item.quantity)}</span>
            </div>)}
          </div>
          <div className="mt-5 space-y-3 border-t border-cocoa/10 pt-5 text-sm">
            <div className="flex justify-between text-cocoa/65"><span>Subtotal</span><span>{formatRupiah(subtotal)}</span></div>
            <div className="flex justify-between text-cocoa/65"><span>{deliveryMethod === 'PICKUP' ? 'Ambil di toko' : 'Ongkir'}</span><span>{deliveryMethod === 'PICKUP' ? 'Rp 0' : quote && quote.eligible ? formatRupiah(quote.deliveryFee) : 'Cek lokasi dulu'}</span></div>
            {deliveryMethod === 'DELIVERY' && quote && quote.eligible && <div className="flex justify-between text-cocoa/65"><span>Jarak dari toko</span><span>{Number(quote.distanceKm).toLocaleString('id-ID')} km</span></div>}
            <div className="flex justify-between border-t border-cocoa/10 pt-4 text-base font-semibold text-cocoa"><span>Total</span><span>{formatRupiah(subtotal + deliveryFee)}</span></div>
          </div>
          <button form="checkout-form" type="submit" disabled={busy || !deliveryValid || (paymentMethod === 'TRANSFER_BANK' && !paymentFile)} className="mt-6 w-full rounded-full bg-rose px-5 py-3.5 font-semibold text-white hover:bg-cocoa disabled:cursor-not-allowed disabled:opacity-40">{busy ? 'Memproses pesanan...' : `Buat pesanan sebagai ${user && user.fullName}`}</button>
          {deliveryMethod === 'DELIVERY' && !deliveryValid && <p className="mt-3 text-center text-xs text-cocoa/55">Pilih lokasi terjangkau atau ubah cara menerima menjadi Pickup.</p>}
        </aside>
      </div>
    </section>
  );
}
