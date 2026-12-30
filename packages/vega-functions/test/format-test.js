import tape from 'tape';
import * as vegaFunctions from '../index.js';
import {
  dayAbbrevFormat,
  dayFormat,
  format,
  monthAbbrevFormat,
  monthFormat,
  timeFormat,
  timeParse,
  utcFormat,
  utcParse
} from '../index.js';

tape('format functions use the default locale without an expression context', t => {
  t.equal(format(1, '.2s'), '1.0');
  t.equal(vegaFunctions.format(1, '.2s'), '1.0');
  t.equal(format(1234.5, ',.1f'), '1,234.5');
  t.equal(timeFormat(new Date(2000, 0, 2), '%Y-%m-%d'), '2000-01-02');
  t.equal(utcFormat(new Date(Date.UTC(2000, 0, 2)), '%Y-%m-%d'), '2000-01-02');
  t.equal(timeParse('2000-01-02', '%Y-%m-%d').getTime(), new Date(2000, 0, 2).getTime());
  t.equal(utcParse('2000-01-02', '%Y-%m-%d').getTime(), Date.UTC(2000, 0, 2));
  t.equal(monthFormat(0), 'January');
  t.equal(monthAbbrevFormat(0), 'Jan');
  t.equal(dayFormat(0), 'Sunday');
  t.equal(dayAbbrevFormat(0), 'Sun');

  const locale = {format: spec => value => `${spec}:${value}`},
        context = {context: {dataflow: {locale: () => locale}}};
  t.equal(format.call(context, 1, 'custom'), 'custom:1', 'uses the dataflow locale when available');
  t.end();
});
