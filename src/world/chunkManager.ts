// Chunk loading: keep the 3D meshes of just the chunks near the hero.
//
// The whole world's heights are in memory (world.ts), but drawing every tile
// of a 384 x 384 world would be 147,000 blocks. Only a small window round the
// hero can ever be on screen, so we keep a 5 x 5 square of chunks built and
// throw the rest away. As he crosses into a new chunk, the far row of the
// window is deleted and a new row at the leading edge is built.
//
// THE KEY IDEA: UNWRAPPED CHUNK NUMBERS
// -------------------------------------
// The hero's x and z are always inside the world, but chunks round him are not
// always: standing near the left edge, the chunk to his left is the LAST
// chunk of the world. We name loaded chunks by where they sit in space
// relative to the hero (so chunk -1 really is just left of chunk 0), and ask
// the world for the DATA with the number wrapped round. Two copies of the same
// data are never visible at once, because the window (5) is smaller than the
// world (at least 5, in practice 16).

import { Group, type Mesh, type Object3D } from 'three';

import type { Progress } from '../progress.ts';
import type { Theme } from '../theme.ts';
import { buildCollectibleLayer, type CollectibleLayer } from './collectibleMesh.ts';
import type { CollectibleField } from './collectibles.ts';
import type { Inflation } from './inflation.ts';
import { buildSparkles, rippleDirectionForSeed, type Sparkles } from './sparkles.ts';
import { tileHeight } from './terrain.ts';
import { buildTerrainMesh } from './terrainMesh.ts';
import type { World } from './world.ts';

/**
 * How many chunks are kept on each side of the hero's own chunk. 2 gives a
 * 5 x 5 window. The screen shows about 26 to 50 world units across, and a
 * chunk is 24, so 2 chunks (at least 48 units from him in every direction)
 * always cover the screen with room to spare.
 */
export const LOAD_RADIUS = 2;

/** A chunk's position in the window, as whole chunk numbers (not wrapped). */
export interface ChunkCoord {
  readonly cx: number;
  readonly cz: number;
}

/** The text key for a chunk, used to look it up. */
export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

/** Every chunk in the square window centred on chunk (cx, cz). */
export function chunkWindow(cx: number, cz: number, radius: number = LOAD_RADIUS): ChunkCoord[] {
  const out: ChunkCoord[] = [];
  for (let dz = -radius; dz <= radius; dz++) {
    for (let dx = -radius; dx <= radius; dx++) out.push({ cx: cx + dx, cz: cz + dz });
  }
  return out;
}

/**
 * The optional extras (M6). Leave them out and every chunk is fully risen with
 * no collectibles, which is what the earlier milestones (and many tests) want.
 */
export interface ChunkExtras {
  /** Which chunks are risen, and how far. */
  readonly inflation?: Inflation;
  /** Where the collectibles are, and who has taken them. */
  readonly collectibles?: { readonly field: CollectibleField; readonly progress: Progress };
}

interface LoadedChunk {
  readonly group: Group;
  /** The terrain and sparkles: squashed flat (scale.y) while the chunk is not fully risen. */
  readonly terrain: Group;
  readonly sparkles: Sparkles;
  readonly layer: CollectibleLayer | null;
}

export class ChunkManager {
  /** Everything loaded lives under this group; add it to the scene once. */
  readonly root = new Group();

  private readonly world: World;
  private theme: Theme;
  private readonly pixelRatio: number;
  private readonly loaded = new Map<string, LoadedChunk>();
  private lastTime = 0;

  private readonly extras: ChunkExtras;

  constructor(world: World, theme: Theme, pixelRatio: number, extras: ChunkExtras = {}) {
    this.extras = extras;
    this.world = world;
    this.theme = theme;
    this.pixelRatio = pixelRatio;
  }

  /** How many chunks are built right now (for tests and the debug console). */
  get loadedCount(): number {
    return this.loaded.size;
  }

  /** Is the chunk with this unwrapped number built? */
  isLoaded(cx: number, cz: number): boolean {
    return this.loaded.has(chunkKey(cx, cz));
  }

