# vega-pattern

Pattern fills for Vega. Provides the built-in [patterns](https://vega.github.io/vega/docs/types/#Pattern), and resolves a pattern value to the tile that the renderers of [vega-scenegraph](https://github.com/vega/vega/tree/main/packages/vega-scenegraph) draw.

## API Reference

<a name="isPattern" href="#isPattern">#</a>
<b>isPattern</b>(<i>value</i>)
[<>](https://github.com/vega/vega/blob/main/packages/vega-pattern/src/normalizer.ts "Source")

Returns `true` if the input *value* is a pattern fill, an object of the form `{pattern: {...}}`, and `false` otherwise.

<a name="normalizePatternSpec" href="#normalizePatternSpec">#</a>
<b>normalizePatternSpec</b>(<i>value</i>)
[<>](https://github.com/vega/vega/blob/main/packages/vega-pattern/src/normalizer.ts "Source")

Resolves a pattern fill *value* to an object that describes a pattern tile in full, with defaults applied and invalid properties replaced by their defaults. Returns `null` if the *value* is not a pattern fill or does not name a built-in pattern. The input *value* is not modified.

The returned object has the following properties:

- *shape*: The geometry of the tile, as an SVG path string in tile coordinates.
- *tileSize*: The width and height of the tile, before *scale* is applied.
- *fill*: The fill color of the geometry, or `undefined` if it is not filled.
- *stroke*: The stroke color of the geometry, or `undefined` if it is not stroked.
- *strokeWidth*: The stroke width of the geometry.
- *background*: The color to paint behind the geometry, or `undefined` for none.
- *repeat*: One of `true`, `false`, `"x"` or `"y"`.
- *origin*: One of `"view"` or `"mark"`.
- *scale*: The scale factor to apply to the tile, a positive number.
- *shapeRendering*: The shape-rendering hint for the geometry, if any.

```js
normalizePatternSpec({pattern: {name: 'circles', foreground: 'red'}});
// {shape: 'M 3.33 5 a ...', tileSize: 10, fill: 'red', origin: 'view', repeat: true, scale: 1}
```

<a name="patternKey" href="#patternKey">#</a>
<b>patternKey</b>(<i>pattern</i>)
[<>](https://github.com/vega/vega/blob/main/packages/vega-pattern/src/normalizer.ts "Source")

Returns a string that is equal for any two resolved *pattern* objects that describe the same tile, for use as a cache key.
