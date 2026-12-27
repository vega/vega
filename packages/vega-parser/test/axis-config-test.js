import tape from 'tape';
import { extend } from 'vega-util';
import { transforms } from 'vega-dataflow';
import { parse } from '../index.js';
import { View } from '../../vega-view/index.js';
import * as encodeTransforms from '../../vega-encode/index.js';
import * as vegaTransforms from 'vega-transforms';
import * as viewTransforms from '../../vega-view-transforms/index.js';

extend(transforms, vegaTransforms, viewTransforms, encodeTransforms);

async function render(spec, config) {
  const view = new View(parse(spec, config), {renderer: 'none'});
  await view.runAsync();
  return view;
}

// Collect rendered axes from the scenegraph. Each entry holds the axis
// orient plus the scene items of each axis component
// (tick, label, domain, grid, title).
function sceneAxes(view) {
  const axes = [];
  (function visit(node) {
    if (node.marktype === 'group' && node.role === 'axis') {
      const group = node.items[0],
            axis = {orient: group.orient};
      for (const mark of group.items) {
        axis[mark.role.replace('axis-', '')] = mark.items;
      }
      axes.push(axis);
    }
    (node.items || []).forEach(visit);
  })(view.scenegraph().root);
  return axes;
}

function axisBy(view, key, value) {
  return sceneAxes(view).find(axis => axis[key] === value);
}

// distinct values of an item property across a set of scene items
const distinct = (items, prop) => [...new Set(items.map(item => item[prop]))];

// distinct stroke-dasharray values of the rendered tick lines of a
// single-axis view, or 'none' for solid tick lines
async function tickDash(view) {
  const svg = await view.toSVG(),
        ticks = svg.match(/role-axis-tick".*?<\/g>/)[0],
        dash = line => (/stroke-dasharray="([^"]*)"/.exec(line) || [])[1] || 'none';
  return [...new Set(ticks.match(/<line[^>]*>/g).map(dash))];
}

tape('Axis config resolves properties by orient with orient-specific precedence', async t => {
  const view = await render({
    width: 200,
    height: 100,
    scales: [
      {name: 'x', domain: [0, 10], range: 'width'},
      {name: 'y', domain: [0, 10], range: 'height'}
    ],
    axes: [
      {scale: 'x', orient: 'bottom'},
      {scale: 'x', orient: 'top'},
      {scale: 'y', orient: 'left'},
      {scale: 'y', orient: 'right', tickColor: 'black'}
    ]
  }, {
    axis: {domainColor: 'gray', labelColor: 'gray'},
    axisX: {tickColor: 'red', labelFontSize: 14},
    axisY: {tickColor: 'blue', labelFontSize: 9},
    axisTop: {labelColor: 'purple'},
    axisBottom: {labelColor: 'green', tickColor: 'orange'},
    axisLeft: {labelColor: 'brown', domainColor: 'brown'}
  });

  const expected = {
    // axisBottom overrides axisX, which overrides axis
    bottom: {domain: ['gray'], tick: ['orange'], label: ['green'], size: [14]},
    top: {domain: ['gray'], tick: ['red'], label: ['purple'], size: [14]},
    left: {domain: ['brown'], tick: ['blue'], label: ['brown'], size: [9]},
    // axis spec properties override all config; no axisRight config
    right: {domain: ['gray'], tick: ['black'], label: ['gray'], size: [9]}
  };

  for (const orient in expected) {
    const axis = axisBy(view, 'orient', orient);
    t.deepEqual({
      domain: distinct(axis.domain, 'stroke'),
      tick: distinct(axis.tick, 'stroke'),
      label: distinct(axis.label, 'fill'),
      size: distinct(axis.label, 'fontSize')
    }, expected[orient], `${orient} axis`);
  }

  t.end();
});

