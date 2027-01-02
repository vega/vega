import {isOperator} from 'vega-dataflow';
import {SceneInternals} from 'vega-scenegraph';
import {error} from 'vega-util';

export default function(item, name, retval) {
  if (item) {
    const df = this.context.dataflow,
          target = SceneInternals.markSource(item.mark);
    if (!isOperator(target)) {
      error('encode item argument must be a scenegraph item');
    }
    df.pulse(target, df.changeset().encode(item, name));
  }
  return retval !== undefined ? retval : item;
}
