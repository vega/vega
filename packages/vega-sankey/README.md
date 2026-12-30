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

Each layout node needs a unique, non-null ID. The input to `sankeylinks`
selects nodes by the same ID accessor. Copies and overlapping selections work
as long as the IDs are preserved. Unknown IDs raise an error. A link appears
once when both endpoints are selected.

Filter `flows` to recompute the layout. Filter nodes before `sankeylinks` to
hide their incident links, or filter the generated edges to hide individual
links. Both selections preserve the original geometry.

For cycles, the layout warns and draws back edges using a depth-first traversal
in input node and flow order. The `sort` parameter controls row order within
columns and does not change which edges close cycles.
