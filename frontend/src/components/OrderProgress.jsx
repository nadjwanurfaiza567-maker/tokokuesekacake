const steps = [
  { key: 'PENDING', label: 'Pesanan diterima' },
  { key: 'PROCESSING', label: 'Sedang diproses' },
  { key: 'COMPLETED', label: 'Selesai / diantar' }
];

export default function OrderProgress({ status }) {
  const cancelled = status === 'CANCELLED';
  const currentIndex = steps.findIndex((step) => step.key === status);
  return (
    <ol aria-label={`Progress pesanan: ${status}`} className="flex items-start">
      {steps.map((step, index) => {
        const complete = !cancelled && currentIndex >= index;
        const active = !cancelled && currentIndex === index;
        return (
          <li key={step.key} className={`relative flex flex-1 flex-col items-center text-center text-xs ${index < steps.length - 1 ? 'after:absolute after:left-1/2 after:top-3 after:h-0.5 after:w-full after:translate-x-1/2 after:bg-cocoa/10' : ''}`}>
            <span className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 text-[10px] font-bold ${complete ? 'border-rose bg-rose text-white' : 'border-cocoa/20 bg-white text-cocoa/45'}`}>{complete ? '✓' : index + 1}</span>
            <span className={`mt-2 max-w-24 leading-4 ${active ? 'font-bold text-rose' : complete ? 'font-medium text-cocoa' : 'text-cocoa/45'}`}>{step.label}</span>
          </li>
        );
      })}
      {cancelled && <li className="ml-2 self-center rounded-full bg-red-50 px-3 py-1.5 font-semibold text-red-700">Pesanan dibatalkan</li>}
    </ol>
  );
}
