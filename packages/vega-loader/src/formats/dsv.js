import {dsvFormat} from 'd3-dsv';
import {error, extend, isArray, isString, stringValue} from 'vega-util';

export function delimitedFormat(delimiter) {
  const parse = function(data, format) {
    const delim = {delimiter: delimiter};
    return dsv(data, format ? extend(format, delim) : delim);
  };

  parse.responseType = 'text';

  return parse;
}

export default function dsv(data, format) {
  if (format && format.delimiter != null && !isString(format.delimiter)) {
    error('Format delimiter must be a string.');
  }
  if (format && format.header != null) {
    if (!isArray(format.header) || !format.header.every(isString)) {
      error('Format header must be an array of strings.');
    }
    data = format.header
      .map(stringValue)
      .join(format.delimiter) + '\n' + data;
  }
  return dsvFormat(format.delimiter).parse(data + '');
}

dsv.responseType = 'text';
