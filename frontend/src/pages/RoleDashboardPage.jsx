import { ArrowRight, CakeSlice, LogOut, Store, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PageIntro from '../components/PageIntro';

const roleCopy = {
  penjual: {
    eyebrow: 'Ruang penjual',
    title: 'Selamat datang di ruang tokomu.',
    description: 'Akun penjual berhasil masuk. Profil ini terhubung ke toko yang ditetapkan pada akun.'
  },
  pelanggan: {
    eyebrow: 'Akun pelanggan',
    title: 'Selamat datang di Seka Cake.',
    description: 'Jelajahi katalog, pilih kue, lalu cek zona pengantaran untuk membuat pesanan.'
  }
};

export default function RoleDashboardPage({ role }) {
  const { user, logout } = useAuth();
  const copy = roleCopy[role];
  return (
    <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <PageIntro eyebrow={copy.eyebrow} title={copy.title} description={copy.description} />
        <button onClick={logout} className="inline-flex items-center gap-2 rounded-full border border-cocoa/15 px-4 py-2.5 text-sm font-semibold text-cocoa hover:border-rose hover:text-rose"><LogOut size={15} /> Keluar</button>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <article className="rounded-[1.5rem] bg-[#fff5ef] p-6 sm:p-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-rose"><UserRound size={22} /></span>
          <h2 className="mt-5 font-display text-2xl font-semibold text-cocoa">{user.fullName}</h2>
          <p className="mt-2 text-sm text-cocoa/60">@{user.username} · {user.email}</p>
          <p className="mt-4 inline-flex rounded-full bg-white px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-rose">{user.role}</p>
          {user.phone && <p className="mt-3 text-sm text-cocoa/60">Telepon: {user.phone}</p>}
          {user.storeId && <p className="mt-2 text-sm text-cocoa/60">ID toko: {user.storeId}</p>}
        </article>

        <article className="flex flex-col justify-between rounded-[1.5rem] bg-cocoa p-6 text-white sm:p-8">
          <div>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-[#f3c6b6]">
              {role === 'penjual' ? <Store size={22} /> : <CakeSlice size={22} />}
            </span>
            <h2 className="mt-5 font-display text-2xl font-semibold">{role === 'penjual' ? 'Kelola tokomu' : 'Cari yang manis-manis'}</h2>
            <p className="mt-2 max-w-sm text-sm leading-6 text-white/65">{role === 'penjual' ? 'Buka katalog untuk melihat produk yang tersedia. Untuk akses ke toko, akun penjual perlu ditautkan ke store_id.' : 'Kue pilihan dibuat segar untuk menemani hari istimewamu.'}</p>
          </div>
          <Link to={role === 'penjual' ? '/katalog' : '/katalog'} className="mt-8 inline-flex w-fit items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-cocoa hover:bg-[#f3c6b6]">
            {role === 'penjual' ? 'Lihat katalog toko' : 'Jelajahi katalog'} <ArrowRight size={16} />
          </Link>
        </article>
      </div>
    </section>
  );
}