tape('Axis config applies axisBand only to axes of band scales', async t => {
  const view = await render({
    width: 300,
    height: 100,
    scales: [
      {name: 'band', type: 'band', domain: ['a', 'b', 'c'], range: 'width'},
      {name: 'point', type: 'point', domain: ['a', 'b', 'c'], range: 'height'},
      {name: 'linear', domain: [0, 3], range: 'width'}
    ],
    axes: [
      {scale: 'band', orient: 'bottom'},
      {scale: 'point', orient: 'left', tickOffset: 0},
      {scale: 'linear', orient: 'top', values: [0, 1, 2, 3], tickOffset: 0}
    ]
  }, {
    axisX: {tickColor: 'gray'},
    axisY: {tickColor: 'gray'},
    axisBottom: {tickColor: 'green'},
    axisBand: {tickColor: 'red', tickBand: 'extent'}
  });

  // axisBand overrides orient-specific config
  const band = axisBy(view, 'orient', 'bottom');
  t.deepEqual(distinct(band.tick, 'stroke'), ['red']);
  // tickBand 'extent' places ticks at band boundaries, plus an extra tick
  t.deepEqual(band.tick.map(item => item.x).sort((a, b) => a - b), [0, 100, 200, 300]);

  // point and linear scale axes ignore axisBand
  const point = axisBy(view, 'orient', 'left');
  t.deepEqual(distinct(point.tick, 'stroke'), ['gray']);
  t.deepEqual(point.tick.map(item => item.y), [0, 50, 100]);

  const linear = axisBy(view, 'orient', 'top');
  t.deepEqual(distinct(linear.tick, 'stroke'), ['gray']);
  t.deepEqual(linear.tick.map(item => item.x), [0, 100, 200, 300]);

  t.end();
});

tape('Axis config follows a signal-driven orient', async t => {
  const config = {
    axis: {domainColor: 'gray', tickWidth: 2},
    axisX: {tickColor: 'red'},
    axisY: {tickColor: 'blue'},
    axisBottom: {
      labelColor: 'green', labelFontSize: 14,
      titleColor: 'green', titleFontWeight: 'normal',
      tickWidth: 3, tickDash: [2, 2]
    },
    axisLeft: {labelColor: 'brown'},
    axisTop: {labelColor: 'purple', titleFont: 'serif'},
    style: {
      'guide-label': {fill: '#333', fontSize: 8},
      'guide-title': {fill: 'navy', font: 'monospace', fontWeight: 'lighter'}
    }
  };

  // orients without a config entry fall back to the base axis config,
  // then to the guide-label / guide-title styles
  const expected = {
    bottom: {
      domain: 'gray', tick: 'red', tickWidth: 3, tickDash: ['2,2'],
      label: 'green', labelSize: 14,
      title: 'green', titleFont: 'monospace', titleWeight: 'normal'
    },
    left: {
      domain: 'gray', tick: 'blue', tickWidth: 2, tickDash: ['none'],
      label: 'brown', labelSize: 8,
      title: 'navy', titleFont: 'monospace', titleWeight: 'lighter'
    },
    top: {
      domain: 'gray', tick: 'red', tickWidth: 2, tickDash: ['none'],
      label: 'purple', labelSize: 8,
      title: 'navy', titleFont: 'serif', titleWeight: 'lighter'
    },
    right: {
      domain: 'gray', tick: 'blue', tickWidth: 2, tickDash: ['none'],
      label: '#333', labelSize: 8,
      title: 'navy', titleFont: 'monospace', titleWeight: 'lighter'
    }
  };

  const summary = async view => {
    const axis = sceneAxes(view)[0];
    return {
      domain: axis.domain[0].stroke,
      tick: axis.tick[0].stroke,
      tickWidth: axis.tick[0].strokeWidth,
      tickDash: await tickDash(view),
      label: axis.label[0].fill,
      labelSize: axis.label[0].fontSize,
      title: axis.title[0].fill,
      titleFont: axis.title[0].font,
      titleWeight: axis.title[0].fontWeight
    };
  };

  const spec = orient => ({
    width: 200,
    height: 100,
    signals: [{name: 'orient', value: 'bottom'}],
    scales: [{name: 'x', domain: [0, 10], range: [0, 100]}],
    axes: [{scale: 'x', orient, title: 'X'}]
  });

  const view = await render(spec({signal: 'orient'}), config);

  for (const orient of ['bottom', 'left', 'top', 'right', 'bottom']) {
    await view.signal('orient', orient).runAsync();
    t.equal(sceneAxes(view)[0].orient, orient);
    t.deepEqual(await summary(view), expected[orient], `signal orient ${orient}`);

    // a fixed orient with the same config produces the same result
    const fixed = await render(spec(orient), config);
    t.deepEqual(await summary(fixed), expected[orient], `fixed orient ${orient}`);
  }

  t.end();
});

// Known bug: with a signal orient, an axisLeft key hides the same axisX key on bottom/top axes. Remove {todo: true} once fixed.
tape('Axis config with a signal-driven orient applies axisX values that another orient also sets', {todo: true}, async t => {
  const config = {
    axisX: {labelColor: 'red'},
    axisLeft: {labelColor: 'blue'}
  };

  const spec = orient => ({
    width: 200,
    height: 100,
    signals: [{name: 'orient', value: 'bottom'}],
    scales: [{name: 'x', domain: [0, 10], range: [0, 100]}],
    axes: [{scale: 'x', orient}]
  });

  const labelColor = view => distinct(sceneAxes(view)[0].label, 'fill');
  const expected = {bottom: ['red'], top: ['red'], left: ['blue']};

  const view = await render(spec({signal: 'orient'}), config);
  for (const orient of ['bottom', 'top', 'left']) {
    const fixed = await render(spec(orient), config);
    t.deepEqual(labelColor(fixed), expected[orient], `fixed orient ${orient}`);

    await view.signal('orient', orient).runAsync();
    t.deepEqual(labelColor(view), expected[orient], `signal orient ${orient}`);
  }

  t.end();
});

