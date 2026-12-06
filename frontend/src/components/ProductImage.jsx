import { useEffect, useState } from 'react';
import { assetUrl } from '../api/client';

const FALLBACK_PHOTOS = [
  'https://images.unsplash.com/photo-1606890737304-57a1ca8a5b62?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1509365465985-25d11c17e812?auto=format&fit=crop&w=800&q=80'
];

export default function ProductImage({ src, alt, className = '' }) {
  const image = assetUrl(src);
  const [sourceFailed, setSourceFailed] = useState(false);
  const [fallbackIndex, setFallbackIndex] = useState(0);

  useEffect(() => {
    setSourceFailed(false);
    setFallbackIndex(0);
  }, [image]);

  return (
    <img
      src={image && !sourceFailed ? image : FALLBACK_PHOTOS[fallbackIndex]}
      alt={alt}
      loading="lazy"
      onError={(event) => {
        if (image && !sourceFailed) setSourceFailed(true);
        else setFallbackIndex((current) => Math.min(current + 1, FALLBACK_PHOTOS.length - 1));
      }}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
