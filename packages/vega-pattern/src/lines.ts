import type {LinesOptions} from './types.js';

const EPSILON = 1e-6;

type Range = [number, number] | null;

/**
 * Build an SVG path of parallel lines covering a square tile.
 *
 * @param opts.angle - Line angle in degrees (default 45). An array of angles
 *   unions several line sets, for example to draw a crosshatch.
 * @param opts.spacing - Distance between neighbouring lines. Defaults to the
 *   largest value that lines up across tile edges: `tileSize / √2` for the
 *   45° family and `tileSize / 2` otherwise. Any other value is seamless only
 *   if `tileSize·|sin θ|` and `tileSize·|cos θ|` are whole multiples of it.
 * @param opts.bleed - Distance lines extend past the tile edge, so that
 *   stroke caps fall outside the tile (default 1).
 * @param opts.phase - Offset of the line set along its normal (default 0).
 * @param tileSize - The tile spans `[0, tileSize]` on both axes.
 * @returns The path, in tile coordinates.
 */
export function buildLinesPath(opts: LinesOptions = {}, tileSize: number): string {
  const angle = opts.angle ?? 45;
  const bleed = opts.bleed ?? 1;
  const phase = opts.phase ?? 0;
  const lo = -bleed;
  const hi = tileSize + bleed;
  const segments: string[] = [];

  for (const degrees of Array.isArray(angle) ? angle : [angle]) {
    const spacing = opts.spacing ?? defaultSpacing(degrees, tileSize);
    if (!(spacing > 0)) continue;

    const theta = degrees * Math.PI / 180;
    const dx = Math.cos(theta);
    const dy = Math.sin(theta);
    const nx = -dy;
    const ny = dx;

    const corners = [lo, hi].flatMap(x => [lo, hi].map(y => nx * x + ny * y));
    const first = Math.ceil((Math.min(...corners) - phase) / spacing);
    const last = Math.floor((Math.max(...corners) - phase) / spacing);

    for (let k = first; k <= last; ++k) {
      const px = nx * (phase + k * spacing);
      const py = ny * (phase + k * spacing);
      const t = clip(px, dx, lo, hi, clip(py, dy, lo, hi, [-Infinity, Infinity]));

      if (t && t[1] - t[0] > EPSILON) {
        segments.push(
          `M${format(px + t[0] * dx)},${format(py + t[0] * dy)}`
          + ` L${format(px + t[1] * dx)},${format(py + t[1] * dy)}`
        );
      }
    }
  }

  return segments.join(' ');
}

function defaultSpacing(degrees: number, tileSize: number): number {
  const diagonal = ((degrees % 90) + 90) % 90 === 45;
  return diagonal ? tileSize / Math.SQRT2 : tileSize / 2;
}

/** Narrow `range` to the values of t for which `p + t·d` lies in `[lo, hi]`. */
function clip(p: number, d: number, lo: number, hi: number, range: Range): Range {
  if (!range) return null;
  if (Math.abs(d) < EPSILON) {
    return p >= lo - EPSILON && p <= hi + EPSILON ? range : null;
  }
  const a = (lo - p) / d;
  const b = (hi - p) / d;
  const t0 = Math.max(range[0], Math.min(a, b));
  const t1 = Math.min(range[1], Math.max(a, b));
  return t0 <= t1 ? [t0, t1] : null;
}

function format(x: number): string {
  return String(Math.abs(x) < EPSILON ? 0 : Number(x.toFixed(3)));
}
