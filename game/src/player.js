// player.js — the survivor: movement, axe swings, gathering, eating,
// building, hunger and health. Everything the player can do lives here.

import { CONFIG } from './config.js';
import {
  SPAWN,
  nearestResource,
  buildCampfire,
  buildSpikeWall,
  resolveWorldCollisions,
  inPond,
} from './world.js';

/** A fresh survivor at the spawn clearing, pockets empty. */
export function createPlayer() {
  return {
    x: SPAWN.x,
    y: SPAWN.y,
    radius: CONFIG.playerRadius,
    facing: -Math.PI / 2,
    moving: false,
    health: CONFIG.playerMaxHealth,
    maxHealth: CONFIG.playerMaxHealth,
    hunger: CONFIG.playerMaxHunger,
    maxHunger: CONFIG.playerMaxHunger,
    wood: 0,
    stone: 0,
    berries: 0,
    meat: 0,
    swingTimer: 0,
    swingCooldown: 0,
    swingTarget: null,
    hurtFlash: 0,
    buildMode: null, // null | 'campfire' | 'wall'
    stepTimer: 0,
  };
}

/** Can the player afford this build? */
export function canAfford(player, cost) {
  return player.wood >= (cost.wood || 0) && player.stone >= (cost.stone || 0);
}

/** Pay a build cost out of the inventory. */
export function payCost(player, cost) {
  player.wood -= cost.wood || 0;
  player.stone -= cost.stone || 0;
}

/** Move with WASD/arrows, pushed out of trees, rocks and walls. */
export function movePlayer(player, world, input, dt) {
  let dx = 0;
  let dy = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  player.moving = dx !== 0 || dy !== 0;
  if (!player.moving) return;
  const len = Math.hypot(dx, dy);
  dx /= len;
  dy /= len;
  player.facing = Math.atan2(dy, dx);
  let speed = CONFIG.playerSpeed;
  if (inPond(player.x, player.y)) speed *= 0.55; // wading is slow
  const next = resolveWorldCollisions(
    world,
    player.x + dx * speed * dt,
    player.y + dy * speed * dt,
    player.radius,
  );
  player.x = next.x;
  player.y = next.y;
  player.stepTimer -= dt;
}

/** Start an axe swing toward a world point (mouse click or Space). */
export function startAxeSwing(player, worldX, worldY) {
  if (player.swingCooldown > 0) return false;
  player.swingCooldown = CONFIG.axeCooldownSeconds;
  player.swingTimer = 0.28;
  player.facing = Math.atan2(worldY - player.y, worldX - player.x);
  return true;
}

/**
 * Resolve a swing that just started: chop the nearest resource in reach,
 * or hit a wolf in the axe arc. Returns a small event for sound/particles.
 */
