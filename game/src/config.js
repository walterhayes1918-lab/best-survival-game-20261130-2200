// config.js — every tunable number for EMBERWOOD: Survive the Long Night.
// One place holds the balance so the day/night rhythm, costs and danger
// can be tuned without touching the systems that use them.

export const CONFIG = {
  // Canvas and world.
  viewWidth: 1280,
  viewHeight: 720,
  worldWidth: 2400,
  worldHeight: 1800,

  // A full day lasts 90 seconds: bright day, then dusk, then a dark night.
  dayLengthSeconds: 90,
  duskStartSeconds: 55,
  nightStartSeconds: 70,
  // Survive until the dawn of this day to win.
  winDay: 4,

  // Player.
  playerRadius: 16,
  playerSpeed: 175,
  playerMaxHealth: 100,
  playerMaxHunger: 100,
  // Hunger drains this fast (points per second); faster at night.
  hungerDrainDay: 0.32,
  hungerDrainNight: 0.62,
  starveHealthDrain: 2.2,
  // Health regained per second while standing near a lit campfire and fed.
  campfireHealRate: 2.5,
  campfireHealRadius: 210,
  campfireLightRadius: 290,
  playerLightRadius: 170,
  // Axe swing: reach, arc, damage, cooldown.
  axeReach: 78,
  axeArcRadians: 1.9,
  axeDamage: 25,
  axeCooldownSeconds: 0.34,
  gatherRange: 84,

  // Resources.
  treeChops: 3,
  woodPerChop: 1,
  woodBonusOnFell: 2,
  rockHits: 3,
  stonePerHit: 1,
  berriesPerBush: 3,
  bushRegrowSeconds: 55,
  berryHunger: 26,
  meatHunger: 46,

  // Building costs.
  campfireCost: { wood: 6, stone: 3 },
  wallCost: { wood: 4 },
  wallRadius: 26,
  wallMaxHealth: 60,
  buildPlaceRange: 150,

  // Wolves.
  wolfRadius: 15,
  wolfMaxHealth: 50,
  wolfBaseSpeed: 118,
  wolfSpeedPerDay: 9,
  wolfDamage: 8,
  wolfAttackCooldownSeconds: 1.0,
  wolfBiteRange: 30,
  // Wolves keep this far from a lit campfire unless the player is close.
  wolfFireKeepAway: 235,
  wolfFireBraveRange: 185,
  meatDropMin: 1,
  meatDropMax: 2,

  // World counts (seeded, so the same seed always grows the same forest).
  treeCount: 64,
  rockCount: 26,
  bushCount: 18,
  grassTuftCount: 320,
  flowerCount: 60,

  // Pond.
  pondX: 1780,
  pondY: 420,
  pondRadiusX: 190,
  pondRadiusY: 120,

  // Ambient particles.
  fireflyCount: 26,
  leafCount: 22,
};

// Costs as a short label for the build menu.
export function costLabel(cost) {
  const parts = [];
  if (cost.wood) parts.push(`${cost.wood} wood`);
  if (cost.stone) parts.push(`${cost.stone} stone`);
  return parts.join(' + ');
}

// Seconds into the current day, 0 at dawn.
export function timeOfDay(game) {
  return game.elapsedSeconds % CONFIG.dayLengthSeconds;
}

// 0 = dawn, 1 = just before the next dawn.
export function dayFraction(game) {
  return timeOfDay(game) / CONFIG.dayLengthSeconds;
}

// True while the sun is down.
export function isNight(game) {
  return timeOfDay(game) >= CONFIG.nightStartSeconds;
}

// True during the orange dusk band before night.
export function isDusk(game) {
  const t = timeOfDay(game);
  return t >= CONFIG.duskStartSeconds && t < CONFIG.nightStartSeconds;
}

// 0 in full daylight, 1 in full night; used for the darkness overlay.
export function darknessLevel(game) {
  const t = timeOfDay(game);
  if (t < CONFIG.duskStartSeconds) return 0;
  if (t < CONFIG.nightStartSeconds) {
    return (t - CONFIG.duskStartSeconds) / (CONFIG.nightStartSeconds - CONFIG.duskStartSeconds);
  }
  return 1;
}
