import assert from 'node:assert/strict';
import test from 'node:test';
import { computeResizedDimensions } from './imageResize';

test('computeResizedDimensions keeps smaller images untouched', () => {
  assert.deepEqual(computeResizedDimensions(240, 180, 320), { width: 240, height: 180 });
  assert.deepEqual(computeResizedDimensions(320, 320, 320), { width: 320, height: 320 });
});

test('computeResizedDimensions downscales landscape and portrait proportionally', () => {
  assert.deepEqual(computeResizedDimensions(1920, 1080, 960), { width: 960, height: 540 });
  assert.deepEqual(computeResizedDimensions(1080, 1920, 960), { width: 540, height: 960 });
  assert.deepEqual(computeResizedDimensions(1000, 1000, 320), { width: 320, height: 320 });
});
