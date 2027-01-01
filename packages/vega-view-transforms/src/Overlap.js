import {Bottom, Top} from './constants.js';
import {Transform} from 'vega-dataflow';
import {Bounds, multiLineOffset, textMetrics} from 'vega-scenegraph';
import {inherits, peek} from 'vega-util';

/**
 * Analyze items for overlap, changing opacity to hide items with
 * overlapping bounding boxes. This transform will preserve at least
 * two items (e.g., first and last) even if overlap persists.
 * @param {object} params - The parameters for this operator.
 * @param {function(*,*): number} [params.sort] - A comparator
 *   function for sorting items.
 * @param {object} [params.method] - The overlap removal method to apply.
 *   One of 'parity' (default, hide every other item until there is no
 *   more overlap) or 'greedy' (sequentially scan and hide and items that
 *   overlap with the last visible item).
 * @param {object} [params.boundScale] - A scale whose range should be used
 *   to bound the items. Items exceeding the bounds of the scale range
 *   will be treated as overlapping. If null or undefined, no bounds check
 *   will be applied.
 * @param {object} [params.boundOrient] - The orientation of the scale
 *   (top, bottom, left, or right) used to bound items. This parameter is
 *   ignored if boundScale is null or undefined.
 * @param {object} [params.boundTolerance] - The tolerance in pixels for
 *   bound inclusion testing (default 1). This specifies by how many pixels
 *   an item's bounds may exceed the scale range bounds and not be culled.
 * @constructor
 */
export default function Overlap(params) {
  Transform.call(this, null, params);
}

const methods = {
  parity: items =>
    items.filter((item, i) => i % 2 ? (item.opacity = 0) : 1),
  greedy: (items, sep) => {
    let a;
    return items.filter((b, i) =>
      (!i || !intersect(a, b, sep))
        ? (a = b, 1)
        : (b.opacity = 0)
    );
  }
};

const intersect = (a, b, sep) => {
  const u = a.bounds, v = b.bounds;
  return sep > Math.max(v.x1 - u.x2, u.x1 - v.x2, v.y1 - u.y2, u.y1 - v.y2)
    && (!a.angle || a.angle !== b.angle || intersectRotated(a, b, sep));
};

const textHeight = item => textMetrics.height(item) + multiLineOffset(item);

// Parallel labels can be disjoint even when their axis-aligned bounds overlap.
function intersectRotated(a, b, sep) {
  if (!(a.angle % 90) || a.stroke || b.stroke
      || a.mark?.marktype !== 'text' || b.mark?.marktype !== 'text') {
    return true;
  }

  const u = a.bounds, v = b.bounds;
  // The enclosing bounds have the same centers as the rotated rectangles.
  // Project their displacement onto the text axes and compare unrotated sizes.
  const angle = a.angle * Math.PI / 180,
        cos = Math.cos(angle),
        sin = Math.sin(angle),
        dx = (v.x1 + v.x2 - u.x1 - u.x2) / 2,
        dy = (v.y1 + v.y2 - u.y1 - u.y2) / 2,
        h = (textHeight(a) + textHeight(b)) / 2;

  // Roundoff in the projections should not cull labels exactly at the limit.
  const gap = sep - 1e-9;
  if (Math.abs(dy * cos - dx * sin) - h >= gap) return false;

  // Rotation multiplies the sum of width and height by |cos| + |sin|.
  // Recover the average text width without measuring the labels again.
  const w = (u.width() + u.height() + v.width() + v.height())
          / (2 * (Math.abs(cos) + Math.abs(sin))) - h;
  return Math.abs(dx * cos + dy * sin) - w < gap;
}

const hasOverlap = (items, pad) => {
  for (let i=1; i<items.length; ++i) {
    if (intersect(items[i-1], items[i], pad)) return true;
  }
};

const hasBounds = item => {
  const b = item.bounds;
  return b.width() > 1 && b.height() > 1;
};

const boundTest = (scale, orient, tolerance) => {
  var range = scale.range(),
      b = new Bounds();

  if (orient === Top || orient === Bottom) {
    b.set(range[0], -Infinity, range[1], +Infinity);
  } else {
    b.set(-Infinity, range[0], +Infinity, range[1]);
  }
  b.expand(tolerance || 1);

  return item => b.encloses(item.bounds);
};

// reset all items to be fully opaque
const reset = source => {
  source.forEach(item => item.opacity = 1);
  return source;
};

// add all tuples to mod, fork pulse if parameters were modified
// fork prevents cross-stream tuple pollution (e.g., pulse from scale)
const reflow = (pulse, _) =>
  pulse.reflow(_.modified()).modifies('opacity');

inherits(Overlap, Transform, {
  transform(_, pulse) {
    const reduce = methods[_.method] || methods.parity,
          sep = _.separation || 0;

    let source = pulse.materialize(pulse.SOURCE).source,
        items, test;

    if (!source || !source.length) return;

    if (!_.method) {
      // early exit if method is falsy
      if (_.modified('method')) {
        reset(source);
        pulse = reflow(pulse, _);
      }
      return pulse;
    }

    // skip labels with no content
    source = source.filter(hasBounds);

    // early exit, nothing to do
    if (!source.length) return;

    if (_.sort) {
      source = source.slice().sort(_.sort);
    }

    items = reset(source);
    pulse = reflow(pulse, _);

    if (items.length >= 3 && hasOverlap(items, sep)) {
      do {
        items = reduce(items, sep);
      } while (items.length >= 3 && hasOverlap(items, sep));

      if (items.length < 3 && !peek(source).opacity) {
        if (items.length > 1) peek(items).opacity = 0;
        peek(source).opacity = 1;
      }
    }

    if (_.boundScale && _.boundTolerance >= 0) {
      test = boundTest(_.boundScale, _.boundOrient, +_.boundTolerance);
      source.forEach(item => {
        if (!test(item)) item.opacity = 0;
      });
    }

    // re-calculate mark bounds
    const bounds = items[0].mark.bounds.clear();
    source.forEach(item => {
      if (item.opacity) bounds.union(item.bounds);
    });

    return pulse;
  }
});
