import {hasCornerRadius, rectangle} from '../../path/shapes.js';
import {isClipFunction} from '../clip.js';

var clip_id = 1;
var clipIds = new WeakMap();

export function resetSVGClipId() {
  clip_id = 1;
  clipIds = new WeakMap();
}

export default function(renderer, item, size) {
  var clip = item.clip,
      defs = renderer._defs,
      id = clipIds.get(item);

  if (!id) {
    id = 'clip' + clip_id++;
    clipIds.set(item, id);
  }

  var c = defs.clipping[id] || (defs.clipping[id] = {id: id});

  if (isClipFunction(clip)) {
    c.path = clip(null);
  } else if (hasCornerRadius(size)) {
    c.path = rectangle(null, size, 0, 0);
  } else {
    c.width = size.width || 0;
    c.height = size.height || 0;
  }

  return 'url(#' + id + ')';
}
