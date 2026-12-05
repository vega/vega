import {isGradient} from '../../Gradient.js';
import gradient from './gradient.js';
import pattern from './pattern.js';
import {isPattern} from '../pattern.js';

export default function(context, item, value) {
  return isGradient(value) ? gradient(context, value, item.bounds)
    : isPattern(value) ? pattern(context, item, value) || 'transparent'
    : value;
}