export function resolveAxeSwing(game) {
  const { player, world } = game;
  const resource = nearestResource(world, player.x, player.y, CONFIG.gatherRange);
  if (resource) {
    return chopResource(game, resource);
  }
  const hitWolf = game.wolves.find((wolf) => {
    if (wolf.dead) return false;
    const d = Math.hypot(wolf.x - player.x, wolf.y - player.y);
    if (d > CONFIG.axeReach + wolf.radius) return false;
    const angle = Math.atan2(wolf.y - player.y, wolf.x - player.x);
    let diff = Math.abs(angle - player.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    return diff < CONFIG.axeArcRadians / 2 + 0.35;
  });
  if (hitWolf) return hitWolfWithAxe(game, hitWolf);
  return { type: 'swing-miss' };
}

function chopResource(game, resource) {
  const { player } = game;
  if (resource.kind === 'tree') {
    resource.chopsLeft -= 1;
    player.wood += CONFIG.woodPerChop;
    game.stats.gathered += 1;
    if (resource.chopsLeft <= 0) {
      player.wood += CONFIG.woodBonusOnFell;
      game.stats.gathered += CONFIG.woodBonusOnFell;
      game.addFloater(resource.x, resource.y - 30, `+${CONFIG.woodPerChop + CONFIG.woodBonusOnFell} WOOD`, '#c98f4e');
    } else {
      game.addFloater(resource.x, resource.y - 30, `+${CONFIG.woodPerChop} WOOD`, '#c98f4e');
    }
    game.spawnChips(resource.x, resource.y, '#8a5a2b');
    return { type: 'chop-wood', x: resource.x, y: resource.y };
  }
  if (resource.kind === 'rock') {
    resource.hitsLeft -= 1;
    player.stone += CONFIG.stonePerHit;
    game.stats.gathered += 1;
    game.addFloater(resource.x, resource.y - 26, `+${CONFIG.stonePerHit} STONE`, '#b9bcc4');
    game.spawnChips(resource.x, resource.y, '#9a9aa1');
    return { type: 'chop-stone', x: resource.x, y: resource.y };
  }
  // Berry bush: one gather strips the berries.
  const gained = resource.berriesLeft;
  resource.berriesLeft = 0;
  resource.regrowTimer = 0;
  player.berries += gained;
  game.stats.gathered += gained;
  game.addFloater(resource.x, resource.y - 28, `+${gained} BERRIES`, '#b678e8');
  game.spawnChips(resource.x, resource.y, '#7a4aa8');
  return { type: 'gather-berries', x: resource.x, y: resource.y };
}

function hitWolfWithAxe(game, wolf) {
  const { player } = game;
  wolf.health -= CONFIG.axeDamage;
  const kx = (wolf.x - player.x) / Math.max(1, Math.hypot(wolf.x - player.x, wolf.y - player.y));
  const ky = (wolf.y - player.y) / Math.max(1, Math.hypot(wolf.x - player.x, wolf.y - player.y));
  wolf.x += kx * 26;
  wolf.y += ky * 26;
  wolf.flash = 0.15;
  game.stats.wolvesFought += 1;
  game.addFloater(wolf.x, wolf.y - 26, `-${CONFIG.axeDamage}`, '#ff6b5e');
  game.spawnChips(wolf.x, wolf.y, '#ff6b5e');
  if (wolf.health <= 0) {
    wolf.dead = true;
    game.stats.wolvesSlain += 1;
  }
  return { type: 'hit-wolf', x: wolf.x, y: wolf.y, slain: wolf.dead };
}

/** Eat a berry (E): restores hunger. Returns true when something was eaten. */
export function eatBerry(player) {
  if (player.berries <= 0) return false;
  player.berries -= 1;
  player.hunger = Math.min(player.maxHunger, player.hunger + CONFIG.berryHunger);
  return true;
}

/** Eat cooked meat (Q): restores much more hunger. */
export function eatMeat(player) {
  if (player.meat <= 0) return false;
  player.meat -= 1;
  player.hunger = Math.min(player.maxHunger, player.hunger + CONFIG.meatHunger);
  return true;
}

/** Place the selected building at a world point. Returns the built thing or null. */
export function placeBuild(game, worldX, worldY) {
  const { player, world } = game;
  if (!player.buildMode) return null;
  const dist = Math.hypot(worldX - player.x, worldY - player.y);
  if (dist > CONFIG.buildPlaceRange) return null;
  if (player.buildMode === 'campfire') {
    if (!canAfford(player, CONFIG.campfireCost)) return null;
    payCost(player, CONFIG.campfireCost);
    const fire = buildCampfire(world, worldX, worldY);
    game.stats.built += 1;
    player.buildMode = null;
    return { type: 'built-campfire', thing: fire };
  }
  if (player.buildMode === 'wall') {
    if (!canAfford(player, CONFIG.wallCost)) return null;
    payCost(player, CONFIG.wallCost);
    const wall = buildSpikeWall(world, worldX, worldY);
    game.stats.built += 1;
    player.buildMode = null;
    return { type: 'built-wall', thing: wall };
  }
  return null;
}

/** Pick up meat lying on the ground near the player. */
export function collectNearbyPickups(game) {
  const { player, world } = game;
  for (let i = world.pickups.length - 1; i >= 0; i--) {
    const pickup = world.pickups[i];
    if (Math.hypot(pickup.x - player.x, pickup.y - player.y) < 34) {
      player.meat += pickup.amount;
      game.addFloater(pickup.x, pickup.y - 20, `+${pickup.amount} MEAT`, '#e07856');
      world.pickups.splice(i, 1);
    }
  }
}

/** Hunger, starvation and campfire healing, ticked every frame. */
export function updatePlayerNeeds(game, dt, night) {
  const { player, world } = game;
  const drain = night ? CONFIG.hungerDrainNight : CONFIG.hungerDrainDay;
  player.hunger = Math.max(0, player.hunger - drain * dt);
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - CONFIG.starveHealthDrain * dt);
  }
  const nearFire = world.campfires.some(
    (fire) => fire.lit && Math.hypot(fire.x - player.x, fire.y - player.y) < CONFIG.campfireHealRadius,
  );
  if (nearFire && player.hunger > 30 && player.health > 0) {
    player.health = Math.min(player.maxHealth, player.health + CONFIG.campfireHealRate * dt);
  }
  if (player.swingCooldown > 0) player.swingCooldown -= dt;
  if (player.swingTimer > 0) player.swingTimer -= dt;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
}
