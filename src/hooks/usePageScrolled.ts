import { useEffect, useState } from 'react';
import { isPageScrolled } from '../utils/scrollHelpers';

function readScrollY(): number {
  if (typeof window === 'undefined') return 0;
  return window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
}

export function usePageScrolled(): boolean {
  const [scrolled, setScrolled] = useState<boolean>(() => isPageScrolled(readScrollY()));

  useEffect(() => {
    const sync = () => {
      const next = isPageScrolled(readScrollY());
      setScrolled((prev) => (prev === next ? prev : next));
    };

    sync();
    window.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync, { passive: true });
    return () => {
      window.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
    };
  }, []);

  return scrolled;
}
