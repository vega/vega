import Facet from './Facet.js';
import {ingest, tupleid} from 'vega-dataflow';
import {accessorFields, error, inherits} from 'vega-util';

/**
 * Partitions pre-faceted data into tuple subflows.
 * @constructor
 * @param {object} params - The parameters for this operator.
 * @param {function(Dataflow, string): Operator} params.subflow - A function
 *   that generates a subflow of operators and returns its root operator.
 * @param {function(object): Array<object>} params.field - The field
 *   accessor for an array of subflow tuple objects.
 */
export default function PreFacet(params) {
  Facet.call(this, params);
}

inherits(PreFacet, Facet, {
  transform(_, pulse) {
    const flow = _.subflow,
          field = _.field,
          subflow = t => this.subflow(tupleid(t), flow, pulse, t),
          added = t => {
            const sf = subflow(t);
            if (sf.parentSignal) sf.parentSignal.set(t);
            return sf;
          };

    if (_.modified('field') || field && pulse.modified(accessorFields(field))) {
      error('PreFacet does not support field modification.');
    }

    this.initTargets(); // reset list of active subflows

    if (field) {
      pulse.visit(pulse.MOD, t => {
        const sf = subflow(t);
        field(t).forEach(_ => sf.mod(_));
      });

      // Aggregate can replace a parent with a new tuple of the same id.
      // Children shared by both parents should be updated, not removed.
      const removed = new Map();
      pulse.visit(pulse.REM, t => removed.set(subflow(t), field(t)));
      pulse.visit(pulse.ADD, t => {
        const sf = added(t),
              prev = removed.get(sf),
              remaining = prev && new Set(prev);
        // Keep the original add/remove pulses for repeated references so
        // each occurrence is counted when the subflow is cleaned up.
        if (prev && remaining.size === prev.length) {
          field(t).forEach(child => {
            if (remaining.delete(child)) sf.mod(child);
            else sf.add(ingest(child));
          });
          remaining.forEach(child => sf.rem(child));
          removed.delete(sf);
        } else {
          field(t).forEach(child => sf.add(ingest(child)));
        }
      });
      removed.forEach((children, sf) => children.forEach(child => sf.rem(child)));
    } else {
      pulse.visit(pulse.MOD, t => subflow(t).mod(t));
      pulse.visit(pulse.ADD, t => added(t).add(t));
      pulse.visit(pulse.REM, t => subflow(t).rem(t));
    }

    if (pulse.clean()) {
      pulse.runAfter(() => this.clean());
    }

    return pulse;
  }
});
