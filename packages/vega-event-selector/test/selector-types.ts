import {parseSelector} from 'vega-event-selector';
import type {SelectorStream} from 'vega-event-selector';
import {parseSelector as parseVegaSelector} from 'vega';

interface PluginMarks {
  widget: boolean;
}

const marks: PluginMarks = {widget: true};
const sameSignature: typeof parseSelector = parseVegaSelector;
const direct: SelectorStream[] = parseSelector('widget:activate', 'custom', marks);
const fromVega: SelectorStream[] = parseVegaSelector('widget:activate', undefined, marks);
const defaults: SelectorStream[] = parseVegaSelector('activate');

for (const result of sameSignature('[start, end] > [enter, leave] > panel:activate')) {
  if ('stream' in result) {
    const nested: SelectorStream = result.stream;
    const nestedEndpoints: [SelectorStream, SelectorStream] = result.stream.between;
    const endpoints: [SelectorStream, SelectorStream] = result.between;
    // @ts-expect-error Between selectors have two endpoints.
    result.between[2];
  } else {
    const source: string = result.source;
    const type: string = result.type;
    const filter: string[] | undefined = result.filter;
  }
}

// @ts-expect-error The selector must be a string.
parseSelector({type: 'click'});
// @ts-expect-error The top-level selector must also be a string.
parseVegaSelector({type: 'click'});
// @ts-expect-error A default source must be a string or null.
parseSelector('click', 123);
// @ts-expect-error A custom mark map must be an object or null.
parseSelector('click', undefined, 'rect');
// @ts-expect-error The direct package returns concrete results.
parseSelector('click')[0].unknownField;
// @ts-expect-error The top-level export returns concrete results too.
parseVegaSelector('click')[0].unknownField;
