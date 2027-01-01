---
layout: example
title: Force Directed Layout Example
permalink: /examples/force-directed-layout/index.html
spec: force-directed-layout
image: /examples/img/force-directed-layout.png
---

Network layout by [force-directed placement](https://en.wikipedia.org/wiki/Force-directed_graph_drawing). Uses Vega's [force](../../docs/transforms/force) transform to simulate physical forces such as charge repulsion and edge constraint. Drag nodes to reposition them.

Each link's source and target refer to the nodes' unique `index` values. If your links refer to positions in the node array instead, omit the link force's `id` parameter.

{% include example spec=page.spec %}
