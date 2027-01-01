---
layout: example
title: Wrapped Axis Labels Example
permalink: /examples/wrapped-axis-labels/index.html
spec: wrapped-axis-labels
image: /examples/img/wrapped-axis-labels.png
---

Long category labels are often hard to fit underneath bars. The `lineWrap` encoding of the axis label marks uses `labelLimit` to wrap labels across lines instead of truncating them. The limit is computed from the current band width. Change the chart width or toggle the checkbox to compare wrapping with standard truncation.

{% include example spec=page.spec %}
