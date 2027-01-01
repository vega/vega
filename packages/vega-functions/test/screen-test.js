import tape from 'tape';
import {functionContext} from '../index.js';

tape('screen returns a copy', t => {
  const host = globalThis.window,
        live = {width: 10, height: 20, orientation: {type: 'landscape-primary', angle: 0}, lock() {}};
  globalThis.window = {screen: live};
  try {
    const s = functionContext.screen();
    t.equal(s.width, 10);
    t.equal(s.orientation.type, 'landscape-primary');
    t.notEqual(s, live);
    t.notEqual(s.orientation, live.orientation);
    t.equal(s.lock, undefined);
  } finally {
    if (host === undefined) delete globalThis.window; else globalThis.window = host;
  }
  t.end();
});