  /**
   * Make the loaded set match the hero's position: build the chunks that
   * entered the window, delete those that left, and advance the sparkles'
   * twinkle clock. Cheap to call every frame: when he has not crossed a chunk
   * boundary there is nothing to build or delete.
   */
  update(heroX: number, heroZ: number, seconds: number): void {
    this.lastTime = seconds;
    const size = this.world.chunkSize;
    const wanted = chunkWindow(Math.floor(heroX / size), Math.floor(heroZ / size));
    const wantedKeys = new Set(wanted.map((c) => chunkKey(c.cx, c.cz)));

    for (const [key, chunk] of this.loaded) {
      if (wantedKeys.has(key)) continue;
      this.root.remove(chunk.group);
      disposeTree(chunk.group);
      this.loaded.delete(key);
    }
    for (const { cx, cz } of wanted) {
      const key = chunkKey(cx, cz);
      const amount = this.amountOf(cx, cz);
      const chunk = this.loaded.get(key);
      if (amount <= 0) {
        // Flat floor: nothing to draw. If it just finished sinking, drop its meshes.
        if (chunk) {
          this.root.remove(chunk.group);
          disposeTree(chunk.group);
          this.loaded.delete(key);
        }
        continue;
      }
      if (!chunk) this.loaded.set(key, this.build(cx, cz));
    }
    for (const [key, chunk] of this.loaded) {
      const [cx, cz] = key.split(',').map(Number) as [number, number];
      const amount = this.amountOf(cx, cz);
      // Rising out of the floor: squash the terrain in height, and keep a
      // sliver above zero (a scale of exactly 0 breaks the lighting maths).
      chunk.terrain.scale.y = Math.max(amount, 0.001);
      chunk.sparkles.update(seconds);
      chunk.layer?.update(seconds, amount);
    }
  }

  /** How risen chunk (cx, cz) is: 1 when there is no inflation (everything solid). */
  private amountOf(cx: number, cz: number): number {
    return this.extras.inflation ? this.extras.inflation.amountAt(cx, cz) : 1;
  }

  /**
   * Switch to another theme. Each chunk's colours are baked into its mesh when
   * it is built, so the simple, safe way is to throw the loaded chunks away;
   * the next update() rebuilds the same chunks in the new colours (about 25
   * chunks, a few tens of milliseconds, once per switch).
   */
  setTheme(theme: Theme): void {
    this.theme = theme;
    for (const chunk of this.loaded.values()) {
      this.root.remove(chunk.group);
      disposeTree(chunk.group);
    }
    this.loaded.clear();
  }

  /**
   * The hero wrapped round the world, so his coordinates (and the window's)
   * moved by whole chunks. Slide every loaded chunk by the same amount and
   * re-number it, so nothing is rebuilt and nothing visibly moves.
   *
   * @param dx  tiles moved in x (a multiple of the chunk size, usually plus or minus the world size)
   * @param dz  tiles moved in z
   */
  shift(dx: number, dz: number): void {
    const size = this.world.chunkSize;
    const moved = new Map<string, LoadedChunk>();
    for (const [key, chunk] of this.loaded) {
      const [cx, cz] = key.split(',').map(Number) as [number, number];
      chunk.group.position.x += dx;
      chunk.group.position.z += dz;
      moved.set(chunkKey(cx + dx / size, cz + dz / size), chunk);
    }
    this.loaded.clear();
    for (const [key, chunk] of moved) this.loaded.set(key, chunk);
  }

  private build(cx: number, cz: number): LoadedChunk {
    const size = this.world.chunkSize;
    const map = this.world.chunkMap(cx, cz); // the data, wrapped round the world
    const group = new Group();
    const terrain = new Group();
    group.add(terrain);
    terrain.add(buildTerrainMesh(map, this.theme));
    const sparkles = buildSparkles(map, this.theme, {
      pixelRatio: this.pixelRatio,
      rippleDirection: rippleDirectionForSeed(this.world.seed), // one direction for the whole world
    });
    sparkles.update(this.lastTime);
    terrain.add(sparkles.root);

    // Collectibles ride in their own group so they are not squashed with the terrain.
    let layer: CollectibleLayer | null = null;
    const extra = this.extras.collectibles;
    if (extra) {
      const items = extra.field.inChunk(cx, cz);
      if (items.length > 0) {
        const worldSize = this.world.size;
        layer = buildCollectibleLayer(
          items,
          (item) => ({
            column: (((item.column - cx * size) % worldSize) + worldSize) % worldSize,
            row: (((item.row - cz * size) % worldSize) + worldSize) % worldSize,
          }),
          (column, row) => tileHeight(map.levels[row * size + column] ?? 0),
          size,
          this.theme,
          extra.progress,
        );
        group.add(layer.root);
      }
    }
    // The mesh is built centred on its own origin, so move it to the middle of
    // where this chunk sits in space (not wrapped).
    group.position.set(cx * size + size / 2, 0, cz * size + size / 2);
    this.root.add(group);
    return { group, terrain, sparkles, layer };
  }
}

/**
 * Free the graphics memory behind everything under `object`. Three.js does
 * not do this when an object is merely removed from the scene: geometries and
 * materials live on the graphics card until told to go. Forgetting is a
 * classic slow leak that only shows after minutes of play.
 */
function disposeTree(object: Object3D): void {
  object.traverse((child) => {
    const mesh = child as Mesh;
    mesh.geometry?.dispose();
    const material = mesh.material;
    if (Array.isArray(material)) for (const m of material) m.dispose();
    else material?.dispose();
    // An InstancedMesh also owns its per-instance buffers.
    (child as { dispose?: () => void }).dispose?.();
  });
}
