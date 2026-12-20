import assert from 'node:assert/strict';
import { test } from 'node:test';

import { type BufferGeometry, Mesh, type Object3D, Points, ShaderMaterial } from 'three';

import { gridNight } from '../theme.ts';
import { buildSparkles, rippleDirectionForSeed } from './sparkles.ts';
import { CHUNK_SIZE, type HeightMap, PEAK_LEVEL, WATER_LEVEL } from './terrain.ts';

/** A chunk of ordinary land with the given tiles set to a level. */
function mapWith(tiles: Array<[number, number, number]>): HeightMap {
  const levels = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE).fill(10);
  for (const [column, row, level] of tiles) levels[row * CHUNK_SIZE + column] = level;
  return { size: CHUNK_SIZE, levels };
}

function findMesh(root: Object3D): Mesh | undefined {
  return root.children.find((child): child is Mesh => child instanceof Mesh);
}

function findPoints(root: Object3D): Points | undefined {
  return root.children.find((child): child is Points => child instanceof Points);
}

test('a chunk with no water or peaks has no sparkles at all', () => {
  assert.equal(buildSparkles(mapWith([]), gridNight).root.children.length, 0);
});

test('each water tile gets two ripples, each a square of four corners and two triangles', () => {
  const water = buildSparkles(mapWith([[3, 3, WATER_LEVEL], [4, 3, WATER_LEVEL], [9, 9, WATER_LEVEL]]), gridNight);
  const mesh = findMesh(water.root);
  assert.ok(mesh, 'a ripple mesh exists');
  const ripples = 3 * 2;
  assert.equal(mesh.geometry.getAttribute('corner').count, ripples * 4);
  assert.equal(mesh.geometry.getIndex()?.count, ripples * 6);
});

test('snow tiles still get point glints, water does not', () => {
  const sparkles = buildSparkles(mapWith([[5, 5, PEAK_LEVEL]]), gridNight);
  assert.ok(findPoints(sparkles.root));
  assert.equal(findMesh(sparkles.root), undefined);
});

test('every ripple in a chunk shares one direction, and it is the one asked for', () => {
  const sparkles = buildSparkles(mapWith([[1, 1, WATER_LEVEL]]), gridNight, { rippleDirection: Math.PI / 2 });
  const material = findMesh(sparkles.root)?.material as ShaderMaterial;
  const direction = material.uniforms.uDirection!.value as { x: number; y: number };
  assert.ok(Math.abs(direction.x) < 1e-9 && Math.abs(direction.y - 1) < 1e-9);
});

test('the ripple direction comes from the seed: same seed same way, other seeds differ', () => {
  assert.equal(rippleDirectionForSeed(42), rippleDirectionForSeed(42));
  assert.notEqual(rippleDirectionForSeed(42), rippleDirectionForSeed(43));
  const angle = rippleDirectionForSeed(42);
  assert.ok(angle >= 0 && angle < Math.PI * 2);
});

test('ripples sit just above the water surface, inside their own tile, and are placed repeatably', () => {
  const build = (): BufferGeometry => (findMesh(buildSparkles(mapWith([[2, 2, WATER_LEVEL]]), gridNight).root) as Mesh).geometry;
  const a = build().getAttribute('centre');
  const b = build().getAttribute('centre');
  assert.deepEqual(Array.from(a.array), Array.from(b.array));
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i) + CHUNK_SIZE / 2;
    const z = a.getZ(i) + CHUNK_SIZE / 2;
    assert.ok(x >= 2 && x <= 3 && z >= 2 && z <= 3, `ripple ${i} at ${x}, ${z}`);
    assert.ok(a.getY(i) > 0.125 && a.getY(i) < 0.2, `height ${a.getY(i)}`);
  }
});

test('update() sets the shader clock on every layer', () => {
  const sparkles = buildSparkles(mapWith([[2, 2, WATER_LEVEL], [6, 6, PEAK_LEVEL]]), gridNight);
  sparkles.update(12.5);
  for (const child of sparkles.root.children) {
    assert.equal(((child as Mesh | Points).material as ShaderMaterial).uniforms.uTime!.value, 12.5);
  }
});
