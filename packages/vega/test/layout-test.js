import tape from 'tape';
import * as vega from '../index.js';

tape('Grid layout preserves fractional group spacing', async t => {
  for (const bounds of ['full', 'flush']) {
    const spec = {
      layout: {bounds, columns: 2, padding: 2},
      marks: Array.from({length: 3}, () => ({
        type: 'group',
        encode: {update: {width: {value: 10.25}, height: {value: 7.5}}}
      }))
    };
    const view = new vega.View(vega.parse(spec), {renderer: 'none'});
    try {
      await view.runAsync();
      const positions = view.scenegraph().root.items[0].items.map(mark => {
        const {x, y} = mark.items[0];
        return [x, y];
      });
      t.deepEqual(positions, [[0, 0], [12.25, 0], [0, 9.5]], bounds);
    } finally {
      view.finalize();
    }
  }
  t.end();
});

tape('Manually positioned legends use zero for a missing coordinate', async t => {
  const spec = {
    scales: [{name: 'color', type: 'ordinal', domain: ['A'], range: ['blue']}],
    legends: [
      {fill: 'color', orient: 'none', legendX: 40},
      {fill: 'color', orient: 'none', legendY: 40}
    ]
  };
  const view = new vega.View(vega.parse(spec), {renderer: 'none'});
  try {
    await view.runAsync();
    const marks = view.scenegraph().root.items[0].items;
    const legends = marks.filter(mark => mark.role === 'legend');
    t.ok(legends[0].bounds.contains(41, 1), 'legendX only');
    t.ok(legends[1].bounds.contains(1, 41), 'legendY only');
  } finally {
    view.finalize();
  }
  t.end();
});

tape('Symbol legend layout rounds up fractional entry heights', async t => {
  const spec = {
    scales: [{
      name: 'color',
      type: 'ordinal',
      domain: ['North', 'South', 'East', 'West'],
      range: ['blue', 'orange', 'green', 'purple']
    }],
    legends: [{fill: 'color', columns: 1, rowPadding: 0, clipHeight: 16.25}]
  };
  const view = new vega.View(vega.parse(spec), {renderer: 'none'});
  try {
    await view.runAsync();
    const root = view.scenegraph().root.items[0];
    const legend = root.items.find(mark => mark.role === 'legend').items[0];
    const entry = legend.items.find(mark => mark.role === 'legend-entry').items[0];
    t.deepEqual(entry.items[0].items.map(item => item.y), [0, 17, 34, 51]);
  } finally {
    view.finalize();
  }
  t.end();
});

tape('Axis layout includes the domain stroke without ticks or labels', async t => {
  const spec = {
    width: 100, height: 50, padding: 0,
    scales: [
      {name: 'x', domain: [0, 1], range: 'width'},
      {name: 'y', domain: [0, 1], range: 'height'}
    ],
    axes: [
      {scale: 'x', orient: 'bottom', ticks: false, labels: false},
      {scale: 'y', orient: 'right', ticks: false, labels: false, domainWidth: 4}
    ]
  };
  const view = new vega.View(vega.parse(spec), {renderer: 'none'});
  try {
    await view.runAsync();
    for (const axis of view.scenegraph().root.items[0].items) {
      const group = axis.items[0];
      const domain = group.items.find(mark => mark.role === 'axis-domain');
      const stroke = domain.bounds.clone().translate(group.x, group.y);
      t.ok(axis.bounds.encloses(stroke), group.orient);
    }
  } finally {
    view.finalize();
  }
  t.end();
});
