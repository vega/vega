import tape from 'tape';
import {textMetrics, textValue} from '../src/util/text.js';

tape('Text truncation includes exact fits in both directions', t => {
  const width = textMetrics.width;
  textMetrics.width = (_, text) => text.length * 10;
  try {
    t.equal(textValue({limit: 40}, 'abcd'), 'abcd');
    t.equal(textValue({limit: 40, dir: 'rtl'}, 'abcd'), 'abcd');
    t.equal(textValue({limit: 30}, 'abcd'), 'ab…');
    t.equal(textValue({limit: 30, dir: 'rtl'}, 'abcd'), '…cd');
    t.equal(textValue({limit: 29}, 'abcd'), 'a…');
  } finally {
    textMetrics.width = width;
  }
  t.end();
});
