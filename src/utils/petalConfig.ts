export type RoseLeafVariant =
  | 'petal-cupped'
  | 'petal-curled'
  | 'petal-soft'
  | 'rose-leaf'
  | 'rose-leaf-curled';

export interface RosePetalSpec {
  id: number;
  variant: RoseLeafVariant;
  leftPercent: number;
  sizePx: number;
  fallDurationSec: number;
  swayDurationSec: number;
  flutterDurationSec: number;
  delaySec: number;
  swayDistancePx: number;
  swayReverse: boolean;
  opacity: number;
  blurPx: number;
  baseColor: string;
  primaryColor: string;
  secondaryColor: string;
  initialRotateDeg: number;
  tiltX: number;
  tiltY: number;
}

const PETAL_PALETTES: Array<{ base: string; primary: string; secondary: string }> = [
  { base: '#E9A7A4', primary: '#9E223A', secondary: '#57101E' }, // Velvety royal crimson
  { base: '#F0B6B8', primary: '#C4364E', secondary: '#76182A' }, // Damask rose
  { base: '#F5C6C8', primary: '#D95B6E', secondary: '#962339' }, // Warm heritage rose
  { base: '#F8D6D8', primary: '#E58A96', secondary: '#AD3B50' }, // Soft blush petal
];

const LEAF_PALETTES: Array<{ base: string; primary: string; secondary: string }> = [
  { base: '#8BA66A', primary: '#4F6F3D', secondary: '#2B4221' }, // Classic garden rose leaf
  { base: '#96AA72', primary: '#5B7745', secondary: '#334C27' }, // Sunlit olive rose leaf
  { base: '#9C8A58', primary: '#5E6B3A', secondary: '#374421' }, // Young-shoot bronze-green leaf
];

const PETAL_VARIANTS: RoseLeafVariant[] = ['petal-cupped', 'petal-curled', 'petal-soft'];
const LEAF_VARIANTS: RoseLeafVariant[] = ['rose-leaf', 'rose-leaf-curled'];

// Deterministic pseudo-random helper so SSR/tests/first-paint never flicker
function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function generateRosePetals(count = 24): RosePetalSpec[] {
  const safeCount = Math.max(8, Math.min(40, Math.round(count)));
  const items: RosePetalSpec[] = [];

  for (let i = 0; i < safeCount; i++) {
    const r1 = seededUnit(i + 1);
    const r2 = seededUnit(i + 101);
    const r3 = seededUnit(i + 203);
    const r4 = seededUnit(i + 307);
    const r5 = seededUnit(i + 409);

    const isLeaf = i % 3 === 2;
    const variant: RoseLeafVariant = isLeaf
      ? LEAF_VARIANTS[Math.floor(i / 3) % LEAF_VARIANTS.length]
      : PETAL_VARIANTS[i % PETAL_VARIANTS.length];
    const palette = isLeaf
      ? LEAF_PALETTES[Math.floor(r2 * LEAF_PALETTES.length) % LEAF_PALETTES.length]
      : PETAL_PALETTES[Math.floor(r2 * PETAL_PALETTES.length) % PETAL_PALETTES.length];

    // Distribute horizontally across the sky with slight natural jitter
    const slotWidth = 94 / safeCount;
    const leftPercent = Number((3 + i * slotWidth + (r1 - 0.5) * 4).toFixed(2));

    const fallDurationSec = Number((10.5 + r3 * 6.5).toFixed(2));
    // Negative delay distributes petals seamlessly from top sky to mid-screen on first paint
    const delaySec = Number((-r4 * fallDurationSec).toFixed(2));

    items.push({
      id: i,
      variant,
      leftPercent: Math.max(1, Math.min(97, leftPercent)),
      sizePx: isLeaf ? Math.round(20 + r5 * 10) : Math.round(17 + r5 * 10),
      fallDurationSec,
      swayDurationSec: Number((3.6 + r1 * 2.4).toFixed(2)),
      flutterDurationSec: Number((2.8 + r2 * 2.3).toFixed(2)),
      delaySec,
      swayDistancePx: Math.round(28 + r3 * 44),
      swayReverse: i % 2 === 1,
      opacity: Number((isLeaf ? 0.68 + r4 * 0.2 : 0.68 + r4 * 0.22).toFixed(2)),
      blurPx: r5 < 0.16 ? 0.5 : 0,
      baseColor: palette.base,
      primaryColor: palette.primary,
      secondaryColor: palette.secondary,
      initialRotateDeg: Math.round(r1 * 360),
      tiltX: Number((0.4 + r2 * 0.6).toFixed(2)),
      tiltY: Number((0.4 + r3 * 0.6).toFixed(2)),
    });
  }

  return items;
}
