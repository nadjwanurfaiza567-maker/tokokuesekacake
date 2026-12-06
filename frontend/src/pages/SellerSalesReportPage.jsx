import { useCallback, useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { api, formatRupiah } from '../api/client';

function monthLabel(year, month) {
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' })
    .format(new Date(Number(year), Number(month) - 1, 1));
}

function methodLabel(value) {
  if (value === 'DELIVERY') return 'Diantar kurir';
  if (value === 'PICKUP') return 'Ambil di toko';
  if (value === 'TRANSFER_BANK') return 'Transfer bank';
  if (value === 'TUNAI') return 'Tunai';
  return value || '-';
}

export default function SellerSalesReportPage({ token }) {
  const [summary, setSummary] = useState(null);
  const [orders, setOrders] = useState([]);
  const [month, setMonth] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query = month ? `?${new URLSearchParams({ month })}` : '';
      const [reportData, orderData] = await Promise.all([
        api('/seller/reports/monthly', { token }),
        api(`/seller/reports/orders${query}`, { token })
      ]);
      setSummary(reportData);
      setOrders(orderData);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [month, token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <section id="seller-sales-print" className="rounded-[1.5rem] border border-cocoa/10 bg-white p-5 shadow-sm sm:p-7">
      <header className="print-heading mb-6 border-b border-cocoa/15 pb-5 text-center">
        <p className="text-sm font-bold uppercase tracking-[.18em] text-rose">Laporan Penjualan</p>
        <h2 className="mt-2 font-display text-3xl font-semibold text-cocoa">Seka Cake Toboali</h2>
        <p className="mt-1 text-sm text-cocoa/65">Jl. Jenderal Sudirman No. 45, Toboali</p>
      </header>

      <div className="no-print mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 className="font-display text-2xl font-semibold text-cocoa">Penjualan & omzet</h3>
          <p className="mt-1 text-sm text-cocoa/60">Laporan hanya menghitung pesanan berstatus COMPLETED.</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="field-label">Filter bulan/tahun<input type="month" value={month} onChange={(event) => setMonth(event.target.value)} className="field-input" /></label>
          {month && <button type="button" onClick={() => setMonth('')} className="rounded-full border border-cocoa/15 px-4 py-3 text-sm font-semibold text-cocoa">Semua bulan</button>}
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-full bg-cocoa px-5 py-3 text-sm font-semibold text-white hover:bg-rose"><Printer size={16} /> Cetak laporan</button>
        </div>
      </div>

      {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {loading && <p role="status" className="py-8 text-center text-sm text-cocoa/60">Memuat laporan...</p>}

      {!loading && summary && <>
        <section aria-labelledby="monthly-summary-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 id="monthly-summary-heading" className="font-display text-xl font-semibold text-cocoa">Ringkasan omzet bulanan</h3>
            <p className="text-sm text-cocoa/55">{summary.months.length} bulan dengan transaksi selesai</p>
          </div>
          <div className="my-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ['Transaksi selesai', summary.totals.transactionCount],
              ['Penjualan kue', formatRupiah(summary.totals.cakeSales)],
              ['Total ongkir', formatRupiah(summary.totals.deliveryFee)],
              ['Total omzet', formatRupiah(summary.totals.totalRevenue)]
            ].map(([label, value]) => <article key={label} className="rounded-2xl bg-[#fff5ef] p-4">
              <p className="text-sm font-semibold text-cocoa/60">{label}</p>
              <p className="mt-2 font-display text-xl font-semibold text-rose">{value}</p>
            </article>)}
          </div>
          <div className="overflow-x-auto rounded-xl border border-cocoa/10">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-cream text-cocoa"><tr>
                <th className="px-4 py-3 font-semibold">Bulan & tahun</th>
                <th className="px-4 py-3 text-right font-semibold">Transaksi</th>
                <th className="px-4 py-3 text-right font-semibold">Penjualan kue</th>
                <th className="px-4 py-3 text-right font-semibold">Ongkir</th>
                <th className="px-4 py-3 text-right font-semibold">Omzet</th>
              </tr></thead>
              <tbody className="divide-y divide-cocoa/10">
                {summary.months.map((entry) => <tr key={entry.period}>
                  <td className="px-4 py-3 font-medium text-cocoa">{monthLabel(entry.year, entry.month)}</td>
                  <td className="px-4 py-3 text-right text-cocoa/70">{entry.transactionCount}</td>
                  <td className="px-4 py-3 text-right text-cocoa/70">{formatRupiah(entry.cakeSales)}</td>
                  <td className="px-4 py-3 text-right text-cocoa/70">{formatRupiah(entry.deliveryFee)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-cocoa">{formatRupiah(entry.totalRevenue)}</td>
                </tr>)}
                {!summary.months.length && <tr><td colSpan="5" className="px-4 py-6 text-center text-cocoa/55">Belum ada transaksi selesai.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-8" aria-labelledby="sales-detail-heading">
          <h3 id="sales-detail-heading" className="mb-4 font-display text-xl font-semibold text-cocoa">
            Detail laporan penjualan{month ? ` · ${monthLabel(month.slice(0, 4), month.slice(5, 7))}` : ' · semua bulan'}
          </h3>
          <div className="overflow-x-auto rounded-xl border border-cocoa/10">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-cream text-cocoa"><tr>
                <th className="px-4 py-3 font-semibold">ID pesanan</th>
                <th className="px-4 py-3 font-semibold">Tanggal</th>
                <th className="px-4 py-3 font-semibold">Pelanggan</th>
                <th className="px-4 py-3 font-semibold">Kue yang dibeli</th>
                <th className="px-4 py-3 font-semibold">Pengiriman</th>
                <th className="px-4 py-3 font-semibold">Pembayaran</th>
                <th className="px-4 py-3 text-right font-semibold">Total bayar</th>
              </tr></thead>
              <tbody className="divide-y divide-cocoa/10">
                {orders.map((order) => <tr key={order.id}>
                  <td className="px-4 py-3 font-semibold text-cocoa">#{order.id}</td>
                  <td className="px-4 py-3 text-cocoa/70">{new Date(order.orderDate).toLocaleDateString('id-ID')}</td>
                  <td className="px-4 py-3 text-cocoa/70">{order.customerName}</td>
                  <td className="px-4 py-3 text-cocoa/70">{order.items.map((item) => `${item.productName} × ${item.quantity}`).join(', ')}</td>
                  <td className="px-4 py-3 text-cocoa/70">{methodLabel(order.deliveryMethod)}</td>
                  <td className="px-4 py-3 text-cocoa/70">{methodLabel(order.paymentMethod)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-cocoa">{formatRupiah(order.totalAmount)}</td>
                </tr>)}
                {!orders.length && <tr><td colSpan="7" className="px-4 py-6 text-center text-cocoa/55">{month ? 'Tidak ada transaksi selesai pada bulan ini.' : 'Belum ada transaksi selesai.'}</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </>}
    </section>
  );
}
