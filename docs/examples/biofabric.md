---
layout: example
title: BioFabric Example
permalink: /examples/biofabric/index.html
spec: biofabric
image: /examples/img/biofabric.png
---

A [BioFabric diagram](https://biofabric.systemsbiology.net/) represents network nodes as horizontal lines and edges as vertical lines. This example shows character co-occurrences in Victor Hugo's *Les Misérables*, with nodes ordered by a breadth-first traversal starting at Valjean and edges ordered by their endpoints. Edge colors indicate the group of the upper endpoint; hover over an edge for its characters and co-occurrence count.

Use the slider to reveal or remove edges, or select **Animate** to add six edges every 300 milliseconds. Turn off animation to pause and explore the diagram. Node lines and their tooltips reflect only the edges currently shown.

{% include example spec=page.spec %}
