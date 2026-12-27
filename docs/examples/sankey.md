---
layout: example
title: Sankey Diagram Example
permalink: /examples/sankey/index.html
spec: sankey
image: /examples/img/sankey.png
---

A Sankey diagram shows flows between groups. This example connects ospreys' tagging regions to their recorded locations the following January. The width of each link shows the number of birds. Hover over a group to highlight its links. Hover over a link to see its count. Use the checkbox to include birds without a usable location. The [stack](../../docs/transforms/stack) and [linkpath](../../docs/transforms/linkpath) transforms position and draw the flows.

The tracking data come from [Martell and Douglas (2019)](https://datarepository.movebank.org/handle/10255/move.736). The Movebank Data Repository published them under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The example selects 106 birds tagged between April and September in 1995–2001. Of those, 47 have at least one valid position in the following January. Only 27 have positions on at least three days. The example uses their median coordinates and a low-resolution world map to assign locations to regions. Twenty-five fall within the mapped regions.

Each bird appears once using its earliest qualifying location. The checkbox adds the other 81 birds under “No usable location.” This group includes birds with too few positions and birds whose median coordinates fall outside the mapped regions. Their tagging region comes from their first eligible deployment. Some source records were lost in late 1998 and early 1999. These observations do not represent all migration routes or wintering populations. See the [script that prepares the data](../../data/prepare/osprey-migration.js).

{% include example spec=page.spec %}
