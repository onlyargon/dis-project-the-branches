'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export function Refresh({ every = 2500 }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, every);
    return () => clearInterval(timer);
  }, [router, every]);
  return null;
}
