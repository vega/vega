---
layout: example
title: Sankey Diagram Example
permalink: /examples/sankey/index.html
spec: sankey
image: /examples/img/sankey.png
---

Each band connects a tagging region on the left to a January location on the right. Wider bands represent more birds. The widest band in the default view shows that 13 ospreys tagged in the East were tracked in South America the following January. Hover over a region to highlight its bands or over a band to see the count.

The study records include 106 ospreys tagged from April through September during 1995–2001. Only 47 had a valid location the following January. Records for 27 birds covered at least three different days. The example uses the median latitude and longitude for each of those birds. Two points fall outside the regions on the low-resolution map. That leaves 25 birds in the default view.

Select the checkbox to see the other 81 birds under “No usable location.” Each bird counts once. A bird tagged more than once appears under the tagging region for its first mapped January location. Birds without a mapped location appear under their first tagging region. Some tracking records from late 1998 and early 1999 were lost. The counts describe the birds in this study.

The [data preparation script](../../data/prepare/osprey-migration.js) groups the tracking records by region. Vega places the bands with [stack](../../docs/transforms/stack) and draws them with [linkpath](../../docs/transforms/linkpath).

Tracking data from [Martell and Douglas (2019), Movebank Data Repository](https://datarepository.movebank.org/handle/10255/move.736) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

{% include example spec=page.spec %}
