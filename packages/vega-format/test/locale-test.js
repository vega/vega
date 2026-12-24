import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';
import { deDE } from './util.js';
function isFunction(value) {
  assert.strictEqual(typeof value, 'function');
}

function isLocale(locale) {
  isFunction(locale.format);
  isFunction(locale.formatPrefix);
  isFunction(locale.formatFloat);
  isFunction(locale.formatSpan);
  isFunction(locale.timeFormat);
  isFunction(locale.utcFormat);
  isFunction(locale.timeParse);
  isFunction(locale.utcParse);
}

function isEquivalent(actual, expect) {
  assert.strictEqual(actual.format, expect.format);
  assert.strictEqual(actual.formatPrefix, expect.formatPrefix);
  assert.strictEqual(actual.formatFloat, expect.formatFloat);
  assert.strictEqual(actual.formatSpan, expect.formatSpan);
  assert.strictEqual(actual.timeFormat, expect.timeFormat);
  assert.strictEqual(actual.utcFormat, expect.utcFormat);
  assert.strictEqual(actual.timeParse, expect.timeParse);
  assert.strictEqual(actual.utcParse, expect.utcParse);
}

test('defaultLocale checks arguments', () => {
  assert.throws(() => vega.defaultLocale(1));
  assert.throws(() => vega.defaultLocale(1, 2, 3));
});


test('defaultLocale gets the default locale', () => {
  isLocale(vega.defaultLocale());
});

test('defaultLocale sets the default locale', () => {
  const d = new Date(2000, 2, 1);
  const init = vega.defaultLocale();

  // change vega's default locale
  const locale = vega.defaultLocale(deDE.number, deDE.time);
  isLocale(locale);

  // getter should return equivalent methods
  const loc2 = vega.defaultLocale();
  isEquivalent(loc2, locale);

  // new default uses proper formatting
  assert.strictEqual(locale.format(',.2f')(1234.1), '1.234,10');
  assert.strictEqual(locale.timeFormat('%d %B %Y')(d), '01 März 2000');

  // methods from original default should be unchanged
  assert.strictEqual(init.format(',.2f')(1234.1), '1,234.10');
  assert.strictEqual(init.timeFormat('%d %B %Y')(d), '01 March 2000');

  // reset to current d3 default locales
  const reset = vega.resetDefaultLocale();
  assert.strictEqual(reset.format(',.2f')(1234.1), '1,234.10');
  assert.strictEqual(reset.timeFormat('%d %B %Y')(d), '01 March 2000');
});

test('locale creates a new locale', () => {
  const locale = vega.locale(deDE.number, deDE.time);
  isLocale(locale);
  assert.strictEqual(locale.format(',.2f')(1234.1), '1.234,10');
  assert.strictEqual(locale.timeFormat('%d %B %Y')(new Date(2000, 2, 1)), '01 März 2000');
});

test('locale uses default locale for missing arguments', () => {
  const localeNum = vega.locale(deDE.number);
  isLocale(localeNum);
  assert.strictEqual(localeNum.format(',.2f')(1234.1), '1.234,10');
  assert.strictEqual(localeNum.timeFormat('%d %B %Y')(new Date(2000, 2, 1)), '01 March 2000');

  const localeTime = vega.locale(null, deDE.time);
  isLocale(localeTime);
  assert.strictEqual(localeTime.format(',.2f')(1234.1), '1,234.10');
  assert.strictEqual(localeTime.timeFormat('%d %B %Y')(new Date(2000, 2, 1)), '01 März 2000');

  const localeDef = vega.locale();
  isLocale(localeDef);
  assert.strictEqual(localeDef.format(',.2f')(1234.1), '1,234.10');
  assert.strictEqual(localeDef.timeFormat('%d %B %Y')(new Date(2000, 2, 1)), '01 March 2000');
});
