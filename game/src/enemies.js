// enemies.js — the wolves: night spawns, the hunt, bites and meat drops.
// Wolves are the night's threat: they circle the campfire's light, press
// the player, chew through spike walls, and drop meat when slain.

import { CONFIG } from './config.js';
import { dropMeatPickup, removeBrokenWalls } from './world.js';

/** A fresh wolf at the edge of the dark, already hunting. */
export function createWolf(x, y, day) {
  return {
    kind: 'wolf',
    x, y,
    radius: CONFIG.wolfRadius,
    health: CONFIG.wolfMaxHealth,
    maxHealth: CONFIG.wolfMaxHealth,
    speed: CONFIG.wolfBaseSpeed + CONFIG.wolfSpeedPerDay * (day - 1),
    damage: CONFIG.wolfDamage,
    attackCooldown: 0,
    flash: 0,
    dead: false,
    growlTimer: 1 + Math.random() * 2,
    wanderAngle: Math.random() * Math.PI * 2,
  };
}

/** How many wolves the night should hold on this day. */
export function wolvesForNight(day) {
  return Math.min(6, 1 + day);
}

/**
 * Spawn the night's wolves around the player, just outside the light,
 * from a seeded stream so a staged night always looks the same.
 */
export function spawnNightWolves(game, random) {
  const { player } = game;
  const count = wolvesForNight(game.day);
  const spawned = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + random() * 0.6;
    const dist = 520 + random() * 180;
    const x = player.x + Math.cos(angle) * dist;
    const y = player.y + Math.sin(angle) * dist;
    const wolf = createWolf(
      Math.max(40, Math.min(CONFIG.worldWidth - 40, x)),
      Math.max(40, Math.min(CONFIG.worldHeight - 40, y)),
      game.day,
    );
    game.wolves.push(wolf);
    spawned.push(wolf);
  }
  return spawned;
}

/** The nearest lit campfire to a point, or null. */
function nearestLitFire(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const fire of world.campfires) {
    if (!fire.lit) continue;
    const d = Math.hypot(fire.x - x, fire.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = fire;
    }
  }
  return best ? { fire: best, dist: bestDist } : null;
}

/** One wolf's step: stalk the player, shy from firelight, bite or chew. */
export function updateWolf(game, wolf, dt) {
  const { player, world } = game;
  if (wolf.attackCooldown > 0) wolf.attackCooldown -= dt;
  if (wolf.flash > 0) wolf.flash -= dt;
  if (wolf.growlTimer > 0) wolf.growlTimer -= dt;

  const dx = player.x - wolf.x;
  const dy = player.y - wolf.y;
  const distToPlayer = Math.hypot(dx, dy) || 1;
  const dirX = dx / distToPlayer;
  const dirY = dy / distToPlayer;

  // A lit campfire holds wolves at bay — unless the player is close by.
  const fire = nearestLitFire(world, wolf.x, wolf.y);
  if (fire && fire.dist < CONFIG.wolfFireKeepAway && distToPlayer > CONFIG.wolfFireBraveRange) {
    // Circle the firelight instead of charging through it.
    const fx = wolf.x - fire.fire.x;
    const fy = wolf.y - fire.fire.y;
    const fd = Math.hypot(fx, fy) || 1;
    const tangentX = -fy / fd;
    const tangentY = fx / fd;
    wolf.x += tangentX * wolf.speed * 0.55 * dt;
    wolf.y += tangentY * wolf.speed * 0.55 * dt;
    if (fd < CONFIG.wolfFireKeepAway - 12) {
      wolf.x += (fx / fd) * wolf.speed * 0.5 * dt;
      wolf.y += (fy / fd) * wolf.speed * 0.5 * dt;
    }
    return;
  }

  // A spike wall in the way gets chewed instead of walked through.
  const blockingWall = world.walls.find((wall) => {
    const d = Math.hypot(wall.x - wolf.x, wall.y - wolf.y);
    return d < wall.radius + wolf.radius + 6 && distToPlayer > wall.radius + 40;
  });
  if (blockingWall) {
    if (wolf.attackCooldown <= 0) {
      blockingWall.health -= wolf.damage;
      wolf.attackCooldown = CONFIG.wolfAttackCooldownSeconds;
      game.spawnChips(blockingWall.x, blockingWall.y, '#c9a35e');
      game.audio.play('wall-hit');
    }
    return;
  }

  // Close enough to bite.
  if (distToPlayer < CONFIG.wolfBiteRange + wolf.radius) {
    if (wolf.attackCooldown <= 0) {
      wolf.attackCooldown = CONFIG.wolfAttackCooldownSeconds;
      player.health = Math.max(0, player.health - wolf.damage);
      player.hurtFlash = 0.35;
      game.addFloater(player.x, player.y - 30, `-${wolf.damage}`, '#ff6b5e');
      game.spawnChips(player.x, player.y, '#ff6b5e');
      game.audio.play('hurt');
      game.shake(5);
    }
    return;
  }

  // Otherwise, run the player down.
  wolf.x += dirX * wolf.speed * dt;
  wolf.y += dirY * wolf.speed * dt;
  wolf.x = Math.max(30, Math.min(CONFIG.worldWidth - 30, wolf.x));
  wolf.y = Math.max(30, Math.min(CONFIG.worldHeight - 30, wolf.y));
}

/** Tick every wolf; dead ones drop meat and are cleared away. */
export function updateWolves(game, dt) {
  for (const wolf of game.wolves) {
    if (!wolf.dead) updateWolf(game, wolf, dt);
  }
  for (let i = game.wolves.length - 1; i >= 0; i--) {
    const wolf = game.wolves[i];
    if (wolf.dead) {
      const meat = CONFIG.meatDropMin + Math.floor(Math.random() * (CONFIG.meatDropMax - CONFIG.meatDropMin + 1));
      dropMeatPickup(game.world, wolf.x, wolf.y, meat);
      game.audio.play('wolf-die');
      game.wolves.splice(i, 1);
    }
  }
  removeBrokenWalls(game.world);
}
