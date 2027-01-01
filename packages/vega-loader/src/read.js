import {inferTypes, typeParsers} from './type.js';
import {formats} from './formats/index.js';
import {timeFormatDefaultLocale} from 'vega-format';
import {error, hasOwnProperty, isArray, isPrototypeOrBuiltin, isString, setProperty, toDate} from 'vega-util';

export default function(data, schema, timeParser, utcParser, dateParser) {
  schema = schema || {};

  if (schema.type != null && !isString(schema.type)) {
    error('Invalid data format type.');
  }

  const reader = formats(schema.type || 'json');
  if (!reader) error('Unknown data format type: ' + schema.type);

  data = reader(data, schema);
  // Array.prototype is an array, too
  if (isPrototypeOrBuiltin(data)) error('Data must not be a function or prototype.');
  if (schema.parse) parse(data, schema.parse, timeParser, utcParser, dateParser);

  if (hasOwnProperty(data, 'columns')) delete data.columns;
  return data;
}

// The optional dateParser reads values of type 'date' (for example, in a time zone).
function parse(data, types, timeParser, utcParser, dateParser) {
  if (!data.length) return; // early exit for empty data or a single object
  if (!isArray(data)) error('Loaded data must be an array.');

  const locale = timeFormatDefaultLocale();
  timeParser = timeParser || locale.timeParse;
  utcParser = utcParser || locale.utcParse;

  for (let i = 0, n = data.length; i < n; ++i) {
    if (isPrototypeOrBuiltin(data[i])) error('Data rows must not be functions or prototypes.');
  }

  let fields = isArray(data.columns) ? data.columns : Object.keys(data[0]),
      datum, field, i, j, n, m;

  if (types === 'auto') types = inferTypes(data, fields);

  fields = Object.keys(types);
  const parsers = fields.map(field => {
    const type = types[field];
    let parts, pattern;

    if (!isString(type)) {
      error('Illegal format pattern: ' + field);
    }

    if (type.startsWith('date:') || type.startsWith('utc:')) {
      parts = type.split(/:(.+)?/, 2);  // split on first :
      pattern = parts[1];

      if ((pattern[0] === '\'' && pattern[pattern.length-1] === '\'') ||
          (pattern[0] === '"'  && pattern[pattern.length-1] === '"')) {
        pattern = pattern.slice(1, -1);
      }

      const parse = parts[0] === 'utc' ? utcParser : timeParser;
      return parse(pattern);
    }

    if (!hasOwnProperty(typeParsers, type)) {
      throw Error('Illegal format pattern: ' + field + ':' + type);
    }

    return type === 'date' && dateParser
      ? _ => toDate(_, dateParser)
      : typeParsers[type];
  });

  for (i=0, n=data.length, m=fields.length; i<n; ++i) {
    datum = data[i];
    for (j=0; j<m; ++j) {
      field = fields[j];
      setProperty(datum, field, parsers[j](datum[field]));
    }
  }
}
