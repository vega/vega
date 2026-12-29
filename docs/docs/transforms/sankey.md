---
layout: transform
title: Sankey Transform
permalink: /docs/transforms/sankey/index.html
---

The **sankey** transform {% include tag ver="6.5" %} computes the positions of the nodes of a [Sankey diagram](https://en.wikipedia.org/wiki/Sankey_diagram), which shows flows between nodes. The size of a node is proportional to the larger of its total incoming flow and its total outgoing flow. The input data objects are the nodes. Use the [sankeylinks](../sankeylinks) transform downstream to generate the links with their positions.

The layout is a port of the [d3-sankey library](https://github.com/d3/d3-sankey). A link to a node that does not exist causes an error. The layout does not follow a link that closes a cycle, and it logs a warning. The link still counts in the `total` of its two nodes, and it can change their column if `align` is `justify` or `center`.

## Example

{% include embed spec="sankey" %}

## Transform Parameters

| Property            | Type                           | Description   |
| :------------------ | :----------------------------: | :------------ |
| links               | {% include type t="Data" %}    | {% include required %} The name of the data set with the links. It must come before the node data set in the specification. The transform does not change it.|
| id                  | {% include type t="Field" %}   | {% include required %} The node field with the unique key of the node.|
| source              | {% include type t="Field" %}   | The link field with the key of the source node (default `"source"`).|
| target              | {% include type t="Field" %}   | The link field with the key of the target node (default `"target"`).|
| value               | {% include type t="Field" %}   | The link field with the size of the flow (default `"value"`).|
| size                | {% include type t="Number[]" %}| {% include required %} The size of the layout, provided as a [width, height] array.|
| nodeWidth           | {% include type t="Number" %}  | The width of a node (default `20`).|
| nodePadding         | {% include type t="Number" %}  | The vertical space between the nodes of a column (default `10`). The space is smaller if the layout is not high enough.|
| align               | {% include type t="String" %}  | The method that selects the column of a node. One of `justify` (the default), `left`, `right`, or `center`.|
| iterations          | {% include type t="Number" %}  | The number of relaxation passes that move the nodes closer to their neighbors (default `6`).|
| sort                | {% include type t="Compare" %} | A comparator that sets the order of the nodes in a column. If unspecified, the layout selects the order.|
| as                  | {% include type t="String[]" %}| The output fields for the positions and the total flow of the node. The default is `["x0", "y0", "x1", "y1", "total"]`. The names must be different from the `id` field and from the `sort` fields, but `sort` can use the total. If the field is nested, such as `total.key`, or has a dot in its name, the part before the dot must also be different.|

## Usage

```json
{
  "type": "sankey",
  "links": "flows",
  "id": "name",
  "size": [{"signal": "width"}, {"signal": "height"}]
}
```

Computes a Sankey layout for a node data set using the full width and height of the view. The links come from the data set `flows`, whose `source` and `target` fields contain the `name` of a node.

The transform writes these fields to each node:

- `x0`, `y0`, `x1`, `y1`: The left, top, right and bottom coordinates of the node.
- `total`: The larger of the total incoming flow and the total outgoing flow.
