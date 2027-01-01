import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { places, startCity, count } from '../src/places.ts';
import { mod, project, spinStep, wrap } from '../src/geometry.ts';

test('album coordinates, covers and web assets', () => {
  assert.ok(places.some((p) => p.city === startCity));
  assert.equal(new Set(places.map((p) => p.city)).size, count);
  for (const p of places) {
    assert.ok(p.city && p.country && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180);
    assert.ok(p.photos.length);
    for (const id of p.photos)
      for (const dir of ['photos', 'thumbs']) {
        assert.equal(
          readFileSync('public/' + dir + '/' + id + '.webp').toString('ascii', 8, 12),
          'WEBP',
        );
      }
  }
});
test('longitude wraps and albums cycle in both directions', () => {
  assert.equal(wrap(179 - -179), -2);
  assert.equal(wrap(-358), 2);
  assert.equal(mod(-1, count), count - 1);
  assert.equal(mod(count, count), 0);
});
test('markers project on the unit sphere and their antipodes are hidden', () => {
  for (const p of places) {
    const [x, y, z] = project(p, p.lon, p.lat);
    assert.ok(Math.hypot(x, y) < 1e-9 && z > 0.99999);
    assert.ok(project(p, p.lon + 180, -p.lat)[2] < -0.99999);
    assert.ok(Math.abs(Math.hypot(...project(p, 157, 23)) - 1) < 1e-9);
  }
});
test('two-second ease and 45-second revolution at steady speed', () => {
  assert.equal(spinStep(0.01, 0), 0);
  assert.equal(spinStep(0.01, 1000), 0.04);
  for (const fps of [30, 60, 120]) assert.ok(Math.abs(spinStep(1 / fps, 2000) * fps * 45 - 360) < 1e-9);
});
