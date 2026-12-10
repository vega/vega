import tape from 'tape';
import {View, parse} from '../index.js';

tape('Autosize fits axis labels that become visible after resizing', async t => {
  const spec = {
    width: 100, height: 350,
    autosize: {type: 'fit', contains: 'padding'},
    scales: [
      {name: 'x', type: 'band', range: 'width',
        domain: ['0', '1', '2', '3', '4', 'A long category label for comparing bounds']},
      {name: 'y', domain: [0, 1], range: 'height'}
    ],
    axes: [
      {scale: 'y', orient: 'left', minExtent: 55, maxExtent: 55, labels: false, ticks: false},
      {scale: 'x', orient: 'bottom', title: 'category', labelOverlap: 'greedy',
        labelSeparation: 10, labelAlign: 'right', labelAngle: 270}
    ]
  };

  const view = await new View(parse(spec), {renderer: 'none'}).runAsync();
  const bottom = view.origin()[1] + view.scenegraph().root.bounds.y2;
  t.ok(bottom <= spec.height,
    'the axis title fits inside the requested height');
  t.end();
});
