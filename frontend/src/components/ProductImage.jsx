import { useEffect, useState } from 'react';
import { assetUrl } from '../api/client';

const FALLBACK_IMAGE = '/product-placeholder.svg';

export default function ProductImage({ src, alt, className = '' }) {
  const image = assetUrl(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [image]);

  return (
    <img
      src={!image || failed ? FALLBACK_IMAGE : image}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
