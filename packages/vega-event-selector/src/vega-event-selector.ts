const VIEW    = 'view',
      LBRACK  = '[',
      RBRACK  = ']',
      LBRACE  = '{',
      RBRACE  = '}',
      COLON   = ':',
      COMMA   = ',',
      NAME    = '@',
      GT      = '>',
      ILLEGAL = /[[\]{}]/,
      DEFAULT_MARKS = {
        '*': 1,
        arc: 1,
        area: 1,
        group: 1,
        image: 1,
        line: 1,
        path: 1,
        rect: 1,
        rule: 1,
        shape: 1,
        symbol: 1,
        text: 1,
        trail: 1
      };

/** The start and end streams, in that order. */
type Between = [SelectorStream, SelectorStream];
type StreamWithBetween = SelectorStream & {between: Between};

/** A parsed event with an optional `between` pair. */
interface EventStream {
  /** The source named in the selector, or the default source if omitted. */
  source: string;
  /** The parsed event name with the trailing `!` modifier removed, if present. */
  type: string;
  /** The mark name from an `@name:` prefix. */
  markname?: string;
  /** The mark type from a prefix recognized by the mark map. */
  marktype?: string;
  /** Set to `true` by a trailing `!` on the event name. */
  consume?: true;
  /** Filter expressions in selector order. */
  filter?: string[];
  /** Throttle interval in milliseconds. */
  throttle?: number;
  /** Debounce interval in milliseconds. */
  debounce?: number;
  /** The start and end streams that bound when this event is captured. */
  between?: Between;
}

/** A wrapper added when a `between` selector encloses a stream that already has a `between` pair. */
interface BetweenStream {
  between: Between;
  stream: StreamWithBetween;
}

/** A stream produced by `parseSelector`. Use `'stream' in result` to identify a nested wrapper. */
export type SelectorStream = EventStream | BetweenStream;

let DEFAULT_SOURCE: string,
    MARKS: object;

/**
 * Parse a Vega event selector string into event streams.
 *
 * @param selector - A selector or a comma-separated list of selectors.
 * @param source - The default event source, which falls back to `view`.
 * @param marks - An optional replacement for the built-in mark map. Keys with truthy values are recognized as mark types.
 * @returns The parsed streams in selector order.
 */
function eventSelector(
  selector: string,
  source?: string | null,
  marks?: object | null
): SelectorStream[] {
  DEFAULT_SOURCE = source || VIEW;
  MARKS = marks || DEFAULT_MARKS;
  return parseMerge(selector.trim()).map(parseSelector);
}

export { eventSelector as parseSelector };

function isMarkType(type: string) {
  return (MARKS as Record<string, unknown>)[type];
}

function find(s: string, i: number, endChar: string, pushChar?: string, popChar?: string) {
  const n = s.length;
  let count = 0, c;

  for (; i < n; ++i) {
    c = s[i];
    if (!count && c === endChar) return i;
    else if (popChar && popChar.includes(c)) --count;
    else if (pushChar && pushChar.includes(c)) ++count;
  }
  return i;
}

function parseMerge(s: string) {
  const output = [],
        n = s.length;
  let start = 0, i = 0;

  while (i < n) {
    i = find(s, i, COMMA, LBRACK + LBRACE, RBRACK + RBRACE);
    output.push(s.substring(start, i).trim());
    start = ++i;
  }

  if (output.length === 0) {
    throw 'Empty event selector: ' + s;
  }
  return output;
}

function parseSelector(s: string): SelectorStream {
  return s[0] === '['
    ? parseBetween(s)
    : parseStream(s);
}

function parseBetween(s: string): SelectorStream {
  const n = s.length;
  const i = find(s, 1, RBRACK, LBRACK, RBRACK);

  if (i === n) {
    throw 'Empty between selector: ' + s;
  }

  const b = parseMerge(s.substring(1, i));
  if (b.length !== 2) {
    throw 'Between selector must have two elements: ' + s;
  }

  s = s.slice(i + 1).trim();
  if (s[0] !== GT) {
    throw 'Expected \'>\' after between selector: ' + s;
  }

  const between = b.map(parseSelector) as Between;
  const stream = parseSelector(s.slice(1).trim());
  if (stream.between) {
    return {
      between,
      stream: stream as StreamWithBetween
    };
  }

  stream.between = between;
  return stream;
}

function parseStream(s: string): EventStream {
  const stream: {source: string} & Partial<EventStream> = {source: DEFAULT_SOURCE},
        source: string[] = [];

  let throttle = [0, 0],
      markname = 0,
      start = 0,
      n = s.length,
      i = 0, j,
      filter: string[] | undefined;

  // extract throttle from end
  if (s[n-1] === RBRACE) {
    i = s.lastIndexOf(LBRACE);
    if (i >= 0) {
      try {
        throttle = parseThrottle(s.substring(i+1, n-1));
      } catch (e) {
        throw 'Invalid throttle specification: ' + s;
      }
      s = s.slice(0, i).trim();
      n = s.length;
    } else throw 'Unmatched right brace: ' + s;
    i = 0;
  }

  if (!n) throw s;

  // set name flag based on first char
  if (s[0] === NAME) markname = ++i;

  // extract first part of multi-part stream selector
  j = find(s, i, COLON);
  if (j < n) {
    source.push(s.substring(start, j).trim());
    start = i = ++j;
  }

  // extract remaining part of stream selector
  i = find(s, i, LBRACK);
  if (i === n) {
    source.push(s.substring(start, n).trim());
  } else {
    source.push(s.substring(start, i).trim());
    filter = [];
    start = ++i;
    if (start === n) throw 'Unmatched left bracket: ' + s;

    // extract filters
    while (i < n) {
      i = find(s, i, RBRACK);
      if (i === n) throw 'Unmatched left bracket: ' + s;
      filter.push(s.substring(start, i).trim());
      if (i < n-1 && s[++i] !== LBRACK) throw 'Expected left bracket: ' + s;
      start = ++i;
    }
  }

  // marshall event stream specification
  if (!(n = source.length) || ILLEGAL.test(source[n-1])) {
    throw 'Invalid event selector: ' + s;
  }

  if (n > 1) {
    stream.type = source[1];
    if (markname) {
      stream.markname = source[0].slice(1);
    } else if (isMarkType(source[0])) {
      stream.marktype = source[0];
    } else {
      stream.source = source[0];
    }
  } else {
    stream.type = source[0];
  }
  if (stream.type.slice(-1) === '!') {
    stream.consume = true;
    stream.type = stream.type.slice(0, -1);
  }
  if (filter != null) stream.filter = filter;
  if (throttle[0]) stream.throttle = throttle[0];
  if (throttle[1]) stream.debounce = throttle[1];

  return stream as EventStream;
}

function parseThrottle(s: string) {
  const a = s.split(COMMA);
  if (!s.length || a.length > 2) throw s;
  return a.map(_ => {
    const x = +_;
    if (x !== x) throw s;
    return x;
  });
}
