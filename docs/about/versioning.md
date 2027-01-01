---
layout: about
title: Versioning and deprecation
permalink: /about/versioning/index.html
---

## Release line support

Vega 6.x is the only maintained release line for the `vega` package.

| Release line | Status | Security updates | Latest release |
| --- | --- | --- | --- |
| 6.x | Maintained | Yes | [{{ site.data.versions.vega__latest }}](https://github.com/vega/vega/releases/tag/v{{ site.data.versions.vega__latest }}) |
| 5.x | End-of-life (March 16, 2026) | No | [5.33.1](https://github.com/vega/vega/releases/tag/v5.33.1) |

### Vega 5 support timeline

- **March 16, 2025** — [Vega 5.33.0](https://github.com/vega/vega/releases/tag/v5.33.0) began the one-year security maintenance period for 5.x.
- **March 27, 2025** — [Vega 6.0.0](https://github.com/vega/vega/releases/tag/v6.0.0) started the 6.x release line.
- **January 6, 2026** — [Vega 5.33.1](https://github.com/vega/vega/releases/tag/v5.33.1), the final 5.x release, shipped a security fix.
- **March 16, 2026** — The one-year period ended. Vega 5.x reached end-of-life.

To receive security updates, upgrade to the latest 6.x release. Vega 6 ships as ES modules. If your application loads Vega directly, see [how to import Vega](../../usage/#import).

## Reading a release number

Vega packages use three-part version numbers (`major.minor.patch`). A major release can include breaking changes. A minor release adds backward-compatible features, and a patch release covers fixes and maintenance. Packages such as `vega-view` have their own version numbers.

When upgrading, check the [Vega release notes](https://github.com/vega/vega/releases) for changes between your installed version and the one you plan to use.

## Using a deprecated feature

A deprecated feature may still work in your current version, but it can be removed in a future major release. Look up the feature in the [Vega reference](../../docs/) to find migration guidance.

For example, Vega deprecated the [sequential scale type](../../docs/scales/#sequential) in version 5.0. To keep a linear color gradient, change the scale type from `sequential` to `linear` and keep the color range.
