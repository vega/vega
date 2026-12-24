import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('logger calls a custom log handler', () => {
  let called = false;
  function log() {
    called = true;
  }

  // tested first since this handler is used for testing the next parts
  const warnLogger = vega.logger(vega.Warn, undefined, log);
  warnLogger.warn('a warning');
  assert.ok(called);
});

test('logger has a log level', () => {
  let logArgs;
  function log(...args) {
    logArgs = args;
  }

  // the default level is None
  const noneLogger = vega.logger(undefined, undefined, log);
  assert.strictEqual(noneLogger.level(), vega.None);
  noneLogger.error('an error');
  assert.strictEqual(logArgs, undefined);

  // a level can be set at init
  const debugLogger = vega.logger(vega.Debug, undefined, log);
  assert.strictEqual(debugLogger.level(), vega.Debug);
  debugLogger.error('an error');
  assert.strictEqual(logArgs[2][0], 'an error');
  debugLogger.warn('a warning');
  assert.strictEqual(logArgs[2][0], 'a warning');
  debugLogger.info('an info');
  assert.strictEqual(logArgs[2][0], 'an info');
  debugLogger.debug('a debug');
  assert.strictEqual(logArgs[2][0], 'a debug');

  // a level can be changed
  logArgs = undefined;
  const varyingLogger = vega.logger(vega.None, undefined, log);
  assert.strictEqual(varyingLogger.level(), vega.None);
  varyingLogger.error();
  assert.strictEqual(logArgs, undefined);
  varyingLogger.level(vega.Error);
  assert.strictEqual(varyingLogger.level(), vega.Error);
  varyingLogger.error();
  assert.strictEqual(logArgs[0], 'error');
});


test('logger has a default dynamic method', () => {
  let logArgs;
  function log(...args) {
    logArgs = args;
  }

  // it passes a dynamic method to the handler
  const debugLogger = vega.logger(vega.Debug, undefined, log);
  assert.strictEqual(debugLogger.level(), vega.Debug);
  debugLogger.error();
  assert.strictEqual(logArgs[0], 'error');
  assert.strictEqual(logArgs[1], 'ERROR');
  debugLogger.warn();
  assert.strictEqual(logArgs[0], 'warn');
  assert.strictEqual(logArgs[1], 'WARN');
  debugLogger.info();
  assert.strictEqual(logArgs[0], 'log');
  assert.strictEqual(logArgs[1], 'INFO');
  debugLogger.debug();
  assert.strictEqual(logArgs[0], 'log');
  assert.strictEqual(logArgs[1], 'DEBUG');
});


test('logger has a static method', () => {
  let logArgs;
  function log(...args) {
    logArgs = args;
  }

  // it passes a static method to the handler
  const debugLogger = vega.logger(vega.Debug, 'log', log);
  assert.strictEqual(debugLogger.level(), vega.Debug);
  debugLogger.error();
  assert.strictEqual(logArgs[0], 'log');
  assert.strictEqual(logArgs[1], 'ERROR');
  debugLogger.warn();
  assert.strictEqual(logArgs[0], 'log');
  assert.strictEqual(logArgs[1], 'WARN');
  debugLogger.info();
  assert.strictEqual(logArgs[0], 'log');
  assert.strictEqual(logArgs[1], 'INFO');
  debugLogger.debug();
  assert.strictEqual(logArgs[0], 'log');
  assert.strictEqual(logArgs[1], 'DEBUG');
});
