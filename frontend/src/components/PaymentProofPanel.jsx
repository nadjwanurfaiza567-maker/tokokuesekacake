import { useEffect, useState } from 'react';
import { Check, ImagePlus, Upload, X } from 'lucide-react';
import { formatRupiah, loadPrivateImage, uploadFile } from '../api/client';

const paymentLabels = {
  TUNAI: 'Tunai saat diantar / diambil',
  TRANSFER_BANK: 'Transfer bank'
};

export default function PaymentProofPanel({
  order,
  token,
  allowUpload = false,
  onUploaded,
  canConfirm = false,
  onConfirm,
  busy = false
}) {
  const [proofSrc, setProofSrc] = useState('');
  const [proofError, setProofError] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [lightbox, setLightbox] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    setProofSrc('');
    setProofError('');
    if (order.paymentProof) {
      loadPrivateImage(order.paymentProof, token)
        .then((url) => {
          objectUrl = url;
          if (active) setProofSrc(url);
          else URL.revokeObjectURL(url);
        })
        .catch((loadError) => {
          if (active) setProofError(loadError.message);
        });
    }
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [order.paymentProof, token]);

  useEffect(() => {
    if (!file) {
      setPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function submitProof(event) {
    event.preventDefault();
    if (!file) {
      setError('Pilih gambar bukti transfer terlebih dahulu.');
      return;
    }
    setUploading(true);
    setError('');
    try {
      await uploadFile(`/orders/${order.id}/payment-proof`, file, { token });
      setFile(null);
      if (onUploaded) await onUploaded();
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setUploading(false);
    }
  }

  const paymentStatus = order.paymentStatus === 'PAID'
    ? 'Lunas'
    : order.paymentStatus === 'WAITING_VERIFICATION'
      ? 'Menunggu verifikasi'
      : 'Belum dibayar';

  return (
    <div className="mt-4 rounded-xl border border-cocoa/10 bg-white p-4">
      <div className="grid gap-2 text-sm sm:grid-cols-2">
        <p className="text-cocoa/60">Pembayaran <strong className="ml-1 text-cocoa">{paymentLabels[order.paymentMethod] || order.paymentMethod || '—'}</strong></p>
        <p className="text-cocoa/60">Status <strong className="ml-1 text-cocoa">{paymentStatus}</strong></p>
        <p className="text-cocoa/60">Pengambilan <strong className="ml-1 text-cocoa">{order.deliveryMethod === 'PICKUP' ? 'Ambil di toko' : 'Diantar kurir'}</strong></p>
        {order.deliveryMethod === 'DELIVERY' && <p className="text-cocoa/60">Jarak {Number(order.distanceKm || 0).toLocaleString('id-ID')} km · ongkir {formatRupiah(order.deliveryFee)}</p>}
      </div>

      {order.paymentProof && (
        <div className="mt-3">
          <p className="mb-2 text-xs font-semibold text-cocoa/65">Bukti transfer</p>
          {proofSrc ? (
            <button type="button" onClick={() => setLightbox(true)} className="block overflow-hidden rounded-lg border border-cocoa/10 focus:outline-none focus:ring-2 focus:ring-rose">
              <img src={proofSrc} alt={`Bukti transfer pesanan #${order.id}`} className="h-24 w-36 object-cover" />
            </button>
          ) : <p role="status" className="text-xs text-cocoa/55">{proofError || 'Memuat bukti transfer...'}</p>}
        </div>
      )}

      {allowUpload && order.paymentMethod === 'TRANSFER_BANK' && order.paymentStatus !== 'PAID' && order.status !== 'CANCELLED' && (
        <form onSubmit={submitProof} className="mt-4 border-t border-cocoa/10 pt-4">
          <label className="field-label flex items-center gap-2">
            <ImagePlus size={16} className="text-rose" />
            {order.paymentProof ? 'Ganti bukti pembayaran' : 'Unggah bukti pembayaran'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                setFile(event.target.files && event.target.files[0] || null);
                setError('');
              }}
              className="field-input text-sm"
            />
          </label>
          {preview && <img src={preview} alt="Pratinjau bukti transfer" className="mt-3 max-h-40 rounded-lg border border-cocoa/10 object-contain" />}
          <p className="mt-2 text-xs text-cocoa/55">JPG, PNG, atau WEBP · maksimal 5 MB.</p>
          {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
          <button type="submit" disabled={!file || uploading} className="mt-3 inline-flex items-center gap-2 rounded-full bg-cocoa px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
            <Upload size={14} /> {uploading ? 'Mengunggah...' : 'Kirim bukti transfer'}
          </button>
        </form>
      )}

      {canConfirm && order.paymentMethod === 'TRANSFER_BANK' && order.paymentProof && order.paymentStatus === 'WAITING_VERIFICATION' && (
        <button type="button" onClick={onConfirm} disabled={busy} className="mt-3 inline-flex items-center gap-2 rounded-full bg-green-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
          <Check size={14} /> Konfirmasi pembayaran
        </button>
      )}

      {lightbox && proofSrc && (
        <div role="dialog" aria-modal="true" aria-label="Bukti pembayaran" onClick={() => setLightbox(false)} className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/75 p-4">
          <button type="button" aria-label="Tutup gambar" onClick={() => setLightbox(false)} className="absolute right-5 top-5 rounded-full bg-white/15 p-2 text-white"><X size={20} /></button>
          <img onClick={(event) => event.stopPropagation()} src={proofSrc} alt={`Bukti transfer pesanan #${order.id}`} className="max-h-[90vh] max-w-full rounded-xl object-contain shadow-2xl" />
        </div>
      )}
    </div>
  );
}
