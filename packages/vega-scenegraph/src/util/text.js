import {context} from './canvas/context.js';
import {
  isArray, isBoolean, isDate, isNumber, isString, lruCache
} from 'vega-util';

// memoize text width measurement
const widthCache = lruCache();

export var textMetrics = {
  height: fontSize,
  measureWidth: measureWidth,
  estimateWidth: estimateWidth,
  width: estimateWidth,
  canvas: useCanvas
};

useCanvas(true);

function useCanvas(use) {
  textMetrics.width = (use && context) ? measureWidth : estimateWidth;
}

// make simple estimate if no canvas is available
function estimateWidth(item, text) {
  return _estimateWidth(textValue(item, text), fontSize(item));
}

function _estimateWidth(text, currentFontHeight) {
  return ~~(0.8 * text.length * currentFontHeight);
}

// measure text width if canvas is available
function measureWidth(item, text) {
  return fontSize(item) <= 0 || !(text = textValue(item, text)) ? 0
    : _measureWidth(text, font(item));
}

function _measureWidth(text, currentFont) {
  const key = `(${currentFont}) ${text}`;
  let width = widthCache.get(key);
  if (width === undefined) {
    context.font = currentFont;
    width = context.measureText(text).width;
    widthCache.set(key, width);
  }
  return width;
}

export function fontSize(item) {
  return item.fontSize != null ? (+item.fontSize || 0) : 11;
}

export function lineHeight(item) {
  return item.lineHeight != null ? item.lineHeight : (fontSize(item) + 2);
}

function lineArray(_) {
  return isArray(_) ? _.length > 1 ? _ : _[0] : _;
}

const regexpSource = Object.getOwnPropertyDescriptor(RegExp.prototype, 'source').get;

// verify RegExp internal slot and clone to ignore own properties
function toRegExp(v) {
  if (!v || typeof v !== 'object' || v === RegExp.prototype) return null;
  try {
    regexpSource.call(v);
    return new RegExp(v);
  } catch {
    return null;
  }
}

function wrapEnabled(item) {
  const wrap = item.lineWrap;
  return (wrap === true || isString(wrap)) && item.limit > 0;
}

export function textLines(item) {
  let text = item.text;
  const lb = item.lineBreak;
  if (text && isString(text) && lb) {
    const sep = isString(lb) ? lb : toRegExp(lb);
    if (sep) text = text.split(sep);
  }

  if (wrapEnabled(item)) {
    const lines = [],
          breakOn = item.lineWrap === true ? undefined : item.lineWrap;

    // Explicit line breaks and array-valued text define logical lines. Wrap
    // each separately, preserving empty lines and the original item text.
    for (const line of isArray(text) ? text : [text]) {
      const wrapped = textLineWrap(item, textString(line), {breakOn});
      if (!wrapped.length) lines.push('');
      else for (const part of wrapped) lines.push(part);
    }
    text = lines;
  }

  return lineArray(text);
}

export function multiLineOffset(item) {
  const tl = textLines(item);
  return (isArray(tl) ? (tl.length - 1) : 0) * lineHeight(item);
}

function dateString(value) {
  try {
    return Date.prototype.toString.call(value).trim();
  } catch {
    return '';
  }
}

function textString(line) {
  return isString(line) ? line.trim()
    : (isNumber(line) || isBoolean(line)) ? (line + '').trim()
    : isDate(line) ? dateString(line)
    : '';
}

export function textValue(item, line) {
  const text = textString(line);
  // Lines from textLineWrap have already been measured against the limit.
  // In particular, they may fit exactly and must not receive an ellipsis.
  return item.limit > 0 && text.length && !wrapEnabled(item)
    ? truncate(item, text) : text;
}

function widthGetter(item) {
  if (textMetrics.width === measureWidth) {
    // we are using canvas
    const currentFont = font(item);
    return text => _measureWidth(text, currentFont);
  } else if (textMetrics.width === estimateWidth) {
    // we are relying on estimates
    const currentFontHeight = fontSize(item);
    return text => _estimateWidth(text, currentFontHeight);
  } else {
    // User defined textMetrics.width function in use (e.g. vl-convert)
    return text => textMetrics.width(item, text);
  }
}

// Find a fitting prefix by growing the search range before bisecting it.
// Keep the search local: do not remeasure the entire suffix for each line.
function fittingPrefix(start, end, fits) {
  const measured = new Map(),
        check = i => {
          if (!measured.has(i)) measured.set(i, fits(i));
          return measured.get(i);
        },
        lookahead = 8;

  // Shaping can make a longer run narrower than its first grapheme.
  // Check a short remainder directly before assuming a split is needed.
  if (end - start <= lookahead && check(end)) return end;

  let lo = start, hi = end;
  for (let span = 1; lo < end; span *= 2) {
    const next = Math.min(start + span, end);
    if (!check(next)) {
      if (lo === start) {
        // Recover common ligatures spanning multiple graphemes even on a
        // long input whose first grapheme alone does not fit.
        for (let i = Math.min(end, start + lookahead); i > next; --i) {
          if (check(i)) {
            lo = i;
            break;
          }
        }
        if (lo > start) {
          span = lo - start;
          continue;
        }
      }
      hi = next - 1;
      break;
    }
    lo = next;
  }
  while (lo < hi) {
    const mid = lo + Math.ceil((hi - lo) / 2);
    if (check(mid)) lo = mid;
    else hi = mid - 1;
  }

  // Widths usually increase, but check a few nearby boundaries in case of
  // kerning or shaping. Only return a prefix measured to fit.
  for (let i = Math.min(end, lo + 2); i > lo; --i) {
    if (check(i)) return i;
  }
  return lo;
}

