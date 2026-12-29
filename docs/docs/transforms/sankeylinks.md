---
layout: transform
title: SankeyLinks Transform
permalink: /docs/transforms/sankeylinks/index.html
---

The **sankeylinks** transform {% include tag ver="6.5" %} generates a new stream of data objects for the links of a [Sankey diagram](https://en.wikipedia.org/wiki/Sankey_diagram). This transform must occur downstream of the [sankey](../sankey) transform, which includes an example of both transforms. It reads the output of only one `sankey` transform. For two layouts, use one `sankeylinks` transform for each, and merge the links after that. Each generated object has all the fields of its input link, the position and the width of the link.

## Transform Parameters

| Property            | Type                           | Description   |
| :------------------ | :----------------------------: | :------------ |
| as                  | {% include type t="String[]" %}| The output fields for the start, the end and the width of the link. The default is `["x0", "y0", "x1", "y1", "width"]`.|

## Usage

This example computes the layout with a `sankey` transform, then generates the links using `sankeylinks`:

```json
{
  "data": [
    {
      "name": "flows",
      "url": "flows.csv"
    },
    {
      "name": "nodes",
      "url": "nodes.csv",
      "transform": [
        {
          "type": "sankey",
          "links": "flows",
          "id": "name",
          "size": [{"signal": "width"}, {"signal": "height"}]
        }
      ]
    },
    {
      "name": "links",
      "source": "nodes",
      "transform": [
        {
          "type": "sankeylinks"
        }
      ]
    }
  ]
}
```

The transform writes these fields to each link:

- `x0`, `y0`: The start of the link at the source node, in the middle of the link width.
- `x1`, `y1`: The end of the link at the target node, in the middle of the link width.
- `width`: The width of the link.

The place of a filter controls its result:

- A filter on `flows` removes the link from the layout, so the nodes and the other links move.
- A filter on `links`, after `sankeylinks`, only hides the link. The nodes and the other links stay in their positions.
- A filter on `nodes`, after `sankey`, also hides the links of the hidden node.

An update of the flows can change the order of the generated objects. If the order is important, add a [collect](../collect) transform with a `sort` parameter.

Put all other transforms of the nodes in the node data set. A transform that changes the nodes in the link data set, before `sankeylinks`, causes an error.

A path mark can use these fields with the [linkpath](../linkpath) transform:

```json
{
  "type": "linkpath",
  "orient": "horizontal",
  "shape": "diagonal",
  "sourceX": "datum.x0",
  "sourceY": "datum.y0",
  "targetX": "datum.x1",
  "targetY": "datum.y1"
}
```

Set the `strokeWidth` of the mark to `width` and its `strokeJoin` to `bevel`. With the default join, Vega keeps a large empty space around wide links.
