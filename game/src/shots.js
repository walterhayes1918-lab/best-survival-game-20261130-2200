// shots.js — deterministic staged states for screenshots.
// ?shot=day | night | build | end with ?seed= freezes one readable moment:
// the same seed always stages the same scene, so a screenshot is a real
// render of the game's own code, taken at a moment the maker chose.

import { CONFIG } from './config.js';
import { createSeededRandom } from './random.js';
import { createWolf } from './enemies.js';
import { buildCampfire, buildSpikeWall } from './world.js';

/** Read the shot and seed from the page URL. */
export function readShotParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seedRaw = params.get('seed');
  const seed = seedRaw === null || seedRaw === '' ? 1 : Number(seedRaw) || 1;
  return { shot, seed };
}

/**
 * Stage one frozen moment. The simulation is paused (game.frozen = true)
 * so the frame the screenshot catches is exactly the staged one.
 */
export function applyShotState(game, shot) {
  const p = game.player;
  const random = createSeededRandom(game.seed * 7919 + 13);
  game.frozen = true;

  if (shot === 'day') {
    // Mid-day: the survivor mid-chop on a tree, pockets already filling.
    game.elapsedSeconds = 24;
    game.day = 1;
    game.phase = 'playing';
    p.wood = 8;
    p.stone = 5;
    p.berries = 4;
    p.meat = 1;
    p.health = 92;
    p.hunger = 78;
    const tree = game.world.trees.find((t) => t.chopsLeft > 0 && Math.hypot(t.x - p.x, t.y - p.y) < 900)
      || game.world.trees[0];
    p.x = tree.x - 46;
    p.y = tree.y + 30;
    p.facing = Math.atan2(tree.y - p.y, tree.x - p.x);
    p.swingTimer = 0.2;
    p.swingCooldown = 0.2;
    game.objective = 'Daylight. Gather, build walls, and be ready for the wolves.';
    return;
  }

  if (shot === 'night') {
    // Night, the cover shot: a lit campfire, three wolves closing in,
    // the survivor with axe raised, HUD full.
    game.elapsedSeconds = 79;
    game.day = 2;
    game.phase = 'playing';
    p.wood = 11;
    p.stone = 6;
    p.berries = 2;
    p.meat = 3;
    p.health = 78;
    p.hunger = 55;
    const fire = buildCampfire(game.world, p.x + 70, p.y - 40);
    fire.flicker = 1.3;
    const spots = [
      { dx: 165, dy: -105 },
      { dx: -155, dy: -130 },
      { dx: 75, dy: 185 },
    ];
    for (const spot of spots) {
      const wolf = createWolf(p.x + spot.dx, p.y + spot.dy, game.day);
      wolf.growlTimer = 0;
      game.wolves.push(wolf);
    }
    p.facing = Math.atan2(game.wolves[0].y - p.y, game.wolves[0].x - p.x);
    p.swingTimer = 0.22;
    game.objective = 'Night! Hold the firelight — wolves hunt until dawn.';
    game.stats.wolvesFought = 4;
    game.stats.wolvesSlain = 2;
    game.stats.gathered = 41;
    return;
  }

  if (shot === 'build') {
    // Daytime building: campfire lit, spike wall raised, build menu open.
    game.elapsedSeconds = 32;
    game.day = 1;
    game.phase = 'playing';
    p.wood = 4;
    p.stone = 2;
    p.berries = 6;
    p.meat = 0;
    p.health = 100;
    p.hunger = 86;
    buildCampfire(game.world, p.x + 80, p.y - 30);
    buildSpikeWall(game.world, p.x - 60, p.y - 70);
    buildSpikeWall(game.world, p.x - 110, p.y + 20);
    p.buildMode = 'wall';
    p.facing = -Math.PI / 4;
    game.objective = 'Daylight. Gather, build walls, and be ready for the wolves.';
    game.stats.built = 3;
    game.stats.gathered = 26;
    return;
  }

  if (shot === 'end') {
    // The victory screen, with a finished run's stats behind it.
    game.elapsedSeconds = 0;
    game.day = 4;
    game.phase = 'victory';
    p.wood = 9;
    p.stone = 4;
    p.berries = 3;
    p.meat = 5;
    p.health = 64;
    p.hunger = 58;
    buildCampfire(game.world, p.x + 70, p.y - 40);
    game.objective = 'You survived — Emberwood is yours.';
    game.stats.daysSurvived = 3;
    game.stats.gathered = 118;
    game.stats.built = 7;
    game.stats.wolvesFought = 11;
    game.stats.wolvesSlain = 8;
    return;
  }

  // Unknown ?shot=: leave the game unstaged and playable.
  game.frozen = false;
}