tape('Axis with a signal-driven orient re-positions ticks, labels and domain', async t => {
  const spec = orient => ({
    width: 200,
    height: 100,
    signals: [{name: 'orient', value: 'bottom'}],
    scales: [{name: 'x', domain: [0, 10], range: [0, 100]}],
    axes: [{
      scale: 'x', orient, values: [0, 5, 10],
      tickSize: 6, tickWidth: 2, tickOffset: 0, domainWidth: 2, labelPadding: 4
    }]
  });

  // rule bounds [x1, y1, x2, y2] extend 1px (half the stroke width) past
  // each end point; labels sit tickSize + labelPadding = 10px from the axis
  const P = [0, 50, 100];
  const expected = {
    bottom: {
      domain: [-1, -1, 101, 1],
      ticks: P.map(p => [p - 1, -1, p + 1, 7]),
      labels: P.map(p => [p, 10, 'center', 'top'])
    },
    left: {
      domain: [-1, -1, 1, 101],
      ticks: P.map(p => [-7, p - 1, 1, p + 1]),
      labels: P.map(p => [-10, p, 'right', 'middle'])
    },
    top: {
      domain: [-1, -1, 101, 1],
      ticks: P.map(p => [p - 1, -7, p + 1, 1]),
      labels: P.map(p => [p, -10, 'center', 'bottom'])
    },
    right: {
      domain: [-1, -1, 1, 101],
      ticks: P.map(p => [-1, p - 1, 7, p + 1]),
      labels: P.map(p => [10, p, 'left', 'middle'])
    }
  };

  const box = ({bounds: b}) => [b.x1, b.y1, b.x2, b.y2];
  const layout = axis => ({
    domain: box(axis.domain[0]),
    ticks: axis.tick.map(box),
    labels: axis.label.map(d => [d.x, d.y, d.align, d.baseline])
  });

  const view = await render(spec({signal: 'orient'}));

  for (const orient of ['bottom', 'left', 'top', 'right', 'bottom']) {
    await view.signal('orient', orient).runAsync();
    t.deepEqual(layout(sceneAxes(view)[0]), expected[orient], `signal orient ${orient}`);

    const fixed = sceneAxes(await render(spec(orient)))[0];
    t.deepEqual(layout(fixed), expected[orient], `fixed orient ${orient}`);
  }

  t.end();
});

tape('Axis tickBand places band ticks at band centers or band extents', async t => {
  const spec = tickBand => ({
    width: 300,
    height: 100,
    signals: [{name: 'tickBand', value: 'center'}],
    scales: [{name: 'x', type: 'band', domain: ['a', 'b', 'c'], range: 'width'}],
    axes: [{scale: 'x', orient: 'bottom', grid: true, tickBand, tickOffset: 10}]
  });

  const positions = items => items.map(item => item.x).sort((a, b) => a - b);
  const layout = axis => ({
    ticks: positions(axis.tick),
    grid: positions(axis.grid),
    // band ticks with tickBand 'extent' include an extra (unlabeled) tick,
    // so look up the label of each domain value
    labels: ['a', 'b', 'c'].map(v => axis.label.find(item => item.text === v).x)
  });

  const expected = {
    // tick offset shifts ticks, grid lines and labels from the band centers
    center: {ticks: [60, 160, 260], grid: [60, 160, 260], labels: [60, 160, 260]},
    // ticks bracket each band; the tick offset is ignored
    extent: {ticks: [0, 100, 200, 300], grid: [0, 100, 200, 300], labels: [50, 150, 250]}
  };

  for (const tickBand of ['center', 'extent']) {
    const fixed = sceneAxes(await render(spec(tickBand)))[0];
    t.deepEqual(layout(fixed), expected[tickBand], `fixed tickBand ${tickBand}`);
  }

  const view = await render(spec({signal: 'tickBand'}));
  for (const tickBand of ['center', 'extent', 'center']) {
    await view.signal('tickBand', tickBand).runAsync();
    t.deepEqual(layout(sceneAxes(view)[0]), expected[tickBand], `signal tickBand ${tickBand}`);
  }

  t.end();
});
