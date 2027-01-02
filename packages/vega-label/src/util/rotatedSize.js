export function rotatedSize(width, height, angle) {
  const radians = angle * Math.PI / 180,
        sin = Math.abs(Math.sin(radians)),
        cos = Math.abs(Math.cos(radians));
  return [
    width * cos + height * sin,
    width * sin + height * cos
  ];
}
