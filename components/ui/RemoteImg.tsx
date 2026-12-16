'use client';

import { useState } from 'react';

/** Remote photo that disappears quietly if it cannot load, leaving the gradient behind it. */
export default function RemoteImg({ src, className = '', alt = '' }: { src: string; className?: string; alt?: string }) {
  const [ok, setOk] = useState(true);
  if (!ok) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setOk(false)} className={className} />;
}
