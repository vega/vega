import tape from 'tape';
import vm from 'node:vm';
import * as vega from 'vega';
import {expressionInterpreter} from '../index.js';

const gridData = [{width: 2, height: 2, values: [0, 1, 1, 0]}];

async function runSpec(spec, ast, renderSvg = false) {
  const errors = [];
  const runtime = vega.parse(spec, null, ast ? {ast: true} : undefined);
  const view = new vega.View(runtime, {
    renderer: 'none',
    expr: ast ? expressionInterpreter : undefined,
    logger: vega.logger(vega.Error, null, (m, l, a) => errors.push(a.map(String).join(' ')))
  });
  try {
    const svg = renderSvg ? await view.toSVG() : null;
    if (!renderSvg) await view.runAsync();
    return {errors, svg};
  } finally {
    view.finalize();
  }
}

const withSignal = (val, extra) => ({
  signals: [{name: 'env', value: {v: val}}, {name: 'ref', update: 'env.v'}],
  ...extra
});

for (const [mode, ast] of [['codegen', false], ['interpreter', true]]) {
  tape(`${mode} rejects unbranded function and invalid-shape signal transform params`, async t => {
    let calls = 0;
    const cb = () => (++calls, 1);
    const arrCb = () => (++calls, []);

    const cases = [
      ['isocontour.scale', /Invalid function parameter value: isocontour\.scale/, false, withSignal(cb, {
        data: [{name: 'g', values: gridData, transform: [{type: 'isocontour', scale: {signal: 'ref'}}]}]
      })],
      ['force.nbody.strength', /Invalid function parameter value: params\.strength/, false, withSignal(cb, {
        data: [{name: 'n', values: [{id: 1}, {id: 2}], transform: [{type: 'force', static: true, iterations: 1, forces: [{force: 'nbody', strength: {signal: 'ref'}}]}]}]
      })],
      ['wordcloud.spiral', /Invalid function parameter value: wordcloud\.spiral/, false, withSignal(cb, {
        data: [{name: 'w', values: [{text: 'alpha'}], transform: [{type: 'wordcloud', size: [100, 100], text: 'text', spiral: {signal: 'ref'}}]}]
      })],
      ['geoshape.pointRadius', /Invalid function parameter value: geoshape\.pointRadius/, true, withSignal(cb, {
        width: 50, height: 50,
        projections: [{name: 'p', type: 'mercator'}],
        data: [{name: 'pts', values: [{type: 'Feature', geometry: {type: 'Point', coordinates: [0, 0]}}], transform: [{type: 'geoshape', projection: 'p', field: null, pointRadius: {signal: 'ref'}}]}],
        marks: [{type: 'shape', from: {data: 'pts'}, encode: {update: {shape: {field: 'shape'}}}}]
      })],
      ['isocontour grid.scale tuple', /Invalid grid transform parameter/, false, {
        signals: [{name: 'env', value: {cb}}],
        data: [{name: 'g', values: gridData, transform: [{type: 'formula', as: 'scale', expr: 'env.cb'}, {type: 'isocontour'}]}]
      }],
      ['quantile.probs object', /Invalid parameter value: quantile\.probs/, false, withSignal({map: () => (++calls, [0.5])}, {
        data: [{name: 'd', values: [{x: 1}, {x: 2}, {x: 3}], transform: [{type: 'quantile', field: 'x', probs: {signal: 'ref'}}]}]
      })],
      ['impute.keyvals object', /Invalid parameter value: impute\.keyvals/, false, withSignal({slice: arrCb}, {
        data: [{name: 'd', values: [{k: 1, v: 10}], transform: [{type: 'impute', key: 'k', field: 'v', keyvals: {signal: 'ref'}}]}]
      })],
      ['axis.values object', /Axis values must be an array/, true, withSignal({map: arrCb}, {
        width: 50, height: 50,
        scales: [{name: 'x', type: 'linear', domain: [0, 10], range: 'width'}],
        axes: [{scale: 'x', orient: 'bottom', values: {signal: 'ref'}}]
      })],
      ['legend.values object', /Legend values must be an array/, true, withSignal({map: arrCb, slice: arrCb}, {
        width: 50, height: 50,
        scales: [{name: 'c', type: 'linear', domain: [0, 10], range: ['#000', '#fff']}],
        legends: [{fill: 'c', values: {signal: 'ref'}}]
      })],
      ['axis.tickCount object', /Invalid tick count specifier/, true, withSignal({interval: {range: arrCb}}, {
        width: 50, height: 50,
        scales: [{name: 'x', type: 'time', domain: [1700000000000, 1705000000000], range: 'width'}],
        axes: [{scale: 'x', orient: 'bottom', tickCount: {signal: 'ref'}}]
      })],
      ['legend.tickCount object', /Invalid tick count specifier/, true, withSignal({interval: {range: arrCb}}, {
        width: 50, height: 50,
        scales: [{name: 'c', type: 'time', domain: [1700000000000, 1705000000000], range: ['#000', '#fff']}],
        legends: [{fill: 'c', tickCount: {signal: 'ref'}}]
      })],
      ['scale.nice object', /Invalid tick count specifier/, false, withSignal({interval: {floor: cb, ceil: cb, offset: cb}}, {
        scales: [{name: 'x', type: 'time', domain: [1700000000000, 1705000000000], range: [0, 100], nice: {signal: 'ref'}}]
      })],
      ['scale.exponent object', /Invalid scale parameter value: exponent/, false, withSignal({valueOf: cb}, {
        scales: [{name: 'x', type: 'pow', domain: [0, 10], range: [0, 100], exponent: {signal: 'ref'}}]
      })],
      ['density.kde.from object', /Distribution from must be an array/, false, withSignal({map: arrCb}, {
        data: [{name: 'd', transform: [{type: 'density', extent: [0, 10], distribution: {function: 'kde', field: 'x', from: {signal: 'ref'}}}]}]
      })],
      ['load.values object', /Loaded data must be an array/, false, withSignal({forEach: arrCb}, {
        data: [{name: 'd', values: {signal: 'ref'}}]
      })],
      ['load.url object', /Load url must be a string/, false, withSignal({replace: () => (++calls, '')}, {
        data: [{name: 'd', url: {signal: 'ref'}}]
      })],
      ['load.format.parse object', /Illegal format pattern/, false, withSignal({type: 'json', parse: {a: {startsWith: () => (++calls, false)}}}, {
        data: [{name: 'd', values: [{a: '1'}], format: {signal: 'ref'}}]
      })],
      ['load.format.delimiter object', /Format delimiter must be a string/, false, withSignal({type: 'dsv', delimiter: {charCodeAt: cb}}, {
        data: [{name: 'd', values: 'a,b\n1,2', format: {signal: 'ref'}}]
      })],
      ['load.format.property object', /Format property must be a string/, false, withSignal({type: 'json', property: {toString: () => (++calls, 'a')}}, {
        data: [{name: 'd', values: [{a: 1}], format: {signal: 'ref'}}]
      })],
      ['resolvefilter.filter object', /ResolveFilter filter must be a CrossFilter bitmap/, false, withSignal({mask: 1, data: arrCb, curr: arrCb, prev: arrCb}, {
        data: [{name: 'd', values: [{x: 1}], transform: [{type: 'resolvefilter', ignore: 0, filter: {signal: 'ref'}}]}]
      })],
      ['projection.type object', /Projection type must be a string/, false, withSignal({toLowerCase: () => (++calls, 'mercator')}, {
        projections: [{name: 'p', type: {signal: 'ref'}}]
      })],
      ['countpattern tuple object', null, false, {
        signals: [{name: 'env', value: {obj: {match: () => (++calls, ['x']), toLowerCase: () => (++calls, 'x')}}}],
        data: [{name: 'd', values: [{i: 1}], transform: [{type: 'formula', as: 't', expr: 'env.obj'}, {type: 'countpattern', field: 't', case: 'lower'}]}]
      }],
      ['countpattern.pattern object', /Invalid parameter value: countpattern\.pattern/, false, withSignal({toString: () => (++calls, 'a')}, {
        data: [{name: 'd', values: [{t: 'alpha'}], transform: [{type: 'countpattern', field: 't', pattern: {signal: 'ref'}}]}]
      })],
      ['load.values copy:true toJSON', null, false, withSignal([{a: 1, toJSON: cb}], {
        data: [{name: 'd', values: {signal: 'ref'}, format: {type: 'json', copy: true}}]
      })],
      ['load.values parse:auto columns.reduce', /Loaded data must be an array/, false, withSignal({length: 1, columns: {reduce: arrCb}}, {
        data: [{name: 'd', values: {signal: 'ref'}, format: {type: 'json', parse: 'auto'}}]
      })],
      ['load.values topojson geometries.map', /Invalid TopoJSON geometries/, false, withSignal({type: 'Topology', arcs: [], objects: {x: {type: 'GeometryCollection', geometries: {map: arrCb, forEach: arrCb}}}}, {
        data: [{name: 'd', values: {signal: 'ref'}, format: {type: 'topojson', feature: 'x'}}]
      })],
      ['load.values topojson arcs.forEach', /Invalid TopoJSON arcs/, false, withSignal({type: 'Topology', arcs: [[0, 0]], objects: {x: {type: 'Polygon', arcs: {map: arrCb, forEach: arrCb}}}}, {
        data: [{name: 'd', values: {signal: 'ref'}, format: {type: 'topojson', mesh: 'x'}}]
      })],
      ['axis.tickMinStep object', /Invalid tick minimum step/, true, withSignal({valueOf: cb}, {
        width: 50, height: 50,
        scales: [{name: 'x', type: 'linear', domain: [0, 10], range: 'width'}],
        axes: [{scale: 'x', orient: 'bottom', tickCount: 10, tickMinStep: {signal: 'ref'}}]
      })],
      ['heatmap.color signal object', /Invalid parameter value: heatmap\.color/, false, withSignal({toString: () => (++calls, '#f00')}, {
        data: [{name: 'g', values: gridData, transform: [{type: 'heatmap', color: {signal: 'ref'}}]}]
      })],
      ['heatmap.color expr object', /Invalid heatmap color value/, false, {
        signals: [{name: 'env', value: {obj: {toString: () => (++calls, '#f00')}}}],
        data: [{name: 'g', values: gridData, transform: [{type: 'heatmap', color: {expr: 'env.obj'}}]}]
      }],
      ['heatmap.opacity expr object', /Invalid heatmap opacity value/, false, {
        signals: [{name: 'env', value: {obj: {valueOf: cb}}}],
        data: [{name: 'g', values: gridData, transform: [{type: 'heatmap', opacity: {expr: 'env.obj'}}]}]
      }],
      ['load.values topojson topology.arcs[0].forEach', /Invalid TopoJSON arcs/, false, withSignal({type: 'Topology', transform: {scale: [1, 1], translate: [0, 0]}, arcs: [{length: 2, 0: [0, 0], 1: [1, 1], forEach: arrCb}, [[1, 1], [2, 2]]], objects: {x: {type: 'LineString', arcs: [0, 1]}}}, {
        data: [{name: 'd', values: {signal: 'ref'}, format: {type: 'topojson', mesh: 'x'}}]
      })]
    ];

    for (const [label, pattern, svg, spec] of cases) {
      const {errors} = await runSpec(spec, ast, svg);
      t.equal(calls, 0, `${label}: callback not called`);
      if (pattern) t.ok(errors.some(e => pattern.test(e)), `${label}: logged error`);
    }
    t.end();
  });

  tape(`${mode} preserves union, cross-realm Date, CrossFilter, and static params`, async t => {
    const crossRealmDates = vm.runInNewContext('[new Date(1700000000000), new Date(1705000000000)]');

    const {errors, svg} = await runSpec({
      width: 100, height: 50,
      // Initial value: signals exercise synchronous parseOperatorParameters() -> marshall()
      signals: [
        {name: 'charge', value: -10},
        {name: 'impVal', value: {tag: 'ok'}},
        {name: 'isoScale', value: [2, 3]},
        {name: 'lblOffset', value: 5},
        {name: 'lblAnchor', value: 'top'},
        {name: 'tuUnit', value: 'year'},
        {name: 'tuExtent', value: crossRealmDates},
        {name: 'wcWeight', value: 700}
      ],
      scales: [
        {name: 'c', type: 'linear', domain: [0, 1], range: ['#000', '#fff']},
        {name: 'x', type: 'time', domain: {data: 't', field: 'unit0'}, range: 'width'}
      ],
      axes: [{scale: 'x', orient: 'bottom', tickCount: {signal: 'tbin'}}],
      data: [
        {
          name: 'grid', values: [{width: 2, height: 2, values: [0, 1, 1, 0], scale: 2}],
          transform: [
            {type: 'heatmap', color: {expr: "scale('c', datum.$value)"}, opacity: 1},
            {type: 'isocontour', scale: {signal: 'isoScale'}, levels: 2}
          ]
        },
        {
          name: 'gridStatic', values: gridData,
          transform: [{type: 'isocontour', scale: 2, levels: 2}]
        },
        {
          name: 'nodes', values: [{id: 1}, {id: 2}],
          transform: [{type: 'force', static: true, iterations: 1, forces: [{force: 'nbody', strength: {signal: 'charge'}}]}]
        },
        {
          name: 'imp', values: [{k: 1, v: 10}],
          transform: [{type: 'impute', key: 'k', field: 'v', keyvals: [1, 2], value: {signal: 'impVal'}}]
        },
        {
          name: 't', values: [{d: 1700000000000}, {d: 1705000000000}],
          transform: [{type: 'timeunit', field: 'd', units: {signal: 'tuUnit'}, extent: {signal: 'tuExtent'}, signal: 'tbin'}]
        },
        {
          name: 'words', values: [{text: 'alpha'}],
          transform: [{type: 'wordcloud', size: [50, 50], text: 'text', fontWeight: {signal: 'wcWeight'}}]
        },
        {
          name: 'cf', values: [{a: 1}, {a: 5}, {a: 9}],
          transform: [{type: 'crossfilter', fields: ['a'], query: [[0, 6]], signal: 'cfBits'}]
        },
        {
          name: 'cfOut', source: 'cf',
          transform: [{type: 'resolvefilter', ignore: 0, filter: {signal: 'cfBits'}}]
        }
      ],
      marks: [
        {
          type: 'text',
          from: {data: 'nodes'},
          encode: {enter: {x: {value: 10}, y: {value: 10}, text: {value: 'a'}}},
          transform: [
            {type: 'label', size: [50, 50], offset: {signal: 'lblOffset'}, anchor: {signal: 'lblAnchor'}},
            {type: 'label', size: [50, 50], offset: [1, 2]}
          ]
        }
      ]
    }, ast, true);

    t.equal(errors.length, 0, 'legitimate controls ran cleanly');
    t.ok(/role-axis-label[\s\S]*?<text\b[^>]*>[^<]+<\/text>/.test(svg), 'TimeUnit tickCount renders axis tick labels');
    t.end();
  });

  tape(`${mode} preserves bound-string numbers, Date extents, null tickCount intervals, and RegExp patterns`, async t => {
    const {errors, svg} = await runSpec({
      width: 150, height: 50,
      signals: [
        {name: 'stepStr', value: '5'},
        {name: 'maxbinsStr', value: '20'},
        {name: 'iv', value: null},
        {name: 'pat', update: "regexp('[a-z]+')"}
      ],
      scales: [
        {name: 'x', type: 'time', domain: {data: 'ts', field: 'd'}, range: 'width'}
      ],
      axes: [
        {scale: 'x', orient: 'bottom', tickCount: {signal: '{interval: iv, step: 2}'}}
      ],
      data: [
        {
          name: 'binned', values: [{v: 1}, {v: 8}, {v: 14}],
          transform: [{type: 'bin', field: 'v', extent: [0, 20], step: {signal: 'stepStr'}, maxbins: {signal: 'maxbinsStr'}}]
        },
        {
          name: 'ts',
          values: [{d: 1700000000000, y: 1}, {d: 1705000000000, y: 3}]
        },
        {
          name: 'reg', source: 'ts',
          transform: [{type: 'regression', x: 'd', y: 'y', extent: {signal: "domain('x')"}}]
        },
        {
          name: 'words',
          values: [{text: 'alpha beta alpha'}],
          transform: [{type: 'countpattern', field: 'text', pattern: {signal: 'pat'}}]
        }
      ]
    }, ast, true);

    t.equal(errors.length, 0, 'all 6.4.5 compatibility controls ran cleanly');
    t.ok(/role-axis-label[\s\S]*?<text\b[^>]*>[^<]+<\/text>/.test(svg), 'null-interval tickCount renders axis tick labels');
    t.end();
  });

  tape(`${mode} preserves bound-string tickCount/nice steps, step-only specifiers, and heatmap color objects`, async t => {
    const timeDomain = [Date.UTC(2020, 0, 1), Date.UTC(2020, 11, 31)];
    const {errors, svg} = await runSpec({
      width: 200, height: 80,
      signals: [
        {name: 'st', value: '2'},
        {name: 'op', value: '0.5'}
      ],
      scales: [
        {name: 'x', type: 'time', domain: timeDomain, range: 'width', nice: {signal: "{interval: 'month', step: st}"}},
        {name: 'x2', type: 'time', domain: timeDomain, range: 'width', nice: {signal: '{step: 2}'}},
        {name: 'c', type: 'time', domain: timeDomain, range: ['#eee', '#333']}
      ],
      axes: [
        {scale: 'x', orient: 'bottom', tickCount: {signal: "{interval: 'month', step: st}"}},
        {scale: 'x2', orient: 'top', tickCount: {signal: '{step: 2}'}}
      ],
      legends: [
        {fill: 'c', tickCount: {signal: "{interval: 'month', step: st}"}}
      ],
      data: [
        {
          name: 'g1', values: gridData,
          transform: [{type: 'heatmap', color: {signal: 'rgb(255, 0, 0)'}, opacity: {signal: 'op'}}]
        },
        {
          name: 'g2', values: gridData,
          transform: [{type: 'heatmap', color: {signal: 'hsl(120, 0.5, 0.5)'}}]
        }
      ]
    }, ast, true);

    t.equal(errors.length, 0, 'tickCount, nice, and heatmap color controls ran cleanly');
    t.ok(/role-axis-label[\s\S]*?<text\b[^>]*>[^<]+<\/text>/.test(svg), 'bound-string and step-only tickCount render axis labels');
    t.end();
  });
}
