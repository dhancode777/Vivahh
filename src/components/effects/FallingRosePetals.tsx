import React, { useMemo } from 'react';
import { usePageScrolled } from '../../hooks/usePageScrolled';
import { generateRosePetals, type RosePetalSpec } from '../../utils/petalConfig';

function RosePetalSvg({ petal }: { petal: RosePetalSpec }) {
  const gradId = `vivah-petal-grad-${petal.id}`;
  const shadeId = `vivah-petal-shade-${petal.id}`;

  // Authentic serrated rose leaf with petiole stem, central midrib, pinnate veins & sunlit lamina half
  if (petal.variant === 'rose-leaf') {
    const leafBody =
      'M15 2.5 C16.3 4.6 17.5 6.2 18.7 7.1 L17.9 7.8 C19.5 9.1 20.6 10.6 21.4 12.1 L20.4 12.7 C21.8 14.3 22.5 16.0 22.7 17.8 L21.5 18.2 C22.3 19.9 22.2 21.7 21.7 23.4 L20.5 23.5 C20.8 25.0 20.0 26.5 18.8 27.7 L17.8 27.5 C17.3 28.6 16.2 29.4 15.0 29.7 C13.8 29.4 12.7 28.6 12.2 27.5 L11.2 27.7 C10.0 26.5 9.2 25.0 9.5 23.5 L8.3 23.4 C7.8 21.7 7.7 19.9 8.5 18.2 L7.3 17.8 C7.5 16.0 8.2 14.3 9.6 12.7 L8.6 12.1 C9.4 10.6 10.5 9.1 12.1 7.8 L11.3 7.1 C12.5 6.2 13.7 4.6 15 2.5 Z';
    return (
      <svg
        width={petal.sizePx}
        height={Math.round(petal.sizePx * 1.45)}
        viewBox="0 0 30 42"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="15%" y1="0%" x2="88%" y2="100%">
            <stop offset="0%" stopColor={petal.baseColor} />
            <stop offset="48%" stopColor={petal.primaryColor} />
            <stop offset="100%" stopColor={petal.secondaryColor} />
          </linearGradient>
          <linearGradient id={shadeId} x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="rgba(255,255,235,0.22)" />
            <stop offset="49%" stopColor="rgba(255,255,235,0.05)" />
            <stop offset="51%" stopColor="rgba(16,28,12,0.18)" />
            <stop offset="100%" stopColor="rgba(16,28,12,0.28)" />
          </linearGradient>
        </defs>
        {/* Tapered petiole stem */}
        <path
          d="M15 29.3 C14.9 33.4 14.5 36.8 13.8 40.2"
          stroke={petal.secondaryColor}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Serrated rose leaf blade */}
        <path d={leafBody} fill={`url(#${gradId})`} />
        {/* Two-plane fold shading across midrib for 3D natural depth */}
        <path d={leafBody} fill={`url(#${shadeId})`} />
        {/* Delicate central midrib & feathered lateral veins */}
        <path
          d="M15 4.2 C15.1 12.5 15.0 21.5 15 29.5"
          stroke="rgba(222,238,195,0.48)"
          strokeWidth="1.05"
          strokeLinecap="round"
        />
        <path
          d="M15 10.5 C16.8 9.7 18.2 8.9 19.3 8.0 M15 15.2 C17.3 14.2 19.2 13.2 20.6 12.3 M15 20.2 C17.5 19.3 19.6 18.3 21.3 17.5 M15 24.8 C17.0 24.1 18.6 23.4 20.1 22.8 M15 10.8 C13.2 9.9 11.8 9.1 10.7 8.1 M15 15.6 C12.7 14.5 10.8 13.5 9.4 12.5 M15 20.5 C12.5 19.5 10.4 18.5 8.7 17.6 M15 25.0 C13.0 24.3 11.4 23.6 9.9 22.9"
          stroke="rgba(218,236,190,0.34)"
          strokeWidth="0.72"
          strokeLinecap="round"
        />
        {/* Waxy cuticle sheen on sunlit left plane */}
        <path
          d="M14.2 6.8 C11.8 10.5 10.2 15.2 10.6 20.6"
          stroke="rgba(255,255,245,0.22)"
          strokeWidth="1.15"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Naturally curved, angled serrated rose leaf seen in gentle side profile
  if (petal.variant === 'rose-leaf-curled') {
    const curvedLeaf =
      'M20.5 2.8 C21.2 5.2 21.8 7.0 22.5 8.4 L21.4 9.0 C22.3 10.8 22.7 12.8 22.8 14.8 L21.5 15.2 C22.1 17.1 21.8 19.1 21.2 21.0 L19.9 21.1 C20.0 23.0 19.0 24.7 17.6 26.2 L16.5 26.0 C15.8 27.3 14.6 28.4 13.3 29.0 C11.8 28.3 10.6 27.0 9.9 25.4 L8.9 25.4 C8.0 23.8 7.7 21.9 8.2 20.1 L7.2 19.6 C7.3 17.5 8.1 15.5 9.5 13.8 L8.7 13.0 C9.9 11.0 11.5 9.2 13.5 7.7 L12.9 6.9 C15.1 5.2 17.6 3.7 20.5 2.8 Z';
    return (
      <svg
        width={petal.sizePx}
        height={Math.round(petal.sizePx * 1.42)}
        viewBox="0 0 30 42"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="80%" y1="5%" x2="18%" y2="95%">
            <stop offset="0%" stopColor={petal.baseColor} />
            <stop offset="52%" stopColor={petal.primaryColor} />
            <stop offset="100%" stopColor={petal.secondaryColor} />
          </linearGradient>
          <linearGradient id={shadeId} x1="0%" y1="20%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="rgba(255,255,230,0.18)" />
            <stop offset="52%" stopColor="rgba(255,255,230,0.02)" />
            <stop offset="100%" stopColor="rgba(18,28,10,0.28)" />
          </linearGradient>
        </defs>
        <path
          d="M13.3 28.8 C12.4 33.0 11.3 36.6 9.8 39.8"
          stroke={petal.secondaryColor}
          strokeWidth="1.45"
          strokeLinecap="round"
        />
        <path d={curvedLeaf} fill={`url(#${gradId})`} />
        <path d={curvedLeaf} fill={`url(#${shadeId})`} />
        {/* Curved central midrib & asymmetric veins */}
        <path
          d="M19.8 4.4 C17.6 11.2 15.5 19.8 13.3 28.8"
          stroke="rgba(225,240,198,0.46)"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <path
          d="M18.2 10.0 C19.8 9.4 20.9 8.9 21.8 8.3 M16.8 15.2 C18.8 14.8 20.5 14.4 22.0 14.1 M15.3 20.5 C17.5 20.3 19.3 20.1 20.6 19.9 M18.0 10.3 C16.0 9.6 14.5 9.1 13.3 8.4 M16.5 15.5 C14.0 14.8 12.1 14.2 10.2 13.6 M15.0 20.8 C12.6 20.2 10.6 19.8 8.7 19.4"
          stroke="rgba(220,236,192,0.34)"
          strokeWidth="0.7"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Velvety curled rose petal
  if (petal.variant === 'petal-curled') {
    return (
      <svg
        width={petal.sizePx}
        height={Math.round(petal.sizePx * 1.18)}
        viewBox="0 0 26 30"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={gradId} cx="38%" cy="76%" r="82%">
            <stop offset="0%" stopColor={petal.baseColor} />
            <stop offset="45%" stopColor={petal.primaryColor} />
            <stop offset="100%" stopColor={petal.secondaryColor} />
          </radialGradient>
        </defs>
        <path
          d="M13.2 2.2 C19.4 2.5 23.6 7.4 22.4 14.2 C21.3 20.6 16.2 26.8 11.4 27.6 C7.4 28.2 3.2 24.4 3.6 17.6 C4.0 11.2 8.2 2.0 13.2 2.2 Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M11.6 26.4 C10.4 20.8 10.6 13.2 13.4 5.4 M12.2 25.4 C14.8 20.4 16.6 14.2 17.6 7.8"
          stroke="rgba(255,228,234,0.18)"
          strokeWidth="0.75"
          strokeLinecap="round"
        />
        <path
          d="M7.2 7.6 C5.6 12.6 5.4 18.6 7.8 23.4"
          stroke="rgba(255,236,240,0.22)"
          strokeWidth="1.05"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Soft broad outer rose petal
  if (petal.variant === 'petal-soft') {
    return (
      <svg
        width={petal.sizePx}
        height={Math.round(petal.sizePx * 1.12)}
        viewBox="0 0 28 30"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={gradId} cx="48%" cy="82%" r="84%">
            <stop offset="0%" stopColor={petal.baseColor} />
            <stop offset="48%" stopColor={petal.primaryColor} />
            <stop offset="100%" stopColor={petal.secondaryColor} />
          </radialGradient>
        </defs>
        <path
          d="M14 3.4 C19.8 1.6 25.4 6.2 24.8 13.4 C24.2 20.6 18.6 26.4 13.6 27.4 C8.2 26.4 2.8 20.8 2.6 13.6 C2.4 6.8 8.0 1.8 14 3.4 Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M13.6 26.2 C13.8 19.6 13.8 12.6 14.0 6.2 M13.2 25.6 C10.6 20.2 8.8 14.6 8.0 8.6 M14.2 25.6 C17.0 20.0 19.0 14.4 19.8 8.4"
          stroke="rgba(255,226,232,0.16)"
          strokeWidth="0.75"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Default cupped heart-notched rose petal
  return (
    <svg
      width={petal.sizePx}
      height={Math.round(petal.sizePx * 1.14)}
      viewBox="0 0 28 30"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="84%" r="84%">
          <stop offset="0%" stopColor={petal.baseColor} />
          <stop offset="46%" stopColor={petal.primaryColor} />
          <stop offset="100%" stopColor={petal.secondaryColor} />
        </radialGradient>
      </defs>
      <path
        d="M14 5.6 C16.4 2.4 22.0 2.2 24.4 7.2 C26.6 11.8 23.8 20.6 14 27.6 C4.2 20.6 1.4 11.8 3.6 7.2 C6.0 2.2 11.6 2.4 14 5.6 Z"
        fill={`url(#${gradId})`}
      />
      <path
        d="M14 26.4 C14 20.2 14 14.2 14 8.2 M13.6 25.8 C11.0 20.4 9.0 14.8 7.8 9.2 M14.4 25.8 C17.0 20.4 19.0 14.8 20.2 9.2"
        stroke="rgba(255,232,238,0.18)"
        strokeWidth="0.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function FallingRosePetals({ paused }: { paused?: boolean } = {}) {
  const petals = useMemo(() => generateRosePetals(24), []);
  const pageScrolled = usePageScrolled();
  const isPaused = paused ?? pageScrolled;

  return (
    <div
      data-testid="falling-rose-petals"
      data-falling={isPaused ? 'false' : 'true'}
      aria-hidden="true"
      className={`rose-petal-layer fixed inset-0 overflow-hidden pointer-events-none z-30 ${
        isPaused ? 'rose-petal-layer--paused' : ''
      }`}
    >
      {petals.map((petal) => (
        <div
          key={petal.id}
          className="rose-petal-fall"
          style={
            {
              left: `${petal.leftPercent}%`,
              '--petal-opacity': String(petal.opacity),
              animationDuration: `${petal.fallDurationSec}s`,
              animationDelay: `${petal.delaySec}s`,
              filter: petal.blurPx ? `blur(${petal.blurPx}px)` : undefined,
            } as React.CSSProperties
          }
        >
          <div
            className="rose-petal-sway"
            style={
              {
                '--petal-sway': `${petal.swayDistancePx}px`,
                animationDuration: `${petal.swayDurationSec}s`,
                animationDirection: petal.swayReverse ? 'alternate-reverse' : 'alternate',
              } as React.CSSProperties
            }
          >
            <div
              className="rose-petal-flutter"
              style={
                {
                  '--petal-rot': `${petal.initialRotateDeg}deg`,
                  '--petal-tx': String(petal.tiltX),
                  '--petal-ty': String(petal.tiltY),
                  animationDuration: `${petal.flutterDurationSec}s`,
                } as React.CSSProperties
              }
            >
              <RosePetalSvg petal={petal} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
