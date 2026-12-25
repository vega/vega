import Bounds from './Bounds.js';
import GroupItem from './GroupItem.js';
import {sceneFromJSON, sceneToJSON} from './util/serialize.js';

export default class Scenegraph {
  constructor(scene) {
    if (arguments.length) {
      this.root = sceneFromJSON(scene);
    } else {
      this.root = createMark({
        marktype: 'group',
        name: 'root',
        role: 'frame'
      });
      const item = {};
      GroupItem.call(item, this.root);
      this.root.items = [item];
    }
  }

  toJSON(indent) {
    return sceneToJSON(this.root, indent || 0);
  }

  mark(markdef, group, index) {
    group = group || this.root.items[0];
    const mark = createMark(markdef, group);
    group.items[index] = mark;
    if (mark.zindex) mark.group.zdirty = true;
    return mark;
  }
}


class SceneMark {
  constructor(def, group) {
    this.bounds = new Bounds();
    this.clip = !!def.clip;
    this.group = group;
    this.interactive = def.interactive === false ? false : true;
    this.items = [];
    this.marktype = def.marktype;
    this.name = def.name || undefined;
    this.role = def.role || undefined;
    this.zindex = def.zindex || 0;

    // add accessibility properties if defined
    if (def.aria != null) {
      this.aria = def.aria;
    }
    if (def.description) {
      this.description = def.description;
    }
  }
}

function createMark(def, group) {
  return new SceneMark(def, group);
}
