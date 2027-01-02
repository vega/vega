import {Canvas, Image} from 'canvas';

export function domCanvas(w: number, h: number): HTMLCanvasElement | null;
export function nodeCanvas(w: number, h: number, type?: 'pdf' | 'svg'): Canvas | null;

/**
 * Plain `{width, height}` reference to a canvas stored in a data tuple.
 * Pass to {@link resolveCanvas} to retrieve the canvas when rendering.
 */
export interface CanvasHandle {
  readonly width: number;
  readonly height: number;
}

export function canvas(w: number, h: number, type?: 'pdf' | 'svg'): HTMLCanvasElement | Canvas | null;
export function image(): HTMLImageElement | Image | null;

/**
 * Registers `canvas` and returns a frozen `{width, height}` handle for data
 * tuples. Transforms store this handle on rows instead of the canvas object.
 */
export function createCanvasHandle(canvas: HTMLCanvasElement | Canvas): CanvasHandle;

/**
 * Returns the canvas registered for `value`, or `undefined` if `value` is not
 * a handle from {@link createCanvasHandle}.
 */
export function resolveCanvas(value: unknown): HTMLCanvasElement | Canvas | undefined;
