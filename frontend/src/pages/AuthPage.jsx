import { useState } from 'react';
import { ArrowLeft, CakeSlice, LogIn, UserPlus } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, dashboardPath } from '../context/AuthContext';

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({
    fullName: '',
    username: '',
    email: '',
    phone: '',
    password: ''
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={dashboardPath(user.role)} replace />;

  function setField(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const signedInUser = isRegister
        ? await register(form)
        : await login(form.identifier, form.password);
      const requestedPath = location.state && location.state.from;
      const safeRequestedPath = typeof requestedPath === 'string' &&
        requestedPath.startsWith('/') &&
        !requestedPath.startsWith('//') &&
        !requestedPath.includes('\\')
        ? requestedPath
        : null;
      navigate(safeRequestedPath || dashboardPath(signedInUser.role), { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto grid min-h-[72vh] max-w-6xl items-center gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[.9fr_1.1fr] lg:py-16">
      <div className="hidden rounded-[2rem] bg-[#f3e5dc] p-10 lg:block">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-rose text-white"><CakeSlice size={26} /></span>
        <p className="mt-8 text-xs font-bold uppercase tracking-[.2em] text-rose">Seka Cake · Toboali</p>
        <h1 className="mt-3 font-display text-5xl font-semibold leading-tight text-cocoa">{isRegister ? 'Selamat datang di meja kami.' : 'Senang melihatmu kembali.'}</h1>
        <p className="mt-5 max-w-sm leading-7 text-cocoa/65">{isRegister ? 'Buat akun pelanggan untuk menyimpan profil dan memesan kue favoritmu.' : 'Masuk untuk melanjutkan ke ruang Seka Cake sesuai akunmu.'}</p>
        <div className="mt-12 flex items-center gap-3 text-sm text-cocoa/60"><span className="h-px w-10 bg-rose/50" /> Manisnya dekat di hati</div>
      </div>

      <div className="mx-auto w-full max-w-xl rounded-[1.8rem] border border-cocoa/10 bg-white p-6 shadow-soft sm:p-9">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-cocoa/60 hover:text-rose"><ArrowLeft size={16} /> Kembali ke beranda</Link>
        <p className="mt-7 text-xs font-bold uppercase tracking-[.2em] text-rose">{isRegister ? 'Buat akun pelanggan' : 'Akun Seka Cake'}</p>
        <h2 className="mt-2 font-display text-3xl font-semibold text-cocoa">{isRegister ? 'Daftar akun' : 'Masuk ke akun'}</h2>
        <p className="mt-2 text-sm leading-6 text-cocoa/60">{isRegister ? 'Pendaftaran publik membuat akun pelanggan. Akun admin dan penjual disediakan oleh pengelola.' : 'Gunakan username atau email dan password akunmu.'}</p>

        {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}

        <form onSubmit={submit} className="mt-6 space-y-4">
          {isRegister && <>
            <label className="field-label">Nama lengkap<input required autoComplete="name" maxLength="100" value={form.fullName} onChange={(event) => setField('fullName', event.target.value)} className="field-input" /></label>
            <label className="field-label">Username<input required autoComplete="username" minLength="3" maxLength="50" pattern="[A-Za-z0-9_.-]{3,50}" value={form.username} onChange={(event) => setField('username', event.target.value)} className="field-input" /></label>
            <label className="field-label">Email<input required type="email" autoComplete="email" maxLength="254" value={form.email} onChange={(event) => setField('email', event.target.value)} className="field-input" /></label>
            <label className="field-label">Nomor telepon <span className="font-normal text-cocoa/50">(opsional)</span><input type="tel" autoComplete="tel" maxLength="20" value={form.phone} onChange={(event) => setField('phone', event.target.value)} className="field-input" /></label>
          </>}
          {!isRegister && <label className="field-label">Username atau email<input required autoComplete="username" value={form.identifier || ''} onChange={(event) => setField('identifier', event.target.value)} className="field-input" /></label>}
          <label className="field-label">Password<input required type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} minLength={isRegister ? 8 : undefined} maxLength="200" value={form.password} onChange={(event) => setField('password', event.target.value)} className="field-input" />{isRegister && <span className="mt-1 block text-xs font-normal text-cocoa/50">Minimal 8 karakter.</span>}</label>
          <button disabled={busy} className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-rose px-5 py-3.5 font-semibold text-white transition hover:bg-cocoa disabled:opacity-50">
            {isRegister ? <UserPlus size={17} /> : <LogIn size={17} />}
            {busy ? 'Mohon tunggu...' : isRegister ? 'Daftar sebagai pelanggan' : 'Masuk'}
          </button>
        </form>

        <p className="mt-6 border-t border-cocoa/10 pt-5 text-center text-sm text-cocoa/60">
          {isRegister ? 'Sudah punya akun?' : 'Belum punya akun pelanggan?'}
          {' '}
          <Link to={isRegister ? '/login' : '/register'} className="font-semibold text-rose hover:text-cocoa">{isRegister ? 'Masuk' : 'Daftar'}</Link>
        </p>
      </div>
    </section>
  );
}
