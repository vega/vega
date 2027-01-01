import tape from 'tape';
import * as vega from 'vega';
import * as interp from '../index.js';

tape('Interpreter date functions use the View timezone', async t => {
  const spec = {
    signals: [
      {name: 'hours', update: 'hours(1719839100000)'},
      {name: 'datetime', update: 'time(datetime(2024, 6, 1, 9, 5))'},
      {name: 'label', update: "timeFormat(1719839100000, '%H:%M %Z')"}
    ]
  };
  const view = new vega.View(vega.parse(spec, null, {ast: true}), {
    expr: interp.expressionInterpreter,
    renderer: 'none',
    timezone: 'America/New_York'
  });
  await view.runAsync();

  t.equal(view.signal('hours'), 9);
  t.equal(view.signal('datetime'), Date.UTC(2024, 6, 1, 13, 5));
  t.equal(view.signal('label'), '09:05 -0400');
  t.end();
});
