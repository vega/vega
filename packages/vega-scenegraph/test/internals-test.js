import tape from 'tape';
import {SceneInternals, setGroupContext} from '../index.js';

tape('SceneInternals.groupContext resolves direct and sparse derived group items', t => {
  t.ok(Object.isFrozen(SceneInternals), 'SceneInternals is frozen');
  const targetGroup = {};
  setGroupContext(targetGroup, 'ctx');
  t.equal(SceneInternals.groupContext(targetGroup), 'ctx', 'direct group item');

  const items = [];
  items[1] = {group: targetGroup}; // slot 0 stays empty
  t.equal(SceneInternals.groupContext({items}), 'ctx', 'skips empty mark slots');
  t.equal(SceneInternals.groupContext({}), undefined, 'missing context stays undefined');
  t.equal(SceneInternals.groupContext(null), undefined, 'null group stays undefined');
  t.end();
});
