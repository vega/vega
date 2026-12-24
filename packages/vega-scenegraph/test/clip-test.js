import tape from 'tape';
import jsdom from 'jsdom';
import {
  Bounds, CanvasRenderer, SVGRenderer, SVGStringRenderer,
  boundClip, isClipFunction, registerClip, resetSVGDefIds, sceneFromJSON
} from '../index.js';
import './__init__.js';

const doc = (new jsdom.JSDOM()).window.document;

function renderSVG(makeScene) {
  resetSVGDefIds();
  const svg = new SVGStringRenderer().initialize(null, 30, 30).render(makeScene()).svg();
  doc.body.innerHTML = '';
  resetSVGDefIds();
  new SVGRenderer().initialize(doc.body, 30, 30).render(makeScene()).svg();
  return svg;
}

function makeMarkScene(clipFn) {
  const root = sceneFromJSON({
    marktype: 'group',
    items: [{
      width: 20, height: 20,
      items: [{marktype: 'rect', items: [{x: 0, y: 0, width: 15, height: 15, fill: 'red'}]}]
    }]
  });
  root.items[0].items[0].clip = clipFn;
  return root;
}

tape('Clip renderers and boundClip only invoke registered clip functions', t => {
  let unregisteredCalls = 0;
  const unregistered = () => (++unregisteredCalls, 'M0,0L5,5');

  let registeredCalls = 0;
  const registered = registerClip(ctx => {
    ++registeredCalls;
    if (!ctx) return 'M0,0L10,10';
    ctx.moveTo(0, 0);
    ctx.lineTo(10, 10);
  });

  t.equal(isClipFunction(unregistered), false);
  t.equal(isClipFunction(registered), true);

  renderSVG(() => makeMarkScene(unregistered));
  new CanvasRenderer().initialize(null, 30, 30).render(makeMarkScene(unregistered));
  const unregisteredMark = {clip: unregistered, group: {width: 20, height: 20}, bounds: new Bounds().set(0, 0, 50, 50)};
  boundClip(unregisteredMark);
  t.equal(unregisteredMark.bounds.x2, 20);

  renderSVG(() => sceneFromJSON({
    marktype: 'group',
    items: [{width: 20, height: 20, clip: unregistered, items: []}]
  }));
  t.equal(unregisteredCalls, 0);

  const svg = renderSVG(() => makeMarkScene(registered));
  t.ok(svg.includes('d="M0,0L10,10"'));
  new CanvasRenderer().initialize(null, 30, 30).render(makeMarkScene(registered));
  const registeredMark = {clip: registered, group: {width: 20, height: 20}, bounds: new Bounds().set(0, 0, 50, 50)};
  boundClip(registeredMark);
  t.equal(registeredMark.bounds.x2, 10);
  t.equal(registeredCalls, 4);

  t.end();
});
