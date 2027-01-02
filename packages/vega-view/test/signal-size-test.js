import tape from 'tape';
import {JSDOM} from 'jsdom';
import {View} from '../index.js';
import {parse} from '../../vega-parser/index.js';

tape('View initializes SVG size before dimension signals are evaluated', async t => {
  const dom = new JSDOM('<div id="view"></div>'),
        el = dom.window.document.querySelector('#view'),
        view = new View(parse({
          signals: [
            {name: 'chartWidth', value: 400},
            {name: 'chartHeight', value: 300}
          ],
          width: {signal: 'chartWidth'},
          height: {signal: 'chartHeight'}
        }), {renderer: 'svg'});

  global.document = dom.window.document;
  try {
    view.initialize(el);
    const svg = el.querySelector('svg');
    t.equal(svg.getAttribute('width'), '0');
    t.equal(svg.getAttribute('height'), '0');
    t.equal(svg.getAttribute('viewBox'), '0 0 0 0');

    await view.runAsync();
    t.equal(svg.getAttribute('viewBox'), '0 0 400 300');

    await view.signal('chartWidth', 500).signal('chartHeight', 200).runAsync();
    t.equal(svg.getAttribute('viewBox'), '0 0 500 200');
  } finally {
    view.finalize();
    delete global.document;
    dom.window.close();
  }
});
