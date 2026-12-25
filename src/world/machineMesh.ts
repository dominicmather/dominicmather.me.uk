// Drawing the machine (M9): a chunky octagonal cabinet on a base, a glowing
// trim ring, a hopper on top and a gem floating above it that turns and bobs.
// It is built from the same simple solids as everything else.
//
// What it does when you play:
//   appear(true)  rises from the ground with a springy overshoot (level 8)
//   setNear(true) the trim glows brighter when he is close enough to use it
//   nudge()       a gentle wobble: "not yet, you are too short" (level 8)
//   update(dt)    the gem turns and bobs, always

import {
  CylinderGeometry,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  TorusGeometry,
} from 'three';

import type { Theme } from '../theme.ts';

export interface MachineView {
  /** Add to the scene. Move it with `root.position`. */
  readonly root: Group;
  /** Show it. With `animate` it rises with a spring; without, it is simply there. */
  appear(animate: boolean): void;
  readonly shown: boolean;
  /** Is he close enough to use it? Brightens the trim. */
  setNear(near: boolean): void;
  /** A friendly wobble. */
  nudge(): void;
  /** A purchase was made: the gem spins up for a moment. */
  celebrate(): void;
  update(dt: number): void;
  setTheme(theme: Theme): void;
}

const APPEAR_SECONDS = 0.9;
const NUDGE_SECONDS = 0.6;

function easeOutBack(t: number): number {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
}

export function buildMachineMesh(theme: Theme): MachineView {
  const bodyMaterial = new MeshStandardMaterial({ color: theme.machine.body, roughness: 0.6, metalness: 0.1 });
  const trimMaterial = new MeshStandardMaterial({
    color: theme.machine.trim,
    emissive: theme.machine.trim,
    emissiveIntensity: 0.5,
    roughness: 0.4,
  });
  const gemMaterial = new MeshBasicMaterial({ color: theme.machine.gem });
  const edgeMaterial = new LineBasicMaterial({ color: theme.edge });

  const root = new Group();
  const machine = new Group(); // everything that wobbles and scales as one
  root.add(machine);

  const solid = (geometry: CylinderGeometry, material: MeshStandardMaterial, y: number): Group => {
    const group = new Group();
    group.add(new Mesh(geometry, material), new LineSegments(new EdgesGeometry(geometry), edgeMaterial));
    group.position.y = y;
    return group;
  };

  // Heights: base 0.3, cabinet 0.7, hopper 0.28 (so the top is at 1.28).
  machine.add(solid(new CylinderGeometry(0.5, 0.55, 0.3, 8), bodyMaterial, 0.15));
  machine.add(solid(new CylinderGeometry(0.38, 0.42, 0.7, 8), bodyMaterial, 0.65));
  machine.add(solid(new CylinderGeometry(0.36, 0.14, 0.28, 8, 1, true), bodyMaterial, 1.14));

  // The glowing trim: a flat ring round the cabinet.
  const ring = new Mesh(new TorusGeometry(0.44, 0.04, 6, 24), trimMaterial);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.5;
  machine.add(ring);
  const ring2 = new Mesh(new TorusGeometry(0.42, 0.03, 6, 24), trimMaterial);
  ring2.rotation.x = Math.PI / 2;
  ring2.position.y = 0.85;
  machine.add(ring2);

  // The gem above the hopper: the same octahedron shape as a collectible.
  const gem = new Group();
  gem.add(new Mesh(new OctahedronGeometry(0.17), gemMaterial));
  const GEM_Y = 1.62;
  gem.position.y = GEM_Y;
  machine.add(gem);

  let shown = false;
  let appearTime = APPEAR_SECONDS; // APPEAR_SECONDS means "finished"
  let nudgeTime = NUDGE_SECONDS;
  let spin = 0;
  let spinBoost = 0;
  let near = false;
  let glow = 0.5;
  let time = 0;
  root.visible = false;

  return {
    root,
    get shown() {
      return shown;
    },
    appear(animate) {
      if (shown) return;
      shown = true;
      root.visible = true;
      appearTime = animate ? 0 : APPEAR_SECONDS;
      machine.scale.setScalar(animate ? 0.0001 : 1);
    },
    setNear(value) {
      near = value;
    },
    nudge() {
      nudgeTime = 0;
    },
    celebrate() {
      spinBoost = 1;
    },
    update(dt) {
      time += dt;
      if (!shown) return;
      if (appearTime < APPEAR_SECONDS) {
        appearTime = Math.min(APPEAR_SECONDS, appearTime + dt);
        machine.scale.setScalar(Math.max(0.0001, easeOutBack(appearTime / APPEAR_SECONDS)));
      }
      // Wobble: a quick sideways rock that dies away.
      if (nudgeTime < NUDGE_SECONDS) {
        nudgeTime = Math.min(NUDGE_SECONDS, nudgeTime + dt);
        const left = 1 - nudgeTime / NUDGE_SECONDS;
        machine.rotation.z = Math.sin(nudgeTime * 28) * 0.12 * left;
      } else {
        machine.rotation.z = 0;
      }
      spinBoost = Math.max(0, spinBoost - dt * 1.2);
      spin += dt * (1.2 + spinBoost * 10);
      gem.rotation.y = spin;
      gem.position.y = GEM_Y + Math.sin(time * 2) * 0.06;
      // The trim breathes gently, and glows brighter when he is close.
      const target = (near ? 1.4 : 0.5) + Math.sin(time * 3) * 0.1;
      glow = MathUtils.lerp(glow, target, Math.min(1, dt * 8));
      trimMaterial.emissiveIntensity = glow;
    },
    setTheme(next) {
      bodyMaterial.color.set(next.machine.body);
      trimMaterial.color.set(next.machine.trim);
      trimMaterial.emissive.set(next.machine.trim);
      gemMaterial.color.set(next.machine.gem);
      edgeMaterial.color.set(next.edge);
    },
  };
}
