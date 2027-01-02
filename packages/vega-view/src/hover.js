import {SceneInternals} from 'vega-scenegraph';

function itemFilter(event) {
  return event.item;
}

function markTarget(event) {
  // grab upstream collector feeding the mark operator
  return SceneInternals.markSource(event.item.mark);
}

function invoke(view, name) {
  return function(_, event) {
    return view
      .changeset()
      .encode(event.item, name);
  };
}

export default function(hoverSet, leaveSet) {
  hoverSet = [hoverSet || 'hover'];
  leaveSet = [leaveSet || 'update', hoverSet[0]];

  // invoke hover set upon pointerover
  this.on(
    this.events('view', 'pointerover', itemFilter),
    markTarget,
    invoke(this, hoverSet)
  );

  // invoke leave set upon pointerout
  this.on(
    this.events('view', 'pointerout', itemFilter),
    markTarget,
    invoke(this, leaveSet)
  );

  return this;
}
