import tape from 'tape';
import * as vega from '../index.js';

// Hourly values from 2024-11-02 12:00 UTC to 2024-11-04 12:00 UTC, which
// includes the end of daylight saving time in New York.
const spec = {
  width: 500,
  height: 80,
  data: [{
    name: 'table',
    values: Array.from({length: 49}, (_, i) => ({t: Date.UTC(2024, 10, 2, 12) + i * 36e5}))
  }],
  scales: [{
    name: 'x', type: 'time', range: 'width', nice: true,
    domain: {data: 'table', field: 't'}
  }],
  axes: [{orient: 'bottom', scale: 'x'}]
};

async function render(runtimeSpec, options) {
  const view = new vega.View(vega.parse(runtimeSpec), {renderer: 'none', ...options});
  await view.runAsync();
  const labels = [];
  (function visit(node) {
    if (node.marktype === 'text' && node.role === 'axis-label') {
      node.items.forEach(item => labels.push(item.text));
    }
    (node.items || []).forEach(visit);
  })(view.scenegraph().root);
  return {
    domain: view.scale('x').domain().map(d => d.toISOString()),
    labels
  };
}

const NY = {
  domain: ['2024-11-02T10:00:00.000Z', '2024-11-04T17:00:00.000Z'],
  labels: ['06 AM', '12 PM', '06 PM', 'Nov 03', '06 AM', '12 PM', '06 PM', 'Mon 04', '06 AM', '12 PM']
};

tape('View timezone option sets time axis ticks and labels', async t => {
  t.deepEqual(await render(spec, {timezone: 'America/New_York'}), NY);
  t.deepEqual(await render(spec, {timezone: 'utc'}), {
    domain: ['2024-11-02T12:00:00.000Z', '2024-11-04T12:00:00.000Z'],
    labels: ['12 PM', '06 PM', 'Nov 03', '06 AM', '12 PM', '06 PM', 'Mon 04', '06 AM', '12 PM']
  });
  t.end();
});

tape('Spec locale config sets the time zone, and the View option wins', async t => {
  const withConfig = {...spec, config: {locale: {timezone: 'America/New_York'}}};
  t.deepEqual(await render(withConfig), NY);
  t.deepEqual(await render(withConfig, {locale: {}}), NY);
  t.deepEqual((await render(withConfig, {timezone: 'Asia/Tokyo'})).labels,
    ['06 PM', 'Nov 03', '06 AM', '12 PM', '06 PM', 'Mon 04', '06 AM', '12 PM', '06 PM', 'Tue 05']);
  t.end();
});

tape('View timezone applies to time formats in expressions', async t => {
  const view = new vega.View(vega.parse({
    signals: [{name: 'label', update: "timeFormat(1719839100000, '%Y-%m-%d %H:%M %Z')"}]
  }), {renderer: 'none', timezone: 'America/New_York'});
  await view.runAsync();
  t.equal(view.signal('label'), '2024-07-01 09:05 -0400');
  t.end();
});
