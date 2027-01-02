# vega-sankey

Sankey diagram layout transforms for Vega dataflows. The layout is a port of [d3-sankey](https://github.com/d3/d3-sankey).

This package provides two opt-in Vega data transforms:

- **Sankey** [&lt;&gt;](https://github.com/vega/vega/blob/main/packages/vega-sankey/src/Sankey.ts "Source")
- **SankeyLinks** [&lt;&gt;](https://github.com/vega/vega/blob/main/packages/vega-sankey/src/SankeyLinks.ts "Source")

## Registration

`vega-sankey` is not bundled in the default `vega` package or `vega-schema` yet. Register both transforms before parsing a specification:

```js
import {parse, transforms, View} from 'vega';
import * as sankey from 'vega-sankey';

Object.assign(transforms, sankey);
```

This also works with `vega/base` alongside the other transforms your specification uses. Register both transforms from the same instance of `vega-sankey`.

## Connecting nodes and links

Name the layout with the standard transform `signal` property on `sankey`, then pass that signal to `sankeylinks` via its required `layout` parameter:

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

### Parameters

`sankey`:
- `links` (required, data name): dataset of flow tuples.
- `id` (required, field): unique, non-null node identifier field.
- `size` (required, `[width, height]`): layout dimensions in pixels.
- `source`, `target`, `value` (optional, fields): flow field accessors (defaults `'source'`, `'target'`, `'value'`).
- `nodeWidth` (optional, number): width of each node rectangle (default `20`).
- `nodePadding` (optional, number): vertical gap between nodes in a column (default `10`).

`sankey` writes `x0`, `y0`, `x1`, `y1`, and `total` (the larger of incoming and outgoing flow) onto each node tuple.

`sankeylinks`:
- `layout` (required, signal reference): opaque handle published by `sankey`.

`sankeylinks` reads its input dataset as a node selection using the layout's `id` accessor. Copies, filtered views, and independent node-ID tables all work. Duplicate selection IDs count once and unknown IDs raise an error. Each input flow occurrence between two selected IDs emits a derived tuple carrying the original flow fields plus `x0`, `y0`, `x1`, `y1`, and `width`. Use `linkpath` to render curved paths.

## Using node metadata on edges

Flow fields (`source`, `target`, `value`, and any custom fields on `flows`) pass through `sankeylinks` directly. To encode node metadata (such as `total` or extra columns on `nodes`) on edges, follow `sankeylinks` with a `lookup` from `nodes`:

```json
{
  "name": "edges",
  "source": "nodes",
  "transform": [
    {"type": "sankeylinks", "layout": {"signal": "flowLayout"}},
    {
      "type": "lookup",
      "from": "nodes",
      "key": "id",
      "fields": ["source", "target"],
      "as": ["sourceNode", "targetNode"]
    }
  ]
}
```

Filter flows before `sankey` to recompute geometry. Filter the node selection or generated edges to hide links while keeping the layout fixed. Resizing the layout updates links even when an independent selection does not change.

If two overlapping flow branches can change independently, apply `{"type": "project"}` on one branch before merging them so an upstream collector does not remove both occurrences of a shared tuple when one branch drops it.

## Layout signals

The `sankey` signal value is an opaque, frozen handle. Each evaluation issues a fresh handle so Vega tracks dependencies by identity, while positioned flow geometry lives in a private `WeakMap`. Cloned, serialized, or foreign-instance handles are rejected. In the JavaScript dataflow API, pass the `Sankey` operator directly: `df.add(SankeyLinks, {pulse: selection, layout: layoutOperator})`.

## Geometry and numerical stability

The solver rescales finite flow weights by a power of two before positioning so coordinates and widths remain finite for subnormal weights and overflowing sums. `total` stays in input units; if it exceeds the JavaScript number range, Vega warns and `total` is `Infinity`. For cycles, Vega warns and draws back edges chosen by depth-first traversal in input node and flow order.
