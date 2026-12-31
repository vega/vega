# Vega: A Visualization Grammar <a href="https://vega.github.io/vega/"><img align="right" src="https://github.com/vega/logos/blob/master/assets/VG_Color@64.png?raw=true" height="38"></img></a>

<a href="https://vega.github.io/vega/examples">
<img src="https://vega.github.io/vega/assets/banner.png" alt="Vega Examples" width="900"></img>
</a>

**Vega** is a *visualization grammar*, a declarative format for creating, saving, and sharing interactive visualization designs. With Vega you can describe data visualizations in a JSON format, and generate interactive views using HTML5 Canvas or SVG.

For [documentation](https://vega.github.io/vega/docs/), [tutorials](https://vega.github.io/vega/tutorials/), and [examples](https://vega.github.io/vega/examples/), see the [Vega website](https://vega.github.io/vega).

Try using Vega in the online [Vega Editor](https://vega.github.io/editor/#/examples/vega/bar-chart).

## Install

Import Vega from a CDN in a browser:

```html
<script type="module">
  import * as vega from 'https://cdn.jsdelivr.net/npm/vega@6/+esm';
</script>
```

Or install it with npm:

```sh
npm install vega
```

```js
import * as vega from 'vega';
```

For more ways to use Vega, see the [usage guide](https://vega.github.io/vega/usage/).
If you’re upgrading, check [which Vega release lines receive security updates](https://vega.github.io/vega/about/versioning/#release-line-support).

## Contributions, Development, and Support

Interested in contributing to Vega? Please see our [contribution and development guidelines](CONTRIBUTING.md), subject to our [code of conduct](https://github.com/vega/.github/blob/master/CODE_OF_CONDUCT.md).

Looking for support, or interested in sharing examples and tips? Post to the [Vega discussion forum](https://groups.google.com/forum/#!forum/vega-js) or join the [Vega slack organization](https://bit.ly/join-vega-slack-2020)! We also have examples available as [Observable notebooks](https://observablehq.com/@vega).

If you're curious about system performance, see some [in-browser benchmarks](https://observablehq.com/@vega/vega-performance-tests). Read about future plans in [our roadmap](https://github.com/orgs/vega/projects/9/views/3?pane=info).

## Security

Please see our [guidelines](./SECURITY.md) for reporting vulnerabilities.
