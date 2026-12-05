import tape from 'tape';
import * as vega from '../index.js';

function spec(fill) {
  return {
    width: 60,
    height: 40,
    padding: 0,
    data: [{name: 'table', values: [{texture: 'circles'}]}],
    marks: [{
      type: 'rect',
      from: {data: 'table'},
      encode: {
        enter: {
          x: {value: 0},
          y: {value: 0},
          width: {value: 60},
          height: {value: 40},
          fill
        }
      }
    }]
  };
}

async function render(fill) {
  const view = new vega.View(vega.parse(spec(fill)), {renderer: 'none'});
  const svg = await view.toSVG();
  const canvas = await view.toCanvas();
  const {data} = canvas.getContext('2d').getImageData(0, 0, 60, 40);
  view.finalize();

  let painted = 0;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i]) ++painted;
  }
  return {svg, painted, pixels: data.length / 4};
}

tape('Vega renders a pattern fill given as a value', async t => {
  const {svg, painted, pixels} = await render({
    value: {pattern: {name: 'circles', foreground: 'firebrick', background: '#eee'}}
  });

  t.ok(/<pattern id="pattern_\d+" patternUnits="userSpaceOnUse"/.test(svg), 'svg definition');
  t.ok(/<path [^>]*fill="url\(#pattern_\d+\)"/.test(svg), 'svg reference');
  t.ok(svg.includes('fill="firebrick"') && svg.includes('fill="#eee"'), 'svg colors');
  t.equal(painted, pixels, 'canvas is painted throughout');
  t.end();
});

tape('Vega renders a pattern fill computed by an expression', async t => {
  const {svg, painted, pixels} = await render({
    signal: '{pattern: {name: datum.texture}}'
  });

  t.ok(/<path [^>]*fill="url\(#pattern_\d+\)"/.test(svg), 'svg reference');
  t.ok(painted > 0 && painted < pixels, 'canvas is painted in part');
  t.end();
});

tape('Vega paints nothing for a pattern that is not built in', async t => {
  const {svg, painted} = await render({value: {pattern: {name: 'no-such-pattern'}}});

  t.notOk(svg.includes('<pattern'), 'no svg definition');
  t.ok(/<path [^>]*fill="none"/.test(svg), 'svg fill is none');
  t.equal(painted, 0, 'canvas is not painted');
  t.end();
});
