export default function PageIntro({ eyebrow, title, description, centered = false }) {
  return (
    <div className={`mb-8 ${centered ? 'mx-auto max-w-2xl text-center' : 'max-w-3xl'}`}>
      {eyebrow && <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-rose">{eyebrow}</p>}
      <h1 className="font-display text-4xl font-semibold leading-tight text-cocoa sm:text-5xl">{title}</h1>
      {description && <p className="mt-4 leading-7 text-cocoa/70">{description}</p>}
    </div>
  );
}
