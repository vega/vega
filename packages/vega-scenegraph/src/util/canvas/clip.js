import {hasCornerRadius, rectangle} from '../../path/shapes.js';
import {isClipFunction} from '../clip.js';

export default function(context, scene) {
  var clip = scene.clip;

  context.save();

  if (isClipFunction(clip)) {
    context.beginPath();
    clip(context);
    context.clip();
  } else {
    clipGroup(context, scene.group);
  }
}

export function clipGroup(context, group) {
  context.beginPath();
  hasCornerRadius(group)
    ? rectangle(context, group, 0, 0)
    : context.rect(0, 0, group.width || 0, group.height || 0);
  context.clip();
}
