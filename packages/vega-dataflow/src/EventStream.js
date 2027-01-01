import UniqueList from './util/UniqueList.js';
import {debounce, id, identity, truthy} from 'vega-util';

let STREAM_ID = 0;

// Events are passed to expressions. Keep the dataflow reference off them.
const streamDataflow = new WeakMap();

function inherit(parent, child) {
  const df = streamDataflow.get(parent);
  if (df) streamDataflow.set(child, df);
  return child;
}

function pipe(parent, filter, apply) {
  const s = inherit(parent, stream(filter, apply));
  parent.targets().add(s);
  return s;
}

/**
 * Create an EventStream associated with a Dataflow.
 * @param {Dataflow} df - The owning dataflow instance.
 * @param {function(Object, number): boolean} [filter] - Event filter predicate.
 * @param {function(Object): *} [apply] - Applied to input events to produce
 *   new event values.
 * @return {EventStream}
 */
export function createEventStream(df, filter, apply) {
  const s = stream(filter, apply);
  if (df) streamDataflow.set(s, df);
  return s;
}

/**
 * Models an event stream.
 * Prefer {@link createEventStream} when the stream belongs to a Dataflow.
 * @constructor
 * @param {function(Object, number): boolean} [filter] - Filter predicate.
 *   Events pass through when truthy, events are suppressed when falsy.
 * @param {function(Object): *} [apply] - Applied to input events to produce
 *   new event values.
 * @param {function(Object)} [receive] - Event callback function to invoke
 *   upon receipt of a new event. Use to override standard event processing.
 */
export default function EventStream(filter, apply, receive) {
  this.id = ++STREAM_ID;
  this.value = null;
  if (receive) this.receive = receive;
  if (filter) this._filter = filter;
  if (apply) this._apply = apply;
}

function stream(filter, apply, receive) {
  return new EventStream(filter, apply, receive);
}

EventStream.prototype = {
  constructor: EventStream,

  _filter: truthy,

  _apply: identity,

  targets() {
    return this._targets || (this._targets = UniqueList(id));
  },

  consume(_) {
    if (!arguments.length) return !!this._consume;
    this._consume = !!_;
    return this;
  },

  receive(evt) {
    if (this._filter(evt)) {
      const val = (this.value = this._apply(evt)),
          trg = this._targets,
          n = trg ? trg.length : 0;

      for (let i = 0; i < n; ++i) trg[i].receive(val);

      if (this._consume) {
        evt.preventDefault();
        evt.stopPropagation();
      }
    }
  },

  filter(filter) {
    return pipe(this, filter);
  },

  apply(apply) {
    return pipe(this, null, apply);
  },

  merge() {
    const s = pipe(this);
    for (let i=0, n=arguments.length; i<n; ++i) {
      arguments[i].targets().add(s);
      if (!streamDataflow.has(s)) inherit(arguments[i], s);
    }
    return s;
  },

  throttle(pause) {
    let t = -1;
    return this.filter(() => {
      const now = Date.now();
      if ((now - t) > pause) {
        t = now;
        return 1;
      } else {
        return 0;
      }
    });
  },

  debounce(delay) {
    const s = inherit(this, stream());

    this.targets().add(stream(null, null,
      debounce(delay, e => {
        const df = streamDataflow.get(this);
        s.receive(e);
        if (df && df.run) df.run();
      })
    ));

    return s;
  },

  between(a, b) {
    let active = false;
    a.targets().add(stream(null, null, () => active = true));
    b.targets().add(stream(null, null, () => active = false));
    return this.filter(() => active);
  },

  detach() {
    // ensures compatibility with operators (#2753)
    // remove references to other streams and filter functions that may
    // be bound to subcontexts that need to be garbage collected.
    this._filter = truthy;
    this._targets = null;
  }
};
