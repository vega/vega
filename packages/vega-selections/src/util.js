import {accessor, guardedField} from 'vega-util';

// Mark accessors created here to reject caller-supplied f.getter values.
const SELECTION_GETTER = Symbol('vega_selection_getter');
export function getter(f) {
  if (!f.getter || !f.getter[SELECTION_GETTER]) {
    f.getter = guardedField(f.field);
    f.getter[SELECTION_GETTER] = true;
  }

  return f.getter;
}

export const Intersect = 'intersect';
export const Union = 'union';
export const VlMulti = 'vlMulti';
export const VlPoint = 'vlPoint';
export const Or = 'or';
export const And = 'and';

export const SelectionId = '_vgsid_';
// Reads the fixed internal _vgsid_ field directly.
export const $selectionId = accessor(d => d[SelectionId], [SelectionId], SelectionId);
