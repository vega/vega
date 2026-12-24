import {color, hcl as d3_hcl, hsl as d3_hsl, lab as d3_lab, rgb as d3_rgb} from 'd3-color';
import {error, isString} from 'vega-util';

function isSafeColor(v) {
  if (!(v instanceof color) || v === color.prototype) return false;
  for (const k of Object.getOwnPropertyNames(v)) {
    const d = Object.getOwnPropertyDescriptor(v, k);
    if (!('value' in d) || typeof d.value !== 'number') return false;
  }
  return true;
}

function wrapColor(fn) {
  return function(...args) {
    if (args.length === 1) {
      const v = args[0];
      if (v != null && !isString(v) && !isSafeColor(v)) {
        error('Color argument must be a string or color object.');
      }
    } else {
      for (let i = 0, n = args.length; i < n; ++i) {
        const v = args[i];
        if (v != null && typeof v !== 'number' && !isString(v)) {
          error('Color channel argument must be a number or string.');
        }
      }
    }
    return fn(...args);
  };
}

export const rgb = wrapColor(d3_rgb);
export const hsl = wrapColor(d3_hsl);
export const lab = wrapColor(d3_lab);
export const hcl = wrapColor(d3_hcl);

// https://www.w3.org/TR/2008/REC-WCAG20-20081211/#relativeluminancedef
function channel_luminance_value(channelValue) {
  const val = channelValue / 255;
  if (val <= 0.03928) {
    return val / 12.92;
  }
  return Math.pow((val + 0.055) / 1.055, 2.4);
}

export function luminance(color) {
  const c = rgb(color),
        r = channel_luminance_value(c.r),
        g = channel_luminance_value(c.g),
        b = channel_luminance_value(c.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// https://www.w3.org/TR/2008/REC-WCAG20-20081211/#contrast-ratiodef
export function contrast(color1, color2) {
  const lum1 = luminance(color1),
        lum2 = luminance(color2),
        lumL = Math.max(lum1, lum2),
        lumD = Math.min(lum1, lum2);
  return (lumL + 0.05) / (lumD + 0.05);
}
