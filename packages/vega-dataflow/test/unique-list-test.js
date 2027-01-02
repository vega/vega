import tape from 'tape';
import {UniqueList} from '../index.js';

tape('UniqueList accepts an item again after it is removed', t => {
  const a = {id: 1}, b = {id: 2};
  const list = UniqueList(_ => _.id);

  list.add(a).add(b).remove(a).remove(a);
  t.deepEqual([...list], [b]);

  list.add(a).add(a);
  t.deepEqual([...list], [b, a]);
  t.end();
});
