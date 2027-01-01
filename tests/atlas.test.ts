import test from 'node:test';
import { carouselRow, WheelIntent } from '../src/carousel.ts';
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
test('two-second ease and 36-second revolution at steady speed', () => {
  assert.equal(spinStep(0.01, 0), 0);
  assert.equal(spinStep(0.01, 1000), 0.05);
  for (const fps of [30, 60, 120]) assert.ok(Math.abs(spinStep(1 / fps, 2000) * fps * 36 - 360) < 1e-9);
});

test('closing over the carousel requires a fresh visit, even after an idle pause', () => {
  const intent = new WheelIntent();
  intent.point(1, 0);
  intent.dismiss(true, 100);
  for (const time of [110, 700, 2200, 8000]) {
    intent.point(3, time);
    assert.equal(intent.take(time + 500), -1);
  }
  intent.leave();
  intent.point(4, 9000);
  assert.equal(intent.take(9140), 4);
  assert.equal(intent.take(9500), -1);
});
test('crossing names never commits a stale hover', () => {
  const intent = new WheelIntent();
  intent.dismiss(false, 0);
  intent.point(1, 50);
  assert.equal(intent.take(700), -1);
  intent.point(0, 800);
  intent.point(1, 870);
  assert.equal(intent.take(945), -1);
  intent.leave();
  assert.equal(intent.take(1100), -1);
  intent.point(2, 1300);
  intent.point(2, 1400);
  assert.equal(intent.take(1440), 2);
});
test('wheel is symmetric and fits ten places with a 24px center pitch', () => {
  assert.ok(Math.abs(carouselRow(1, 24).y - 24) < 0.3);
  for (let i = 1; i <= 5; i++) {
    const a = carouselRow(i, 24),
      b = carouselRow(-i, 24);
    assert.equal(a.y, -b.y);
    assert.ok(a.scale < carouselRow(i - 1, 24).scale);
    assert.ok(a.y < 96);
  }
  assert.equal(carouselRow(5, 24).opacity, 0);
});
