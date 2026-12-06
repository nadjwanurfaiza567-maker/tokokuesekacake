import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowRight, Clock3, MapPin, PackageCheck, Pin, ShoppingBag, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import MapView from '../components/MapView';
import PageIntro from '../components/PageIntro';

export default function HomePage() {
  const [stores, setStores] = useState([]);
  const [zones, setZones] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api('/stores'), api('/zones')])
      .then(([storeData, zoneData]) => { setStores(storeData); setZones(zoneData); })
      .catch((requestError) => setError(requestError.message));
  }, []);

  const store = stores[0];
  return (
    <>
      <section className="relative overflow-hidden bg-cream">
        <div className="absolute -right-20 -top-32 h-96 w-96 rounded-full bg-blush/70 blur-3xl" />
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1.02fr_.98fr] lg:py-24">
          <div className="relative z-10">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-rose/20 bg-white/70 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-rose">
              <Sparkles size={14} /> Dibuat dengan hati di Toboali
            </p>
            <h1 className="max-w-2xl font-display text-5xl font-semibold leading-[1.08] text-cocoa sm:text-6xl lg:text-7xl">
              Sepotong manis, <span className="italic text-rose">sehangat</span> rumah.
            </h1>
            <p className="mt-6 max-w-lg text-base leading-7 text-cocoa/70 sm:text-lg">
              Kue pilihan yang dibuat segar untuk menemani cerita, perayaan, dan hari-hari istimewa Anda.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/katalog" className="inline-flex items-center gap-3 rounded-full bg-rose px-6 py-3.5 font-semibold text-white shadow-lg shadow-rose/20 transition hover:bg-cocoa">
                Jelajahi katalog <ArrowRight size={17} />
              </Link>
              <a href="#lokasi" className="inline-flex items-center gap-2 rounded-full border border-cocoa/15 bg-white px-6 py-3.5 font-semibold text-cocoa transition hover:border-rose/50">
                Temukan kami <ArrowDownRight size={17} />
              </a>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-sm text-cocoa/65">
              <span className="inline-flex items-center gap-2"><MapPin size={16} className="text-rose" /> Toboali, Bangka Selatan</span>
              <span className="inline-flex items-center gap-2"><Clock3 size={16} className="text-rose" /> Dibuat segar setiap hari</span>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-xl">
            <div className="absolute -left-4 top-12 z-10 hidden rounded-2xl bg-white p-4 shadow-soft sm:block">
              <p className="font-display text-lg font-semibold text-cocoa">Manis, lembut, istimewa.</p>
              <p className="mt-1 text-xs text-cocoa/60">Setiap gigitan punya cerita.</p>
            </div>
            <div className="hero-art relative flex aspect-[1.03] items-center justify-center overflow-hidden rounded-[2.4rem] bg-[#f0d9ce]">
              <div className="hero-sun absolute right-[-8%] top-[-8%] h-64 w-64 rounded-full bg-[#f6e8d9]" />
              <div className="hero-cake relative mt-14 h-52 w-64 rounded-[3rem_3rem_2.1rem_2.1rem] bg-[#fff9f1] shadow-[inset_0_-18px_0_#edd5c4,0_26px_45px_rgba(87,59,50,.18)] sm:h-60 sm:w-72">
                <div className="absolute -top-8 left-1/2 h-16 w-40 -translate-x-1/2 rounded-[50%] bg-[#fffaf4] shadow-[inset_0_-9px_0_#f1dfd2]" />
                <div className="absolute -top-5 left-[28%] h-8 w-5 rounded-full bg-rose" />
                <div className="absolute -top-7 left-[48%] h-8 w-5 rounded-full bg-[#d79688]" />
                <div className="absolute -top-5 left-[68%] h-8 w-5 rounded-full bg-rose" />
                <div className="absolute left-8 top-20 h-7 w-7 rounded-full bg-[#e6a18f]" />
                <div className="absolute right-10 top-28 h-6 w-6 rounded-full bg-[#e6a18f]" />
                <div className="absolute bottom-16 left-[42%] h-6 w-6 rounded-full bg-[#f1c79a]" />
                <div className="absolute -bottom-5 left-1/2 h-10 w-48 -translate-x-1/2 rounded-b-[2rem] bg-[#d5ab8d]" />
              </div>
              <div className="absolute bottom-12 left-[12%] h-10 w-10 rounded-full bg-white/50" />
              <div className="absolute right-[12%] top-[35%] h-5 w-5 rounded-full bg-white/60" />
              <span className="absolute bottom-6 right-8 rounded-full bg-white/80 px-4 py-2 text-xs font-bold tracking-widest text-cocoa">SEKA CAKE</span>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
        <div className="grid gap-8 lg:grid-cols-[.72fr_1.28fr] lg:items-end">
          <PageIntro eyebrow="Kunjungi kami" title="Dekat, hangat, dan mudah ditemukan." description={store ? `${store.name} berada di ${store.address}` : 'Temukan Seka Cake di Toboali, Bangka Selatan.'} />
          <div className="mb-8 flex items-center gap-2 text-sm text-cocoa/60 lg:justify-end"><MapPin size={17} className="text-rose" /> Peta interaktif</div>
        </div>
        <div id="lokasi" className="grid overflow-hidden rounded-[1.8rem] border border-cocoa/10 bg-white shadow-soft lg:grid-cols-[.72fr_1.28fr]">
          <div className="flex flex-col justify-center p-7 sm:p-10">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-rose">Lokasi toko</p>
            <h2 className="mt-3 font-display text-3xl font-semibold text-cocoa">{store ? store.name : 'Seka Cake'}</h2>
            <p className="mt-4 leading-7 text-cocoa/65">{store ? store.address : 'Toboali, Kabupaten Bangka Selatan, Kepulauan Bangka Belitung'}</p>
            {store && <p className="mt-3 text-sm text-cocoa/60">{store.openingHours || 'Hubungi kami untuk jam buka'}{store.phone ? ` · ${store.phone}` : ''}</p>}
            <div className="mt-7 flex flex-wrap gap-3">
              {store && <a className="rounded-full border border-cocoa/15 px-5 py-2.5 text-sm font-semibold text-cocoa hover:border-rose/50" href={`https://www.google.com/maps/search/?api=1&query=${store.location.coordinates[1]},${store.location.coordinates[0]}`} target="_blank" rel="noreferrer">Buka petunjuk arah</a>}
              <Link to="/katalog" className="rounded-full bg-cocoa px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose">Lihat kue</Link>
            </div>
            {error && <p className="mt-4 text-sm text-rose">{error}</p>}
          </div>
          <MapView stores={stores} zones={zones} className="h-[340px] lg:h-[420px]" />
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[['Dibuat segar', 'Bahan pilihan, diracik penuh perhatian.'], ['Pesan dengan mudah', 'Pilih kue favorit, kami siapkan untuk Anda.'], ['Antar di Toboali', 'Cek zona dan ongkos kirim sebelum memesan.']].map(([title, copy]) => (
            <div key={title} className="rounded-2xl bg-[#fff5ef] p-5"><h3 className="font-display text-lg font-semibold text-cocoa">{title}</h3><p className="mt-2 text-sm leading-6 text-cocoa/65">{copy}</p></div>
          ))}
        </div>
      </section>

      <section className="bg-[#f8eee8] px-5 py-16 sm:px-8 lg:py-20">
        <div className="mx-auto max-w-7xl">
          <PageIntro eyebrow="Mudah & praktis" title="Alur Pemesanan Seka Cake" description="Empat langkah sederhana dari memilih kue sampai pesanan tiba di rumah." centered />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: ShoppingBag, title: 'Pilih kue', text: 'Jelajahi katalog dan masukkan kue favorit ke keranjang.' },
              { icon: Pin, title: 'Tentukan lokasi', text: 'Pilih titik peta atau gunakan GPS untuk mengecek zona dan ongkir.' },
              { icon: PackageCheck, title: 'Pesanan diproses', text: 'Tim Seka menyiapkan pesanan dan memperbarui statusnya.' },
              { icon: MapPin, title: 'Kue diantar', text: 'Pesanan sampai ke alamatmu. Pantau progress melalui Pesanan Saya.' }
            ].map(({ icon: Icon, title, text }, index) => (
              <article key={title} className="relative rounded-[1.4rem] border border-cocoa/5 bg-white p-6 shadow-sm">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-blush text-rose"><Icon size={21} /></span>
                <p className="mt-5 text-[11px] font-bold uppercase tracking-widest text-rose">Langkah 0{index + 1}</p>
                <h3 className="mt-2 font-display text-xl font-semibold text-cocoa">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-cocoa/60">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
