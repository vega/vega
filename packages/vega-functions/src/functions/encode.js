import {Operator} from 'vega-dataflow';
import {error} from 'vega-util';

export default function(item, name, retval) {
  if (item) {
    const df = this.context.dataflow,
          target = item.mark && item.mark.source;
    if (!(target instanceof Operator)) {
      error('encode item argument must be a scenegraph item');
    }
    df.pulse(target, df.changeset().encode(item, name));
  }
  return retval !== undefined ? retval : item;
}
