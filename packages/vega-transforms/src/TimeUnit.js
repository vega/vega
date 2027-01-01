import {Transform} from 'vega-dataflow';
import {TIME_UNITS, timeBin, timeUnits, timezone} from 'vega-time';
import {accessor, accessorFields, extent, inherits, peek} from 'vega-util';

/**
 * Discretize dates to specific time units.
 * @constructor
 * @param {object} params - The parameters for this operator.
 * @param {function(object): *} params.field - The data field containing date/time values.
 */
export default function TimeUnit(params) {
  Transform.call(this, null, params);
}

const OUTPUT = ['unit0', 'unit1'];

TimeUnit.Definition = {
  'type': 'TimeUnit',
  'metadata': {'modifies': true},
  'params': [
    { 'name': 'field', 'type': 'field', 'required': true },
    { 'name': 'interval', 'type': 'boolean', 'default': true },
    { 'name': 'units', 'type': 'enum', 'values': TIME_UNITS, 'array': true, 'allowScalar': true },
    { 'name': 'step', 'type': 'number', 'default': 1 },
    { 'name': 'maxbins', 'type': 'number', 'default': 40 },
    { 'name': 'extent', 'type': 'date', 'array': true},
    { 'name': 'inferUnits', 'type': 'boolean', 'default': false },
    { 'name': 'timezone', 'type': 'enum', 'default': 'local', 'values': ['local', 'utc'] },
    { 'name': 'as', 'type': 'string', 'array': true, 'length': 2, 'default': OUTPUT }
  ]
};

// "local" time follows the time zone of the dataflow locale, if set.
function timeZone(_, pulse) {
  return timezone(_.timezone === 'utc' ? 'utc' : pulse.dataflow.locale().timezone);
}

inherits(TimeUnit, Transform, {
  transform(_, pulse) {
    const field = _.field,
          band = _.interval !== false,
          floor = this._floor(_, pulse),
          offset = timeZone(_, pulse).interval(floor.unit).offset,
          as = _.as || OUTPUT,
          u0 = as[0],
          u1 = as[1],
          step = floor.step;

    let min = floor.start || Infinity,
        max = floor.stop || -Infinity,
        flag = pulse.ADD;

    if (
      _.modified() ||
      pulse.changed(pulse.REM) ||
      pulse.modified(accessorFields(field))
    ) {
      pulse = pulse.reflow(true);
      flag = pulse.SOURCE;
      min = Infinity;
      max = -Infinity;
    }

    pulse.visit(flag, t => {
      const v = field(t);
      let a, b;
      if (v == null) {
        t[u0] = null;
        if (band) t[u1] = null;
      } else {
        t[u0] = a = b = floor(v);
        if (band) t[u1] = b = offset(a, step);
        if (a < min) min = a;
        if (b > max) max = b;
      }
    });

    floor.start = min;
    floor.stop = max;

    return pulse.modifies(band ? as : u0);
  },

  _floor(_, pulse) {
    const tz = timeZone(_, pulse);

    if (_.inferUnits && (_.units || _.step != null || _.maxbins != null || _.extent)) {
      pulse.dataflow.warn('TimeUnit inferUnits overrides units, step, maxbins and extent.');
    }

    // get parameters
    const {units, step} = _.inferUnits
      ? tz.detect(pulse.materialize(pulse.SOURCE).source, _.field)
      : _.units
        ? {units: _.units, step: _.step || 1}
        : timeBin({
          extent:  _.extent || extent(pulse.materialize(pulse.SOURCE).source, _.field),
          maxbins: _.maxbins
        });

    // check / standardize time units
    const tunits = timeUnits(units),
          prev = this.value || {},
          floor = accessor(tz.floor(tunits, step));

    floor.unit = peek(tunits);
    floor.units = tunits;
    floor.step = step;
    floor.start = prev.start;
    floor.stop = prev.stop;
    return this.value = floor;
  }
});
