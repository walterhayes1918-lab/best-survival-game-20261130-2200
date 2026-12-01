// world.js — the seeded forest: generation, resources and buildings.
// Trees, rocks and berry bushes are the gatherable resources; campfires
// and spike walls are what the player builds from them.

import { CONFIG } from './config.js';
import { createSeededRandom, makeDice } from './random.js';

/** A clearing near the spawn point, kept free of trees and rocks. */
export const SPAWN = { x: 1200, y: 1050 };

function farFromSpawnAndPond(x, y, margin) {
  const ds = Math.hypot(x - SPAWN.x, y - SPAWN.y);
  const dp = Math.hypot((x - CONFIG.pondX) / CONFIG.pondRadiusX, (y - CONFIG.pondY) / CONFIG.pondRadiusY);
  return ds > margin && dp > 1.25;
}

/** Grow the whole world from one seed. Deterministic: same seed, same forest. */
export function generateWorld(seed) {
  const random = createSeededRandom(seed);
  const dice = makeDice(random);
  const world = {
    seed,
    trees: [],
    rocks: [],
    bushes: [],
    grassTufts: [],
    flowers: [],
    campfires: [],
    walls: [],
    pickups: [],
  };

  for (let i = 0; i < CONFIG.treeCount; i++) {
    const x = dice.range(80, CONFIG.worldWidth - 80);
    const y = dice.range(80, CONFIG.worldHeight - 80);
    if (!farFromSpawnAndPond(x, y, 190)) continue;
    world.trees.push({
      id: `tree-${i}`,
      kind: 'tree',
      x, y,
      radius: dice.range(17, 23),
      chopsLeft: CONFIG.treeChops,
      swayPhase: dice.range(0, Math.PI * 2),
      tint: dice.pick(['#2e6b34', '#357a3a', '#2a5f30']),
    });
  }

  for (let i = 0; i < CONFIG.rockCount; i++) {
    const x = dice.range(80, CONFIG.worldWidth - 80);
    const y = dice.range(80, CONFIG.worldHeight - 80);
    if (!farFromSpawnAndPond(x, y, 170)) continue;
    world.rocks.push({
      id: `rock-${i}`,
      kind: 'rock',
      x, y,
      radius: dice.range(15, 24),
      hitsLeft: CONFIG.rockHits,
      tint: dice.pick(['#8d8d94', '#7d7d84', '#9a9aa1']),
    });
  }

  for (let i = 0; i < CONFIG.bushCount; i++) {
    const x = dice.range(90, CONFIG.worldWidth - 90);
    const y = dice.range(90, CONFIG.worldHeight - 90);
    if (!farFromSpawnAndPond(x, y, 150)) continue;
    world.bushes.push({
      id: `bush-${i}`,
      kind: 'bush',
      x, y,
      radius: 20,
      berriesLeft: CONFIG.berriesPerBush,
      regrowTimer: 0,
      tint: '#3d7a35',
    });
  }

  for (let i = 0; i < CONFIG.grassTuftCount; i++) {
    world.grassTufts.push({
      x: dice.range(20, CONFIG.worldWidth - 20),
      y: dice.range(20, CONFIG.worldHeight - 20),
      lean: dice.range(-0.5, 0.5),
      size: dice.range(5, 10),
    });
  }

  for (let i = 0; i < CONFIG.flowerCount; i++) {
    world.flowers.push({
      x: dice.range(30, CONFIG.worldWidth - 30),
      y: dice.range(30, CONFIG.worldHeight - 30),
      color: dice.pick(['#e8a2c0', '#f2d06b', '#ffffff', '#c99df0']),
    });
  }

  return world;
}

/** Is a point inside the pond? Wading there slows the player. */
export function inPond(x, y) {
  const nx = (x - CONFIG.pondX) / CONFIG.pondRadiusX;
  const ny = (y - CONFIG.pondY) / CONFIG.pondRadiusY;
  return nx * nx + ny * ny < 1;
}

/** The nearest gatherable resource within range of a point, or null. */
export function nearestResource(world, x, y, range) {
  let best = null;
  let bestDist = range;
  const consider = (node) => {
    const d = Math.hypot(node.x - x, node.y - y) - node.radius;
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  };
  for (const tree of world.trees) if (tree.chopsLeft > 0) consider(tree);
  for (const rock of world.rocks) if (rock.hitsLeft > 0) consider(rock);
  for (const bush of world.bushes) if (bush.berriesLeft > 0) consider(bush);
  return best;
}

/** Regrow berries on empty bushes as time passes. */
export function updateBushRegrowth(world, dt) {
  for (const bush of world.bushes) {
    if (bush.berriesLeft === 0) {
      bush.regrowTimer += dt;
      if (bush.regrowTimer >= CONFIG.bushRegrowSeconds) {
        bush.berriesLeft = CONFIG.berriesPerBush;
        bush.regrowTimer = 0;
      }
    }
  }
}

/** Drop a meat pickup on the ground where a wolf fell. */
export function dropMeatPickup(world, x, y, amount) {
  world.pickups.push({ kind: 'meat', x, y, amount, bobPhase: Math.random() * Math.PI * 2 });
}

/** A lit campfire: the player's safe light in the dark. */
export function buildCampfire(world, x, y) {
  const fire = { id: `fire-${world.campfires.length}`, kind: 'campfire', x, y, radius: 22, lit: true, flicker: 0 };
  world.campfires.push(fire);
  return fire;
}

/** A spike wall: blocks wolves and soaks their bites. */
export function buildSpikeWall(world, x, y) {
  const wall = {
    id: `wall-${world.walls.length}`,
    kind: 'wall',
    x, y,
    radius: CONFIG.wallRadius,
    health: CONFIG.wallMaxHealth,
    maxHealth: CONFIG.wallMaxHealth,
  };
  world.walls.push(wall);
  return wall;
}

/** Remove a wall that the wolves chewed through. */
export function removeBrokenWalls(world) {
  world.walls = world.walls.filter((wall) => wall.health > 0);
}

/** Circle collision against trees, rocks and walls; returns a corrected position. */
export function resolveWorldCollisions(world, x, y, radius) {
  const solids = [];
  for (const tree of world.trees) if (tree.chopsLeft > 0) solids.push(tree);
  for (const rock of world.rocks) if (rock.hitsLeft > 0) solids.push(rock);
  for (const wall of world.walls) solids.push(wall);
  for (const solid of solids) {
    const dx = x - solid.x;
    const dy = y - solid.y;
    const dist = Math.hypot(dx, dy);
    const min = radius + solid.radius * 0.82;
    if (dist > 0.001 && dist < min) {
      const push = (min - dist) / dist;
      x += dx * push;
      y += dy * push;
    }
  }
  x = Math.max(30, Math.min(CONFIG.worldWidth - 30, x));
  y = Math.max(30, Math.min(CONFIG.worldHeight - 30, y));
  return { x, y };
}
