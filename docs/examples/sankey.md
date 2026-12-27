---
layout: example
title: Sankey Diagram Example
permalink: /examples/sankey/index.html
spec: sankey
image: /examples/img/sankey.png
---

A Sankey diagram shows how quantities flow between groups. This example connects the regions where 25 ospreys were tagged to their observed locations the following January; link widths represent the number of birds. Hover over a group to highlight its flows, or over a link to see its count. The [stack](../../docs/transforms/stack) and [linkpath](../../docs/transforms/linkpath) transforms position and draw the flows.

The data are derived from [Martell and Douglas’s osprey tracking data (2019)](https://datarepository.movebank.org/handle/10255/move.736), published by the Movebank Data Repository under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). For birds tagged from April through September 1995–2001, the example uses the median coordinates of valid positions on at least three days in the following January, grouped into regions using a low-resolution world map. Each bird is counted once, at its first qualifying location; points outside the mapped regions are excluded. Tracking coverage varies and some data are missing, so this subset is not a representative estimate of migration routes or wintering populations. The derivation is available in `scripts/osprey-migration.js`.

{% include example spec=page.spec %}
