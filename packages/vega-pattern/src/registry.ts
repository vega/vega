import {buildLinesPath} from './lines.js';
import type {PatternEntry} from './types.js';

const color = '#000';
const size = 10;

function stroked(shape: string, tileSize = size): PatternEntry {
  return {shape, tileSize, stroke: color, strokeWidth: 1};
}

function lines(angle: number | number[], spacing?: number, tileSize = size): PatternEntry {
  return stroked(buildLinesPath({angle, spacing}, tileSize), tileSize);
}

/** The built-in patterns by name. A name is looked up in lower case. */
export const registry = new Map<string, PatternEntry>([
  ['diagonal-stripe', lines(-45)],
  ['horizontal-stripe', lines(0, size, size * 2)],
  ['vertical-stripe', lines(90, size, size * 2)],
  ['caps', stroked(caps(size))],
  ['circles', {shape: circle(size), tileSize: size, fill: color}],
  ['crosses', stroked(crosses(size))],
  ['crosshatch', lines([-45, 45])],
  ['grid', lines([0, 90], size / 2)],
  ['squares', stroked(square(size))],
  ['nylon', stroked(nylon(size * 2), size * 2)],
  ['waves', stroked(waves(size))],
  ['woven', stroked(woven(size))],
  ['houndstooth', {...stroked(houndstooth(size)), fill: color}]
] satisfies [Lowercase<string>, PatternEntry][]);

function caps(s: number): string {
  return `M ${s / 4},${s * 3 / 4}l${s / 4},${-s / 2}l${s / 4},${s / 2}`;
}

function circle(s: number): string {
  const r = s / 6;
  const d = 2 * r;
  return `M ${s / 2 - r} ${s / 2} a ${r} ${r} 0 1 0 ${d} 0 a ${r} ${r} 0 1 0 -${d} 0`;
}

function crosses(s: number): string {
  return `M ${s / 4},${s / 4}l${s / 2},${s / 2}M${s / 4},${s * 3 / 4}l${s / 2},${-s / 2}`;
}

function houndstooth(s: number): string {
  const p = (...points: [number, number][]) =>
    points.map(([x, y], i) => `${i ? 'L' : 'M'} ${x * s} ${y * s}`).join(' ');

  return [
    p([0, 0], [0.4, 0.4]),
    p([0.25, 0], [0.5, 0.25], [0.5, 0.5], [0.9, 0.9], [0.5, 0.5], [1, 0.5], [1, 0]),
    p([0.5, 1], [0.5, 0.75], [0.75, 1])
  ].join(' ');
}

function nylon(s: number): string {
  return `M 0 ${s / 4} l ${s / 4} 0 l 0 ${-s / 4}`
    + ` M ${s * 3 / 4} ${s} l 0 ${-s / 4} l ${s / 4} 0`
    + ` M ${s / 4} ${s / 2} l 0 ${s / 4} l ${s / 4} 0`
    + ` M ${s / 2} ${s / 4} l ${s / 4} 0 l 0 ${s / 4}`;
}

function square(s: number): string {
  return `M ${s / 4} ${s / 4} l ${s / 2} 0 l 0 ${s / 2} l ${-s / 2} 0 Z`;
}

function waves(s: number): string {
  const crest = `c ${s / 8} ${-s / 4} , ${s * 3 / 8} ${-s / 4} , ${s / 2} 0`;
  const trough = `c ${s / 8} ${s / 4} , ${s * 3 / 8} ${s / 4} , ${s / 2} 0`;
  return `M 0 ${s / 2} ${crest} ${trough} M ${-s / 2} ${s / 2} ${trough} M ${s} ${s / 2} ${crest}`;
}

function woven(s: number): string {
  return `M ${s / 4},${s / 4}l${s / 2},${s / 2}`
    + `M${s * 3 / 4},${s / 4}l${s / 2},${-s / 2}`
    + ` M${s / 4},${s * 3 / 4}l${-s / 2},${s / 2}`
    + `M${s * 3 / 4},${s * 5 / 4}l${s / 2},${-s / 2}`
    + ` M${-s / 4},${s / 4}l${s / 2},${-s / 2}`;
}
