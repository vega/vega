import tape from 'tape';
import {JSDOM} from 'jsdom';
import * as vega from '../index.js';
import spec from './specs-valid/contextmenu.vg.json' with { type: 'json' };

tape('Context menu events update mark-specific signals', async t => {
  for (const renderer of ['canvas', 'svg']) {
    const dom = new JSDOM('<div id="view"></div>');
    global.document = dom.window.document;
    global.window = dom.window;
    const el = document.querySelector('#view'),
          view = new vega.View(vega.parse(spec), {renderer, container: el});

    try {
      await view.runAsync();
      const target = renderer === 'canvas'
        ? el.querySelector('canvas')
        : el.querySelector('.mark-rect.role-mark.target path');
      const event = (type, button) => new dom.window.MouseEvent(type, {
        clientX: 15, clientY: 15, button, bubbles: true, cancelable: true
      });

      target.dispatchEvent(event('pointermove', 0));
      target.dispatchEvent(event('contextmenu', 2));
      await view.runAsync();
      t.equal(view.signal('rightclicked'), 'first', renderer);
    } finally {
      view.finalize();
      delete global.document;
      delete global.window;
      dom.window.close();
    }
  }
  t.end();
});