const graphemeSegmenter = typeof Intl !== 'undefined' &&
  typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter(undefined, {granularity: 'grapheme'})
  : null;

function textSegments(text) {
  // ASCII needs no segmentation for ordinary wrapping. Keep a code point
  // fallback for environments without Intl.Segmenter.
  return graphemeSegmenter && /[^\x20-\x7e]/.test(text)
    ? Array.from(graphemeSegmenter.segment(text), part => part.segment)
    : Array.from(text);
}

function breakMatcher(breakOn) {
  if (isString(breakOn)) return c => breakOn.includes(c);
  const pattern = toRegExp(breakOn) || /\s/;
  return c => {
    pattern.lastIndex = 0;
    return pattern.test(c);
  };
}

/**
 * Wrap a string into lines that fit a positive pixel limit (default item.limit
 * if positive, otherwise unlimited). Prefer breaking after whitespace, or
 * characters selected by breakOn (a string of characters or a regexp tested
 * against each grapheme, or code point where segmentation is unavailable).
 * Whitespace at line boundaries is omitted.
 * Long words may be split between graphemes (code points as a fallback).
 * If maxLines is reached or no prefix fits, truncate with the item's ellipsis if it
 * fits. Empty input or a nonpositive limit produces no lines.
 */
export function textLineWrap(item, text, {
  limit = item.limit > 0 ? +item.limit : Infinity,
  maxLines = Infinity,
  breakOn = /\s/
} = {}) {
  if (!isString(text) || !(limit > 0) || !(maxLines >= 1)) return [];
  maxLines = Math.floor(maxLines);

  const chars = textSegments(text.trim()),
        count = chars.length,
        lines = [],
        width = textMetrics.width === measureWidth && fontSize(item) <= 0
          ? () => 0 : widthGetter(item),
        canBreak = breakMatcher(breakOn),
        space = c => /^\s+$/.test(c),
        ellipsis = isString(item.ellipsis) && item.ellipsis || '\u2026';

  let start = 0;
  while (start < count) {
    const line = end => chars.slice(start, end).join('').trimEnd(),
          fit = (suffix = '') => fittingPrefix(start, count,
            end => width(line(end) + suffix) <= limit);
    let end = fit();

    if (end === count) {
      lines.push(line(end));
      break;
    }

    if (end === start || lines.length + 1 === maxLines) {
      // Measure the combined string, rather than assuming the ellipsis and
      // text widths add exactly (fonts can have kerning).
      const last = width(ellipsis) <= limit
        ? line(fit(ellipsis)) + ellipsis
        : line(end);
      if (last) lines.push(last);
      break;
    }

    // Prefer the latest break opportunity in the fitting prefix. If the next
    // character is whitespace, we are already at a word boundary.
    if (!space(chars[end])) {
      let split = end;
      while (split > start && !canBreak(chars[split - 1])) --split;
      if (split > start && split < end && width(line(split)) <= limit) {
        end = split;
      }
    }

    lines.push(line(end));
    start = end;
    while (start < count && space(chars[start])) ++start;
  }
  return lines;
}

function truncate(item, text) {
  var limit = +item.limit,
      width = widthGetter(item);

  if (width(text) < limit) return text;

  var ellipsis = isString(item.ellipsis) && item.ellipsis || '\u2026',
      rtl = item.dir === 'rtl',
      lo = 0,
      hi = text.length, mid;

  limit -= width(ellipsis);

  if (rtl) {
    while (lo < hi) {
      mid = (lo + hi >>> 1);
      if (width(text.slice(mid)) > limit) lo = mid + 1;
      else hi = mid;
    }
    return ellipsis + text.slice(lo);
  } else {
    while (lo < hi) {
      mid = 1 + (lo + hi >>> 1);
      if (width(text.slice(0, mid)) < limit) lo = mid;
      else hi = mid - 1;
    }
    return text.slice(0, lo) + ellipsis;
  }
}

export function fontFamily(item, quote) {
  var font = isString(item.font) ? item.font : null;
  return (quote && font
    ? font.replace(/"/g, '\'')
    : font) || 'sans-serif';
}

export function font(item, quote) {
  const style = isString(item.fontStyle) && item.fontStyle,
        variant = isString(item.fontVariant) && item.fontVariant,
        weight = (isString(item.fontWeight) || isNumber(item.fontWeight)) && item.fontWeight;
  return '' +
    (style ? style + ' ' : '') +
    (variant ? variant + ' ' : '') +
    (weight ? weight + ' ' : '') +
    fontSize(item) + 'px ' +
    fontFamily(item, quote);
}

export function offset(item) {
  // perform our own font baseline calculation
  // why? not all browsers support SVG 1.1 'alignment-baseline' :(
  // this also ensures consistent layout across renderers
  var baseline = item.baseline,
      h = fontSize(item);

  return Math.round(
    baseline === 'top'         ?  0.79 * h :
    baseline === 'middle'      ?  0.30 * h :
    baseline === 'bottom'      ? -0.21 * h :
    baseline === 'line-top'    ?  0.29 * h + 0.5 * lineHeight(item) :
    baseline === 'line-bottom' ?  0.29 * h - 0.5 * lineHeight(item) : 0
  );
}
