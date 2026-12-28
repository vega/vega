# vega-event-selector

A CSS-inspired language to select, sequence, and compose DOM events into event streams.

Exports the following method:

<a name="parseSelector" href="#parseSelector">#</a>
vega.<b>parseSelector</b>(<i>selector</i>[, <i>source</i>, <i>marks</i>])
[<>](https://github.com/vega/vega/blob/main/packages/vega-event-selector/src/event-selector.ts "Source")

Takes an [event _selector_ string](https://vega.github.io/vega/docs/event-streams/#selector) as input and returns an array of parsed [event stream objects](https://vega.github.io/vega/docs/event-streams/#object). The optional _source_ argument takes a string indicating the source value to use by default (normally `"view"`). The optional _marks_ argument takes an object whose keys will be treated as the legal mark types, so long as the corresponding values are truthy. For more, see the [Vega Event Stream documentation](https://vega.github.io/vega/docs/event-streams).

In TypeScript, `parseSelector` returns `SelectorStream[]`. Let TypeScript infer the result type when inspecting parsed selectors, including custom event and source names. Code such as `const streams: Stream[] = parseSelector('click', 'view')` now fails type checking. If you're defining a Vega spec, you can pass the selector string directly as `events`.

Run `npm run watch -w vega-event-selector` from the repo root to update the JavaScript and declarations used by linked consumers as you edit the source.
