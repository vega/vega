import tape from 'tape';
import {Dataflow, changeset} from 'vega-dataflow';
import {Bounds, textMetrics} from 'vega-scenegraph';
import {collect as Collect} from 'vega-transforms';
import {label as Label} from '../index.js';

// Build a group scene item holding a single area mark, mirroring the
// scenegraph of a Vega group mark with a nested area mark.
// Vertical points are [x, y, y2]; horizontal points are [y, x, x2].
function areaGroup(points, orient = 'vertical') {
  const area = {marktype: 'area', items: []},
        bounds = new Bounds();
  points.forEach(([a, b, c]) => {
    const item = orient === 'horizontal'
      ? {orient, y: a, x: b, x2: c, width: c - b}
      : {x: a, y: b, y2: c, height: c - b};
    area.items.push({mark: area, fill: 'steelblue', ...item});
    if (orient === 'horizontal') bounds.add(b, a).add(c, a);
    else bounds.add(a, b).add(a, c);
  });
  return {mark: {marktype: 'group'}, items: [area], bounds};
}

// Build a rect scene item array usable as an avoidMarks entry.
function rectItems(x, y, width, height) {
  return [{mark: {marktype: 'rect'}, x, y, width, height, fill: 'red'}];
}

function runLabel(groups, params, avoidMarks) {
  const df = new Dataflow(),
        c0 = df.add(Collect),
        texts = groups.map(([text, group]) => ({text, fontSize: 10, datum: group}));
  df.add(Label, avoidMarks ? {pulse: c0, avoidMarks, ...params} : {pulse: c0, ...params});
  df.pulse(c0, changeset().insert(texts)).run();
  return c0.value;
}

// Pixel extent of a placed (center/middle aligned) label.
function labelBox(d) {
  const w = textMetrics.width(d, d.text) / 2,
        h = d.fontSize / 2;
  return {x1: d.x - w, x2: d.x + w, y1: d.y - h, y2: d.y + h};
}

function boxWithin(t, box, x1, y1, x2, y2, msg) {
  t.ok(
    box.x1 >= x1 && box.x2 <= x2 && box.y1 >= y1 && box.y2 <= y2,
    `${msg}: label box ${JSON.stringify(box)} within [${x1}, ${y1}, ${x2}, ${y2}]`
  );
}

// 60x40 view, font size 10. BAND fills most of the view; THIN is 4-8px
// thick; HAIRLINE is 1-2px thick; WEDGE is thin on the left, thick on the right.
const SIZE = [60, 40],
      BAND = [[0, 5, 35], [20, 5, 35], [40, 5, 35], [60, 5, 35]],
      THIN = [[0, 18, 22], [20, 18, 22], [40, 16, 24], [60, 18, 22]],
      HAIRLINE = [[0, 19, 20], [20, 19, 20], [40, 19, 21], [60, 19, 20]],
      WEDGE = [[0, 18, 22], [20, 18, 22], [40, 2, 38], [60, 2, 38]];

tape('Label naive area method places label at the center of the thickest slice', t => {
  // naive placement ignores whether the label fits inside the area
  let [d] = runLabel([['Area', areaGroup(THIN)]], {size: SIZE, method: 'naive'});
  t.equal(d.opacity, 1);
  t.equal(d.x, 40);
  t.equal(d.y, 20);
  t.equal(d.align, 'center');
  t.equal(d.baseline, 'middle');

  // horizontal area: thickness is measured along x
  [d] = runLabel(
    [['Area', areaGroup([[10, 0, 20], [30, 0, 50], [50, 0, 30]], 'horizontal')]],
    {size: [60, 60], method: 'naive'}
  );
  t.equal(d.opacity, 1);
  t.equal(d.x, 25);
  t.equal(d.y, 30);
  t.end();
});

tape('Label naive area method aligns labels to stay inside the view edges', t => {
  const topLeft = areaGroup([[0, 0, 8], [30, 10, 12], [60, 20, 22]]),
        bottomRight = areaGroup([[0, 10, 12], [30, 20, 22], [60, 32, 40]]);
  const [a, b] = runLabel(
    [['Area', topLeft], ['Other', bottomRight]],
    {size: SIZE, method: 'naive'}
  );

  t.equal(a.opacity, 1);
  t.equal(a.x, 0);
  t.equal(a.y, 4);
  t.equal(a.align, 'left');
  t.equal(a.baseline, 'top');

  t.equal(b.opacity, 1);
  t.equal(b.x, 60);
  t.equal(b.y, 36);
  t.equal(b.align, 'right');
  t.equal(b.baseline, 'bottom');
  t.end();
});

