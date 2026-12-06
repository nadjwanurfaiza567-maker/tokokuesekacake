import { useState } from 'react';
import { Printer } from 'lucide-react';

function escapeHtml(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function rupiah(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value || 0));
}

export default function PrintReceiptButton({ order }) {
  const [error, setError] = useState('');
  function printReceipt() {
    const receiptWindow = window.open('', '_blank', 'width=720,height=800');
    if (!receiptWindow) {
      setError('Izinkan pop-up untuk mencetak struk.');
      return;
    }

    const items = (order.items || []).map((item) => `
      <tr>
        <td>${escapeHtml(item.productName)}</td>
        <td class="number">${escapeHtml(item.quantity)}</td>
        <td class="number">${escapeHtml(rupiah(item.unitPrice))}</td>
        <td class="number">${escapeHtml(rupiah(Number(item.unitPrice) * Number(item.quantity)))}</td>
      </tr>`).join('');
    const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Struk #${escapeHtml(order.id)}</title>
      <style>
        body{font:14px Arial,sans-serif;color:#352a25;max-width:680px;margin:32px auto;padding:24px}
        h1{font-family:Georgia,serif;margin:0 0 6px}p{margin:6px 0;color:#64564f}.rule{border-top:1px dashed #bda99e;margin:20px 0}
        table{width:100%;border-collapse:collapse;margin:18px 0}th,td{text-align:left;padding:9px 5px;border-bottom:1px solid #eee}
        th{font-size:11px;text-transform:uppercase;color:#7e6a60}.number{text-align:right;white-space:nowrap}
        .total{display:flex;justify-content:space-between;font-size:17px;font-weight:bold;margin-top:12px}
        .status{display:inline-block;background:#f5e4de;padding:6px 10px;border-radius:20px;font-weight:bold}
        @media print{body{margin:0 auto;padding:12mm}}
      </style></head><body>
      <h1>Seka Cake</h1><p>Jl. Jenderal Sudirman, Toboali · Bukti pesanan</p><div class="rule"></div>
      <p><strong>Pesanan:</strong> #${escapeHtml(order.id)}</p>
      <p><strong>Tanggal:</strong> ${escapeHtml(new Date(order.orderDate || Date.now()).toLocaleString('id-ID'))}</p>
      <p><strong>Pelanggan:</strong> ${escapeHtml(order.customerName || '')}</p>
      <p><strong>Telepon:</strong> ${escapeHtml(order.phone || '-')}</p>
      <p><strong>Alamat:</strong> ${escapeHtml(order.address || '-')}</p>
      <p><strong>Status:</strong> <span class="status">${escapeHtml(order.status)}</span></p>
      <p><strong>Pengantaran:</strong> ${escapeHtml(order.deliveryMethod === 'PICKUP' ? 'Ambil di toko · ongkir Rp 0' : `Diantar kurir · ${Number(order.distanceKm || 0).toLocaleString('id-ID')} km · ongkir ${rupiah(order.deliveryFee)}`)}</p>
      <p><strong>Pembayaran:</strong> ${escapeHtml(order.paymentMethod === 'TRANSFER_BANK' ? 'Transfer bank' : 'Tunai')} · ${escapeHtml(order.paymentStatus || 'UNPAID')}</p>
      <table><thead><tr><th>Produk</th><th class="number">Qty</th><th class="number">Harga</th><th class="number">Jumlah</th></tr></thead><tbody>${items}</tbody></table>
      <div class="total"><span>Total pesanan</span><span>${escapeHtml(rupiah(order.totalAmount))}</span></div>
      <div class="rule"></div><p>Terima kasih telah memesan di Seka Cake.</p>
      <script>window.addEventListener('load',function(){window.print()})</script></body></html>`;
    receiptWindow.document.open();
    receiptWindow.document.write(html);
    receiptWindow.document.close();
    setError('');
  }

  return (
    <span>
      <button type="button" onClick={printReceipt} className="inline-flex items-center gap-2 rounded-full border border-cocoa/15 px-3 py-2 text-xs font-semibold text-cocoa hover:border-rose hover:text-rose"><Printer size={14} /> Cetak struk</button>
      {error && <span role="alert" className="ml-2 text-xs text-red-700">{error}</span>}
    </span>
  );
}
