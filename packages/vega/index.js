// -- Transforms -----

// This file is the main entry point, for users who want all of Vega "batteries
// included": it registers every transform, then re-exports the API from base.js.
// base.js is the leaner `vega/base` entry point, which exports the same API but
// registers no transforms, so apps that embed Vega can register only the
// transforms they need and save bundle size.
//
// When adding a transform package, register it here. When adding any other
// export to the public API, add it to base.js so that both entry points get it.

import {extend} from 'vega-util';
import {transforms} from 'vega-dataflow';
import * as tx from 'vega-transforms';
import * as vtx from 'vega-view-transforms';
import * as encode from 'vega-encode';
import * as geo from 'vega-geo';
import * as force from 'vega-force';
import * as tree from 'vega-hierarchy';
import * as label from 'vega-label';
import * as reg from 'vega-regression';
import * as sankey from 'vega-sankey';
import * as voronoi from 'vega-voronoi';
import * as wordcloud from 'vega-wordcloud';
import * as xf from 'vega-crossfilter';
extend(
  transforms,
  tx, vtx, encode, geo, force, label, tree, reg, sankey, voronoi, wordcloud, xf
);

export * from './base.js';
