// Shared helpers for the View API tests. This file is not matched by the
// tape glob ('*-test.js'), so it is only loaded via imports.
import tape from 'tape';
import {JSDOM} from 'jsdom';
import {transforms} from 'vega-dataflow';
import {extend, hasOwnProperty} from 'vega-util';
// Not dependencies of vega-view: load from source, like vega-parser, so the
// tests do not depend on the build output of other packages.
import * as encode from '../../vega-encode/index.js';
import * as tx from '../../vega-transforms/index.js';
import * as vtx from '../../vega-view-transforms/index.js';

// The vega package registers the standard transforms on load. Register them
// only while a test runs, so other suites see an untouched registry.
const standardTransforms = extend({}, tx, vtx, encode);

// tape ends a test once the returned promise resolves.
export function test(name, fn) {
  tape(name, async t => {
    const added = Object.keys(standardTransforms)
      .filter(key => !hasOwnProperty(transforms, key));
    added.forEach(key => { transforms[key] = standardTransforms[key]; });
    try {
      await fn(t);
    } finally {
      added.forEach(key => { delete transforms[key]; });
    }
  });
}

// Install a jsdom document and window as globals; teardown() restores the
// previous values.
export function setupDOM(html, options) {
  const dom = new JSDOM(html || '<div id="view"></div>', options),
        document = dom.window.document,
        previous = {document: global.document, window: global.window};
  global.document = document;
  global.window = dom.window;
  return {
    window: dom.window,
    document,
    el: document.querySelector('#view'),
    query: selector => document.querySelector(selector),
    teardown: () => {
      Object.keys(previous).forEach(key => {
        if (previous[key] === undefined) delete global[key];
        else global[key] = previous[key];
      });
    }
  };
}

// A logger that records error and warning messages, regardless of level.
// The View invokes logger methods with itself as `this`.
export function recorder() {
  const errors = [], warnings = [];
  let level = 0;
  return {
    errors,
    warnings,
    logger: {
      level(_) {
        if (arguments.length) {
          level = +_;
          return this;
        }
        return level;
      },
      error: e => errors.push(e instanceof Error ? e.message : String(e)),
      warn: (...args) => warnings.push(args.join(' ')),
      info() {}, debug() {}
    }
  };
}

export function dispatch(env, target, type) {
  const event = new env.window.MouseEvent(type, {bubbles: true, cancelable: true});
  target.dispatchEvent(event);
  return event;
}

// Dispatch a pointer event followed by its compatibility mouse event, as
// browsers do: pointer(env, el, 'over') fires pointerover, then mouseover.
export function pointer(env, target, type) {
  dispatch(env, target, 'pointer' + type);
  dispatch(env, target, 'mouse' + type);
}
