---
layout: about
title: Versioning and deprecation
permalink: /about/versioning/index.html
---

## Release line support

| `vega` release line | Status | Security updates | Latest release |
| --- | --- | --- | --- |
| 6.x | Maintained | Yes | [{{ site.data.versions.vega__latest }}](https://github.com/vega/vega/releases/tag/v{{ site.data.versions.vega__latest }}) |
| 5.x | End-of-life (March 16, 2026) | No | [5.33.1](https://github.com/vega/vega/releases/tag/v5.33.1) |
| 4.x and earlier | End-of-life | No | — |

For commercial support inquiries about an older version, see [Vega’s sponsorship page](https://vega.github.io/sponsor/).

### Upgrading to Vega 6

Upgrade to the latest 6.x release for security updates. Vega 6 ships as ES modules. If your application loads Vega directly, see [how to import Vega](../../usage/#import). Check the [release notes](https://github.com/vega/vega/releases) for other changes since your installed version.

### Release timeline

| Date | Version | Change |
| --- | --- | --- |
| Mar&nbsp;16,&nbsp;2026 | 5.x | Security support ended. |
| Jan&nbsp;6,&nbsp;2026 | [5.33.1](https://github.com/vega/vega/releases/tag/v5.33.1) | Shipped a security fix in the final 5.x release. |
| Mar&nbsp;27,&nbsp;2025 | [6.0.0](https://github.com/vega/vega/releases/tag/v6.0.0) | First 6.x release. Vega switched to ES modules. |
| Mar&nbsp;16,&nbsp;2025 | [5.33.0](https://github.com/vega/vega/releases/tag/v5.33.0) | Began one year of security maintenance for 5.x. |
| Mar&nbsp;5,&nbsp;2019 | [5.0.0](https://github.com/vega/vega/releases/tag/v5.0.0) | Moved the command-line utilities to `vega-cli`. |
| Jul&nbsp;3,&nbsp;2018 | [4.0.0](https://github.com/vega/vega/releases/tag/v4.0.0) | Vega 3 specifications still rendered, but some needed changes to pass schema validation. |
| Aug&nbsp;10,&nbsp;2017 | [3.0.0](https://github.com/vega/vega/releases/tag/v3.0.0) | Changed the specification syntax and View API. See the [Vega 2 to 3 porting guide](../../docs/porting-guide/). |
| Jul&nbsp;14,&nbsp;2015 | [2.0.0](https://github.com/vega/vega/releases/tag/v2.0.0) | Introduced signals for declarative interaction. |
| Apr&nbsp;2,&nbsp;2013 | [1.0.0](https://github.com/vega/vega/tree/v1.0.0) | Rendered JSON visualization specifications as Canvas or SVG. |

## Version numbers and deprecation

Vega packages such as `vega-view` have their own `major.minor.patch` versions. Major releases can introduce breaking changes, minor releases add compatible features, and patches provide fixes.

A deprecated feature can be removed in a future major release. Check the feature’s entry in the [Vega reference](../../docs/) for its recommended replacement.
