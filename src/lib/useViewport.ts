import { useEffect, useState } from 'react';

/** Phones and narrow windows get a simplified desktop: icons in a row, full-screen windows, a slim Dock. */
export const MOBILE_MAX = 640;

export function useViewport() {
  const read = () => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  });
  const [size, setSize] = useState(read);
  useEffect(() => {
    const on = () => setSize(read());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return { ...size, isMobile: size.w < MOBILE_MAX };
}

/** Touch-first device (no hover, no mouse cursor). */
export const isCoarsePointer = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
