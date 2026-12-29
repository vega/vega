# vega-sankey

Sankey diagram layout for Vega dataflows. The layout is a port of [d3-sankey](https://github.com/d3/d3-sankey).

This package provides the following Vega data transforms:

- **Sankey** [&lt;&gt;](https://github.com/vega/vega/blob/main/packages/vega-sankey/src/Sankey.ts "Source")
- **SankeyLinks** [&lt;&gt;](https://github.com/vega/vega/blob/main/packages/vega-sankey/src/SankeyLinks.ts "Source")

## Connecting nodes and links

Name the layout with the standard transform `signal` property. Pass that signal
to `sankeylinks` so Vega knows which layout to use and when to update it.

```json
{
  "data": [
    {"name": "flows", "values": [{"source": "a", "target": "b", "value": 5}]},
    {
      "name": "nodes",
      "values": [{"id": "a"}, {"id": "b"}],
      "transform": [
        {"type": "sankey", "signal": "flowLayout", "links": "flows", "id": "id", "size": [300, 100]}
      ]
    },
    {
      "name": "edges",
      "source": "nodes",
      "transform": [{"type": "sankeylinks", "layout": {"signal": "flowLayout"}}]
    }
  ]
}
```

`sankey` reads the node ID field, flow dataset and layout size. The default
flow fields are `source`, `target` and `value`. Each node needs a unique,
non-null ID. Nodes receive `x0`, `y0`, `x1`, `y1` and `total`, the larger of
incoming and outgoing flow.

`sankeylinks` uses the required `layout` signal to choose the geometry. Its
input rows select nodes by the same ID accessor. Copies and independent
selections work. Duplicate selection IDs count once and unknown IDs raise an
error. Each input flow occurrence between two selected IDs produces a derived
row with `x0`, `y0`, `x1`, `y1` and `width`. This includes parallel flows and
repeated rows from overlapping branches. Use `linkpath` to draw curved paths.
Use distinct, stable `as` names to avoid overwriting fields you need later.

Filter flows before layout to recompute the geometry. Filter the node selection
or generated edges to hide links while reserving their space. Resizing the
layout updates links even when an independent selection stays unchanged.

If two overlapping flow branches can change independently, use
`{"type":"project"}` on one branch before merging them. Otherwise an
upstream collector can remove both occurrences of a shared tuple when
only one branch drops it.

## Layout signals

The signal is an opaque, live reference. Each completed evaluation issues a
fresh handle, so Vega can propagate the dependency by identity. The package
keeps the index of positioned flows in a private WeakMap. The handle
exposes no query API or working graph. Holding a handle can keep its
indexed flows alive.

Register both transforms from the same instance of `vega-sankey`. Separate
copies work independently, but neither can resolve the other's handles.
Cloning or serializing a handle loses its identity. Save the specification
and data and rerun the layout to recreate it. In the JavaScript dataflow API,
use `df.add(SankeyLinks, {pulse: selection, layout: layoutOperator})`.

## Geometry and ordering

The solver rescales finite flow weights before positioning. For ordinary
pixel dimensions this keeps coordinates and widths finite even when weights
are subnormal or their sum overflows. Tiny flows can round to zero width.
`total` stays in input units. If it exceeds the JavaScript number range,
Vega warns and the total is `Infinity`. Rescale input values if totals must
also be finite.

Automatic ordering is a heuristic. Small numerical changes, including a
change of units, can change the order of near-tied rows. Use `sort` with a
stable tie-breaker to fix row order within columns. For cycles, Vega warns
and draws back edges chosen by depth-first traversal in input node and flow
order, before row sorting. Sorting does not change which edges close cycles.
