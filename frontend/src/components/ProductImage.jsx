import { useEffect, useState } from 'react';
import { assetUrl } from '../api/client';

const FALLBACK_IMAGE = '/product-placeholder.svg';
const PRODUCT_IMAGES = [
  [/black[\s-]*forest/i, '/products/black-forest.svg'],
  [/red[\s-]*velvet/i, '/products/red-velvet.svg'],
  [/brownies|almond/i, '/products/brownies-almond.svg'],
  [/bolu[\s-]*gulung|pandan/i, '/products/bolu-gulung-pandan.svg'],
  [/lapis[\s-]*legit/i, '/products/lapis-legit.svg'],
  [/nastar/i, '/products/nastar-wisman.svg']
];

export default function ProductImage({ src, alt, productName = '', className = '' }) {
  const image = assetUrl(src);
  const productFallback = PRODUCT_IMAGES.find(([pattern]) => pattern.test(productName))?.[1] || FALLBACK_IMAGE;
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [image, productFallback]);

  return (
    <img
      src={image && !failed ? image : productFallback}
      alt={alt}
      loading="lazy"
      onError={(event) => {
        if (image && !failed) setFailed(true);
        else if (event.currentTarget.src.endsWith(productFallback)) event.currentTarget.src = FALLBACK_IMAGE;
      }}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
