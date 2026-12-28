---
layout: transform
title: SankeyLinks Transform
permalink: /docs/transforms/sankeylinks/index.html
---

The **sankeylinks** transform {% include tag ver="6.5" %} computes the positions of the links of a [Sankey diagram](https://en.wikipedia.org/wiki/Sankey_diagram). The input data objects are the links. The positions of the nodes must come from the [sankey](../sankey) transform, which includes an example of both transforms.

## Transform Parameters

The `id`, `source`, `target` and `value` parameters must be the same as for the `sankey` transform. Vega does not check this, but it logs a warning if no link has a positive value.

| Property            | Type                           | Description   |
| :------------------ | :----------------------------: | :------------ |
| nodes               | {% include type t="Data" %}    | {% include required %} The name of the data set with the output of the `sankey` transform. It must come before the link data set in the specification.|
| id                  | {% include type t="Field" %}   | {% include required %} The node field with the unique key of the node.|
| source              | {% include type t="Field" %}   | The link field with the key of the source node (default `"source"`).|
| target              | {% include type t="Field" %}   | The link field with the key of the target node (default `"target"`).|
| value               | {% include type t="Field" %}   | The link field with the size of the flow (default `"value"`).|

## Usage

The `sankey` transform reads the links and `sankeylinks` reads the nodes. Use a second data set with the same source for the positions of the links:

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
      "source": "flows",
      "transform": [
        {
          "type": "sankeylinks",
          "nodes": "nodes",
          "id": "name"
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

A path mark can use these fields with the [linkpath](../linkpath) transform. Set the `strokeWidth` of the mark to `width`:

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
