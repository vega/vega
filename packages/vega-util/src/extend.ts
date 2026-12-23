import isLegalKey from './isLegalKey.js';

export type Writable = Record<string, unknown>;

export default function extend<T extends Writable>(_: T, ...args: Writable[]): T {
  for (const arg of args) {
    for (const k in arg) {
      if (isLegalKey(k)) {
        (_ as Writable)[k] = arg[k];
      }
    }
  }

  return _;
}
