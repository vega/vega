export var random = Math.random;
export let randomVersion = 0;

export function setRandom(r) {
  random = r;
  ++randomVersion;
}
