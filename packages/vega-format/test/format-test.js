import tape from 'tape';
import * as vega from '../index.js';
import { deDE } from './util.js';
var locale = vega.numberFormatDefaultLocale();

tape('format formats numbers', t => {
  t.equal(locale.format('.1f')(0.16), '0.2');
  t.equal(locale.format('.0s')(1e6), '1M');
  t.equal(locale.format(',')(1234), '1,234');
  t.equal(locale.format('$')(1.09), '$1.09');
  t.end();
});

tape('formatPrefix formats numbers', t => {
  t.equal(locale.formatPrefix('.1s', 1e6)(1e5), '0.1M');
  t.equal(locale.formatPrefix('.0s', 1e4)(1e5), '100k');
  t.end();
});

tape('formatFloat formats numbers', t => {
  t.equal(locale.formatFloat('')(0.123), '0.123');
  t.equal(locale.formatFloat('')(0.1234), '0.1234');
  t.equal(locale.formatFloat('.2f')(0.1234), '0.12');
  t.equal(locale.formatFloat('f')(1.5), '1.5');
  t.equal(locale.formatFloat('%')(0.15), '15%');
  t.equal(locale.formatFloat('e')(100), '1e+2');
  t.equal(locale.formatFloat('s')(1500), '1.5k');
  t.equal(locale.formatFloat('10f')(1.5), '       1.5');
  t.equal(locale.formatFloat('e>10')(0.1), 'eeeeeee0.1');
  t.end();
});

tape('formatFloat handles custom numerals and currency symbols containing e', t => {
  const arEG = vega.numberFormatLocale({
    decimal: '٫',
    thousands: '٬',
    grouping: [3],
    currency: ['', '\u00a0ج.م.'],
    numerals: ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩']
  });
  t.equal(arEG.formatFloat('')(1.5), '١٫٥');
  t.equal(arEG.formatFloat(',')(0.123), '٠٫١٢٣');
  t.equal(arEG.formatFloat('%')(0.15), '١٥%');
  t.equal(arEG.formatFloat('s')(1500), '١٫٥k');
  t.equal(arEG.formatFloat('e')(100), '١e+٢');
  t.equal(arEG.formatFloat('$,')(1234.5), '١٬٢٣٤٫٥\u00a0ج.م.');
  t.equal(arEG.formatFloat('.2f')(1.5), '١٫٥٠');

  const lei = vega.numberFormatLocale({
    decimal: ',',
    thousands: '.',
    grouping: [3],
    currency: ['Lei ', '']
  });
  t.equal(lei.formatFloat('$,')(1234.5), 'Lei 1.234,5');
  t.equal(lei.formatFloat('$f')(1.5), 'Lei 1,5');

  const eur = vega.numberFormatLocale({
    decimal: ',',
    thousands: '.',
    grouping: [3],
    currency: ['', ' eur']
  });
  t.equal(eur.formatFloat('$,f')(1234.5), '1.234,5 eur');
  t.equal(eur.formatFloat('$f')(1), '1 eur');
  t.end();
});

tape('formatSpan formats number spans', t => {
  t.equal(locale.formatSpan(0, 10, 5)(5), '5');
  t.equal(locale.formatSpan(0, 10, 20)(5), '5.0');
  t.equal(locale.formatSpan(0, 10, 200)(5), '5.00');
  t.equal(locale.formatSpan(0, 10, 200, '.1f')(5), '5.0');
  t.end();
});

tape('numberFormatLocale creates a new locale', t => {
  const locale = vega.numberFormatLocale(deDE.number);
  t.equal(locale.format('.1f')(0.16), '0,2');
  t.equal(locale.format('.0s')(1e6), '1M');
  t.equal(locale.format(',')(1234), '1.234');
  t.equal(locale.format('$')(1.09), '1,09' + deDE.number.currency[1]);

  t.equal(locale.formatPrefix('.1s', 1e6)(1e5), '0,1M');
  t.equal(locale.formatPrefix('.0s', 1e4)(1e5), '100k');

  t.equal(locale.formatFloat('')(0.123), '0,123');
  t.equal(locale.formatFloat('')(0.1234), '0,1234');
  t.equal(locale.formatFloat('.2f')(0.1234), '0,12');

  t.equal(locale.formatSpan(0, 10, 5)(5), '5');
  t.equal(locale.formatSpan(0, 10, 20)(5), '5,0');
  t.equal(locale.formatSpan(0, 10, 200)(5), '5,00');
  t.equal(locale.formatSpan(0, 10, 200, '.1f')(5), '5,0');
  t.end();
});