['reduced-search', 'floodfill'].forEach(method => {
  tape(`Label ${method} area method places label inside the roomy part of an area`, t => {
    const [d] = runLabel([['Area', areaGroup(WEDGE)]], {size: SIZE, method});
    t.equal(d.opacity, 1);
    t.equal(d.align, 'center');
    t.equal(d.baseline, 'middle');
    // the label does not fit where the wedge is 4px thick (x <= 20)
    boxWithin(t, labelBox(d), 20, 2, 60, 38, method);
    t.end();
  });

  tape(`Label ${method} area method handles horizontal and downward areas`, t => {
    // horizontal area extending right from a baseline at x = 0 (x > x2)
    let [d] = runLabel(
      [['Area', areaGroup([[0, 55, 0], [20, 55, 0], [40, 55, 0], [60, 55, 0]], 'horizontal')]],
      {size: [60, 60], method}
    );
    t.equal(d.opacity, 1);
    boxWithin(t, labelBox(d), 0, 0, 55, 60, `${method} horizontal`);

    // vertical area hanging below a baseline at y = 5 (y > y2)
    [d] = runLabel(
      [['Area', areaGroup([[0, 35, 5], [20, 35, 5], [40, 35, 5], [60, 35, 5]])]],
      {size: SIZE, method}
    );
    t.equal(d.opacity, 1);
    boxWithin(t, labelBox(d), 0, 5, 60, 35, `${method} downward`);
    t.end();
  });

  tape(`Label ${method} area method hides label that does not fit inside the area`, t => {
    const [d] = runLabel([['Area', areaGroup(THIN)]], {size: SIZE, method});
    t.equal(d.opacity, 0);
    t.end();
  });

  tape(`Label ${method} area method shows labels in small areas when not avoiding the base mark`, t => {
    // label is taller than the area but may overlap its outline
    let [d] = runLabel(
      [['Area', areaGroup(THIN)]],
      {size: SIZE, method, avoidBaseMark: false}
    );
    t.equal(d.opacity, 1);
    // centered on the area: within its y-extent (16-24), padded by half the label height
    boxWithin(t, labelBox(d), 0, 16 - d.fontSize / 2, 60, 24 + d.fontSize / 2, `${method} thin`);
    t.equal(d.align, 'center');
    t.equal(d.baseline, 'middle');

    // area is covered entirely by its outline: fall back to the thickest slice
    [d] = runLabel(
      [['Area', areaGroup(HAIRLINE)]],
      {size: SIZE, method, avoidBaseMark: false}
    );
    t.equal(d.opacity, 1);
    t.equal(d.x, 40);
    t.equal(d.y, 20);
    t.equal(d.align, 'center');
    t.equal(d.baseline, 'middle');

    // the same hairline area hides its label when avoiding the base mark
    [d] = runLabel([['Area', areaGroup(HAIRLINE)]], {size: SIZE, method});
    t.equal(d.opacity, 0);
    t.end();
  });

  tape(`Label ${method} area method avoids other marks`, t => {
    // left part of the band is covered by another mark
    let [d] = runLabel(
      [['Area', areaGroup(BAND)]], {size: SIZE, method}, [rectItems(0, 0, 25, 40)]
    );
    t.equal(d.opacity, 1);
    boxWithin(t, labelBox(d), 25, 5, 60, 35, `${method} left covered`);

    // top part of the band is covered by another mark
    [d] = runLabel(
      [['Area', areaGroup(BAND)]], {size: SIZE, method}, [rectItems(0, 0, 60, 17)]
    );
    t.equal(d.opacity, 1);
    boxWithin(t, labelBox(d), 0, 17, 60, 35, `${method} top covered`);

    // whole band is covered by another mark
    [d] = runLabel(
      [['Area', areaGroup(BAND)]], {size: SIZE, method}, [rectItems(0, 0, 60, 40)]
    );
    t.equal(d.opacity, 0);
    t.end();
  });

  tape(`Label ${method} area method labels each band of a stacked area`, t => {
    const upper = areaGroup([[0, 5, 30], [30, 5, 30], [60, 5, 30]]),
          lower = areaGroup([[0, 30, 55], [30, 30, 55], [60, 30, 55]]);
    const [a, b] = runLabel(
      [['Upper', upper], ['Lower', lower]],
      {size: [60, 60], method}
    );
    t.equal(a.opacity, 1);
    t.equal(b.opacity, 1);
    boxWithin(t, labelBox(a), 0, 5, 60, 30, `${method} upper`);
    boxWithin(t, labelBox(b), 0, 30, 60, 55, `${method} lower`);
    t.end();
  });
});

tape('Label reduced-search area method avoids previously placed labels', t => {
  const band = [[0, 5, 55], [20, 5, 55], [40, 5, 55], [60, 5, 55]];
  const [a, b] = runLabel(
    [['Area', areaGroup(band)], ['Other', areaGroup(band)]],
    {size: [60, 60], method: 'reduced-search'}
  );
  t.equal(a.opacity, 1);
  t.equal(b.opacity, 1);
  const ba = labelBox(a),
        bb = labelBox(b);
  t.ok(
    ba.x2 <= bb.x1 || bb.x2 <= ba.x1 || ba.y2 <= bb.y1 || bb.y2 <= ba.y1,
    'label boxes do not overlap'
  );
  t.end();
});

// Known bug: floodfill shares its visited-pixel bitmap across labels, so later labels in an already-searched area are hidden. Remove {todo: true} once fixed.
tape('Label floodfill area method avoids previously placed labels', {todo: true}, t => {
  const band = [[0, 5, 55], [20, 5, 55], [40, 5, 55], [60, 5, 55]];
  const [a, b] = runLabel(
    [['Area', areaGroup(band)], ['Other', areaGroup(band)]],
    {size: [60, 60], method: 'floodfill'}
  );
  t.equal(a.opacity, 1);
  t.equal(b.opacity, 1);
  const ba = labelBox(a),
        bb = labelBox(b);
  t.ok(
    ba.x2 <= bb.x1 || bb.x2 <= ba.x1 || ba.y2 <= bb.y1 || bb.y2 <= ba.y1,
    'label boxes do not overlap'
  );
  t.end();
});
