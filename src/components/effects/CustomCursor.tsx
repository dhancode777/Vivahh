import { useEffect, useRef, useState } from 'react';

export function CustomCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [cursorLabel, setCursorLabel] = useState<string>('');
  const [hoverType, setHoverType] = useState<'default' | 'interactive' | 'label'>('default');

  useEffect(() => {
    const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!isFinePointer || reducedMotion) return;

    setEnabled(true);
    document.body.classList.add('custom-cursor-active');

    let targetX = -100;
    let targetY = -100;
    let ringX = -100;
    let ringY = -100;
    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
      }

      const targetEl = e.target as HTMLElement | null;
      const labeled = targetEl?.closest('[data-cursor-label]') as HTMLElement | null;
      if (labeled) {
        setCursorLabel(labeled.getAttribute('data-cursor-label') || '');
        setHoverType('label');
      } else if (targetEl?.closest('a, button, [role="button"], select')) {
        setCursorLabel('');
        setHoverType('interactive');
      } else {
        setCursorLabel('');
        setHoverType('default');
      }
    };

    const onClick = () => {
      setCursorLabel('');
      setHoverType('default');
    };

    const onLeave = () => {
      setCursorLabel('');
      setHoverType('default');
    };

    const animateRing = () => {
      ringX += (targetX - ringX) * 0.16;
      ringY += (targetY - ringY) * 0.16;
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
      }
      rafId = requestAnimationFrame(animateRing);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('click', onClick, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    rafId = requestAnimationFrame(animateRing);

    return () => {
      document.body.classList.remove('custom-cursor-active');
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('click', onClick);
      document.removeEventListener('mouseleave', onLeave);
      cancelAnimationFrame(rafId);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[9999]">
      <div
        ref={dotRef}
        className="fixed top-0 left-0 -ml-1 -mt-1 w-2 h-2 rounded-full bg-[#641E32] transition-opacity duration-150"
        style={{ opacity: hoverType === 'label' ? 0 : 1 }}
      />
      <div
        ref={ringRef}
        className={`fixed top-0 left-0 flex items-center justify-center rounded-full border transition-all duration-200 ease-out ${
          hoverType === 'label'
            ? '-ml-12 -mt-12 w-24 h-24 bg-[#641E32]/92 border-[#C5A46D] text-[#FAF8F4]'
            : hoverType === 'interactive'
            ? '-ml-6 -mt-6 w-12 h-12 border-[#641E32] bg-[#C5A46D]/15'
            : '-ml-4 -mt-4 w-8 h-8 border-[#C5A46D]/75'
        }`}
      >
        {hoverType === 'label' && cursorLabel && (
          <span className="text-[11px] font-medium tracking-wide text-center px-2 leading-tight">
            {cursorLabel}
          </span>
        )}
      </div>
    </div>
  );
}
