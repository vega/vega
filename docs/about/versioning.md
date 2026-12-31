---
layout: about
title: Versioning and deprecation
permalink: /about/versioning/index.html
---

## Release line support

Vega 6.x is the only maintained release line for the `vega` package.

| Release line | Status | Security updates |
| --- | --- | --- |
| 6.x | Maintained | Yes |
| 5.x | End-of-life (deprecated) | No |

[5.33.1](https://github.com/vega/vega/releases/tag/v5.33.1) was the final 5.x release. If you use Vega 5, review the [Vega 6.0 release notes](https://github.com/vega/vega/releases/tag/v6.0.0) and upgrade to the latest 6.x release to receive security fixes.

## Reading a release number

Vega packages use three-part version numbers (`major.minor.patch`). A major release can include breaking changes. A minor release adds backward-compatible features, and a patch release covers fixes and maintenance. Packages such as `vega-view` have their own version numbers.

When upgrading, check the [Vega release notes](https://github.com/vega/vega/releases) for changes between your installed version and the one you plan to use.

## Using a deprecated feature

A deprecated feature may still work in your current version, but it can be removed in a future major release. Look up the feature in the [Vega reference](../../docs/) to find migration guidance.

For example, Vega deprecated the [sequential scale type](../../docs/scales/#sequential) in version 5.0. To keep a linear color gradient, change the scale type from `sequential` to `linear` and keep the color range.
