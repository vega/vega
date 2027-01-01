---
layout: example
title: Sankey Diagram Example
permalink: /examples/sankey/index.html
spec: sankey
image: /examples/img/sankey.png
---

A Sankey diagram shows flows between groups as bands whose widths are proportional to the quantities they carry. Here the bands connect the regions where ospreys were tagged to their locations the following January. Hover over a region to highlight its bands or use the checkbox to include birds without a usable January location.

The [data preparation script](../../data/prepare/osprey-migration.js) groups the tracking records by region. Vega places the bands with [stack](../../docs/transforms/stack) and draws them with [linkpath](../../docs/transforms/linkpath).

Tracking data from [Martell and Douglas (2019), Movebank Data Repository](https://datarepository.movebank.org/handle/10255/move.736) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

{% include example spec=page.spec %}
