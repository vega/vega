import color from './color.js';
import pattern from './pattern.js';
import {isPattern} from '../pattern.js';

export default function(context, item, opacity) {
  opacity *= (item.fillOpacity==null ? 1 : item.fillOpacity);
  if (opacity > 0) {
    context.globalAlpha = opacity;
    context.fillStyle = isPattern(item.fill)
      ? pattern(context, item, item.fill) || 'transparent'
      : color(context, item, item.fill);
    return true;
  } else {
    return false;
  }
}
