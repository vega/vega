import {Transform} from 'vega-dataflow';
import {inherits} from 'vega-util';

/**
 * Queue modified scenegraph items for rendering.
 * @constructor
 */
export default function Render(params) {
  Transform.call(this, null, params);
}

inherits(Render, Transform, {
  transform(_, pulse) {
    const view = pulse.dataflow;

    pulse.visit(pulse.ALL, item => {
      // Removing a raised item can invalidate the cached order without changing zindex.
      if (item.exit && item.zindex) item.mark.zdirty = true;
      view.dirty(item);
    });

    // set z-index dirty flag as needed
    if (pulse.fields && pulse.fields['zindex']) {
      const item = pulse.source && pulse.source[0];
      if (item) item.mark.zdirty = true;
    }
  }
});
