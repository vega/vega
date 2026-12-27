---
layout: example
title: Sankey Diagram Example
permalink: /examples/sankey/index.html
spec: sankey
image: /examples/img/sankey.png
---

A Sankey diagram shows flows between groups. This example connects 25 ospreys' tagging regions to their recorded locations the following January. The width of each link shows the number of birds. Hover over a group to highlight its links. Hover over a link to see its count. The [stack](../../docs/transforms/stack) and [linkpath](../../docs/transforms/linkpath) transforms position and draw the flows.

The tracking data come from [Martell and Douglas (2019)](https://datarepository.movebank.org/handle/10255/move.736). The Movebank Data Repository published them under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The example covers birds tagged between April and September in 1995–2001. It uses valid positions from at least three days in the following January to calculate median coordinates. A low-resolution world map assigns those coordinates to regions. Each bird is counted once using its first qualifying January. Birds whose median coordinates fall outside the mapped regions are excluded. The records contain gaps and do not represent all migration routes or wintering populations. See `scripts/osprey-migration.js` for the data preparation.

{% include example spec=page.spec %}
