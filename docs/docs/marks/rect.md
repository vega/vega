---
layout: mark
title: Rect Mark
permalink: /docs/marks/rect/index.html
---

**Rect** marks are rectangles with a given position, width and height. Rect marks are useful in a wide variety of visualizations, including bar charts and timelines.

## Example

{% include embed spec="rect" %}

## Type-Specific Mark Properties

| Property                | Type                           | Description   |
| :---------------------- | :----------------------------: | :------------ |
| cornerRadius            | {% include type t="Number" %}  | The radius in pixels of rounded rectangle corners for all four corners (default `0`). |
| cornerRadiusTopLeft     | {% include type t="Number" %}  | The radius in pixels of a rounded rectangle corner for the top left corner. If specified, this property takes precedence over the _cornerRadius_ property. {% include tag ver="5.8" %} |
| cornerRadiusTopRight    | {% include type t="Number" %}  | The radius in pixels of a rounded rectangle corner for the top right corner. If specified, this property takes precedence over the _cornerRadius_ property. {% include tag ver="5.8" %} |
| cornerRadiusBottomLeft  | {% include type t="Number" %}  | The radius in pixels of a rounded rectangle corner for the bottom left corner. If specified, this property takes precedence over the _cornerRadius_ property. {% include tag ver="5.8" %} |
| cornerRadiusBottomRight | {% include type t="Number" %}  | The radius in pixels of a rounded rectangle corner for the bottom right corner. If specified, this property takes precedence over the _cornerRadius_ property. {% include tag ver="5.8" %} |
| pixelAlign              | {% include type t="Boolean" %} | If `true`, render unrounded, unstroked rects with crisp edges to avoid antialiasing seams between adjacent tiles (default `false`). Canvas aligns the edges to device pixels; SVG requests `crispEdges` based on the SVG's declared size. Rects smaller than one pixel in either dimension keep their usual antialiasing. This does not change layout or hit testing. Use only for tiles intended to touch, since snapping can hide narrow gaps. |

{% include properties.md %}
