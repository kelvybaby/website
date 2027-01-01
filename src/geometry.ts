export const rad = Math.PI / 180,
  tilt = 0.2;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const mod = (x: number, n: number) => ((x % n) + n) % n;
export const wrap = (a: number) => mod(a + 180, 360) - 180;
export function smooth(t: number) {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
}
export const spinRate = 360 / 36;
export const spinStep = (dt: number, elapsedMs: number) => dt * spinRate * smooth(elapsedMs / 2000);

// Inverse of the tilted orthographic projection in globe.frag.
export function project(
  p: { lat: number; lon: number },
  lon: number,
  lat: number,
): [number, number, number] {
  const a = (p.lon - lon) * rad,
    b = p.lat * rad,
    c = lat * rad;
  const x = Math.sin(a) * Math.cos(b),
    z = Math.cos(a) * Math.cos(b);
  const y = Math.sin(b) * Math.cos(c) - z * Math.sin(c);
  return [
    x * Math.cos(tilt) + y * Math.sin(tilt),
    x * Math.sin(tilt) - y * Math.cos(tilt),
    Math.sin(b) * Math.sin(c) + z * Math.cos(c),
  ];
}
