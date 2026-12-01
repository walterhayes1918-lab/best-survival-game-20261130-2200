// ui.js — the HUD's logic: what the objective line says, and which
// on-screen button a click lands on. Drawing lives in render.js; this
// module decides what the interface means.

import { CONFIG, isNight, isDusk, costLabel } from './config.js';
import { canAfford } from './player.js';
import { pointInRect } from './input.js';

/** The objective line: one clear job for this moment of the game. */
export function computeObjective(game) {
  const p = game.player;
  if (game.phase === 'victory') return 'You survived — Emberwood is yours.';
  if (game.phase === 'gameover') return 'The forest claims another wanderer.';
  if (isNight(game)) {
    if (game.world.campfires.length === 0) return 'Night! No fire lit — fight the wolves or run!';
    if (p.health < 40) return 'Night! Stay by the fire and heal — the wolves are circling.';
    return 'Night! Hold the firelight — wolves hunt until dawn.';
  }
  if (isDusk(game)) {
    return game.world.campfires.length === 0
      ? 'Dusk! Build a campfire before dark — wolves come at night.'
      : 'Dusk! Eat, heal by the fire, and ready your axe.';
  }
  if (game.world.campfires.length === 0) {
    return `Gather ${costLabel(CONFIG.campfireCost)} — build a campfire before nightfall.`;
  }
  if (p.hunger < 35) return 'Daylight. Eat berries or meat — hunger is falling.';
  if (game.day >= 3) return 'Last day! Stock up — one more night until the dawn of Day 4.';
  return 'Daylight. Gather, build walls, and be ready for the wolves.';
}

/**
 * Handle a click on HUD chrome: mute, pause, build buttons.
 * Returns true when a button consumed the click.
 */
export function handleUiClick(game, x, y) {
  const rects = game.uiRects;
  if (rects.mute && pointInRect(x, y, rects.mute)) {
    game.audio.setMuted(!game.audio.muted);
    return true;
  }
  if (rects.pause && pointInRect(x, y, rects.pause)) {
    if (game.phase === 'playing') game.phase = 'paused';
    else if (game.phase === 'paused') game.phase = 'playing';
    return true;
  }
  if (rects.build) {
    for (const mode of ['campfire', 'wall']) {
      const rect = rects.build[mode];
      if (rect && pointInRect(x, y, rect)) {
        toggleBuildMode(game, mode);
        return true;
      }
    }
  }
  return false;
}

/** Pick up or put down a building plan, with a hint when unaffordable. */
export function toggleBuildMode(game, mode) {
  const p = game.player;
  if (p.buildMode === mode) {
    p.buildMode = null;
    return;
  }
  const cost = mode === 'campfire' ? CONFIG.campfireCost : CONFIG.wallCost;
  if (!canAfford(p, cost)) {
    game.setBanner(`Need ${costLabel(cost)} to build that!`, 2);
    game.audio.play('wall-hit');
    return;
  }
  p.buildMode = mode;
  game.audio.ensure();
}
