import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';
var x = d => d[0], y = d => d[1];
function closeTo(a, b) {
  return assert.strictEqual(a.toFixed(9), b.toFixed(9));
}

test('regressionConstant fits a constant regression model', () => {
  var data = [NaN, 0, 1, 2].map(v => [v, 2 - v]),
      fit = vega.regressionConstant(data, x, y);

  closeTo(fit.coef[0], 1);
  closeTo(fit.rSquared, 0);
  data.filter(d => d === d).forEach(d => closeTo(fit.predict(x(d)), 1));
});

test('regressionLinear fits a linear regression model', () => {
  var data = [NaN, 0, 1, 2].map(v => [v, 2 - v]),
      fit = vega.regressionLinear(data, x, y);

  closeTo(fit.coef[0], 2);
  closeTo(fit.coef[1], -1);
  closeTo(fit.rSquared, 1);
  data.filter(d => d === d).forEach(d => closeTo(fit.predict(x(d)), y(d)));
});

test('regressionLog fits a logarithmic regression model', () => {
  var data = [1, 2, NaN, 3].map(v => [v, 2 + 3 * Math.log(v)]),
      fit = vega.regressionLog(data, x, y);

  closeTo(fit.coef[0], 2);
  closeTo(fit.coef[1], 3);
  closeTo(fit.rSquared, 1);
  data.filter(d => d === d).forEach(d => closeTo(fit.predict(x(d)), y(d)));
});

test('regressionExp fits an exponential regression model', () => {
  var data = [1, NaN, 2, 3].map(v => [v, 2 * Math.exp(3 * v)]),
      fit = vega.regressionExp(data, x, y);

  closeTo(fit.coef[0], 2);
  closeTo(fit.coef[1], 3);
  closeTo(fit.rSquared, 1);
  data.filter(d => d === d).forEach(d => closeTo(fit.predict(x(d)), y(d)));
});

test('regressionPow fits a power regression model', () => {
  var data = [1, 2, 3, NaN].map(v => [v, 2 * Math.pow(v, 3)]),
      fit = vega.regressionPow(data, x, y);

  closeTo(fit.coef[0], 2);
  closeTo(fit.coef[1], 3);
  closeTo(fit.rSquared, 1);
  data.filter(d => d === d).forEach(d => closeTo(fit.predict(x(d)), y(d)));
});

test('regressionQuad fits a quadratic regression model', () => {
  var data = [1, NaN, 2, 3].map(v => [v, 2 + 3 * v - v * v]),
      fit = vega.regressionQuad(data, x, y);

  closeTo(fit.coef[0], 2);
  closeTo(fit.coef[1], 3);
  closeTo(fit.coef[2], -1);
  closeTo(fit.rSquared, 1);
  data.filter(d => d === d).forEach(d => closeTo(fit.predict(x(d)), y(d)));
});

test('regressionPoly fits a polynomial regression model', () => {
  var data = [1, 2, NaN, 3, 4].map(v => [v, 2 + 3 * v - v * v + 0.5 * v * v * v]),
      fit = vega.regressionPoly(data, x, y, 3);

  closeTo(fit.coef[0], 2);
  closeTo(fit.coef[1], 3);
  closeTo(fit.coef[2], -1);
  closeTo(fit.coef[3], 0.5);
  closeTo(fit.rSquared, 1);
  data.filter(d => d === d).forEach(d => closeTo(fit.predict(x(d)), y(d)));
});
