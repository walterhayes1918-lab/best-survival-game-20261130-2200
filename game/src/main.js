// main.js — EMBERWOOD: Survive the Long Night.
// The game loop, the day/night cycle, the win/lose state machine, and the
// glue between movement, wolves, building and the HUD. Plain Canvas 2D,
// no libraries, no network: every file this page loads lives under game/.

import { CONFIG, isNight } from './config.js';
import { generateWorld, updateBushRegrowth } from './world.js';
import {
  createPlayer,
  movePlayer,
  startAxeSwing,
  resolveAxeSwing,
  eatBerry,
  eatMeat,
  placeBuild,
  collectNearbyPickups,
  updatePlayerNeeds,
} from './player.js';
import { spawnNightWolves, updateWolves } from './enemies.js';
import { createAudio } from './audio.js';
import { createInput, takeKeyPresses, takeClick } from './input.js';
import { createRenderer } from './render.js';
import { computeObjective, handleUiClick, toggleBuildMode } from './ui.js';
import { readShotParams, applyShotState } from './shots.js';
import { createSeededRandom } from './random.js';

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);

/** The whole game in one object, so every module sees the same world. */
function createGame(seed) {
  const game = {
    seed,
    world: generateWorld(seed),
    player: createPlayer(),
    wolves: [],
    particles: [],
    floaters: [],
    audio: createAudio(),
    elapsedSeconds: 0,
    day: 1,
    phase: 'title', // title | playing | paused | gameover | victory
    nightSpawned: false,
    wasNight: false,
    frozen: false,
    camera: { x: 0, y: 0 },
    shakeX: 0,
    shakeY: 0,
    shakeTimer: 0,
    banner: '',
    bannerTimer: 0,
    objective: 'Gather wood and stone — build a campfire before nightfall.',
    uiRects: { mute: null, pause: null, build: {} },
    stats: { gathered: 0, built: 0, wolvesFought: 0, wolvesSlain: 0, daysSurvived: 0 },
    nightRandom: createSeededRandom(seed * 31 + 7),

    addFloater(x, y, text, color) {
      this.floaters.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
    },

    spawnChips(x, y, color) {
      for (let i = 0; i < 8; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 40 + Math.random() * 90;
        this.particles.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 30,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          color,
        });
      }
    },

    shake(amount) {
      this.shakeTimer = 0.25;
      this.shakeX = (Math.random() - 0.5) * amount;
      this.shakeY = (Math.random() - 0.5) * amount;
    },

    setBanner(text, seconds) {
      this.banner = text;
      this.bannerTimer = seconds;
    },
  };
  return game;
}

const { shot, seed } = readShotParams();
const game = createGame(seed);
const input = createInput(canvas);

if (shot) applyShotState(game, shot);

/** Start a fresh run from the title screen. */
function startGame() {
  const fresh = createGame(game.seed);
  Object.keys(game).forEach((key) => { game[key] = fresh[key]; });
  game.phase = 'playing';
  game.audio.ensure();
  game.setBanner('DAY 1 — Gather before nightfall!', 3);
  game.audio.play('dawn');
}

/** Advance the clock: days roll over, dawn wins, night spawns wolves. */
function updateClock(dt) {
  const before = game.elapsedSeconds;
  game.elapsedSeconds += dt;
  const dayLength = CONFIG.dayLengthSeconds;
  const newDay = Math.floor(game.elapsedSeconds / dayLength) + 1;
  if (newDay !== game.day) {
    game.day = newDay;
    game.nightSpawned = false;
    game.stats.daysSurvived = Math.max(game.stats.daysSurvived, newDay - 1);
    if (newDay >= CONFIG.winDay) {
      game.phase = 'victory';
      game.audio.play('victory');
      return;
    }
    game.setBanner(`DAY ${newDay} — The forest wakes.`, 3);
    game.audio.play('dawn');
    game.audio.setNightWind(false);
  }
  const night = isNight(game);
  if (night && !game.wasNight) {
    game.setBanner('NIGHT FALLS — THE WOLVES HUNT', 3);
    game.audio.play('nightfall');
    game.audio.setNightWind(true);
  }
  if (night && !game.nightSpawned) {
    game.nightSpawned = true;
    spawnNightWolves(game, game.nightRandom);
  }
  game.wasNight = night;
  void before;
}

/** One simulation step while the game is being played. */
function update(dt) {
  updateClock(dt);
  if (game.phase !== 'playing') return;

  movePlayer(game.player, game.world, input, dt);
  updatePlayerNeeds(game, dt, isNight(game));
  updateBushRegrowth(game.world, dt);
  updateWolves(game, dt);
  collectNearbyPickups(game);

  // Particles and floating text fade out.
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const part = game.particles[i];
    part.life -= dt;
    part.x += part.vx * dt;
    part.y += part.vy * dt;
    part.vy += 160 * dt;
    if (part.life <= 0) game.particles.splice(i, 1);
  }
  for (let i = game.floaters.length - 1; i >= 0; i--) {
    const floater = game.floaters[i];
    floater.life -= dt;
    floater.y -= 34 * dt;
    if (floater.life <= 0) game.floaters.splice(i, 1);
  }
  if (game.shakeTimer > 0) {
    game.shakeTimer -= dt;
    if (game.shakeTimer <= 0) {
      game.shakeX = 0;
      game.shakeY = 0;
    }
  }
  if (game.bannerTimer > 0) game.bannerTimer -= dt;

  // A wolf's growl warns the player it is near.
  for (const wolf of game.wolves) {
    if (wolf.growlTimer <= 0) {
      wolf.growlTimer = 4 + Math.random() * 4;
      game.audio.play('wolf-growl');
    }
  }

  game.objective = computeObjective(game);

  if (game.player.health <= 0) {
    game.phase = 'gameover';
    game.audio.play('gameover');
  }
}

/** A click in the world: build, chop, or swing the axe. */
function handleWorldClick(click) {
  const cam = game.camera;
  const worldX = click.x + cam.x;
  const worldY = click.y + cam.y;
  input.mouseWorldX = worldX;
  input.mouseWorldY = worldY;
  if (game.player.buildMode) {
    const built = placeBuild(game, worldX, worldY);
    if (built) {
      game.audio.play('build');
      game.addFloater(worldX, worldY - 30, built.type === 'built-campfire' ? 'CAMPFIRE LIT!' : 'WALL RAISED!', '#ffe9a8');
    } else {
      game.setBanner('Too far — build closer to yourself.', 1.5);
    }
    return;
  }
  if (startAxeSwing(game.player, worldX, worldY)) {
    const event = resolveAxeSwing(game);
    if (event.type === 'chop-wood') game.audio.play('chop-wood');
    else if (event.type === 'chop-stone') game.audio.play('chop-stone');
    else if (event.type === 'gather-berries') game.audio.play('gather-berries');
    else if (event.type === 'hit-wolf') {
      game.audio.play('hit-wolf');
      game.shake(4);
    }
  }
}

/** Keys pressed this frame: eat, build, pause, mute. */
function handleKeyPresses() {
  for (const code of takeKeyPresses(input)) {
    if (code === 'KeyM') {
      game.audio.ensure();
      game.audio.setMuted(!game.audio.muted);
    }
    if (game.phase === 'title' || game.phase === 'gameover' || game.phase === 'victory') continue;
    if (code === 'KeyP' || code === 'Escape') {
      game.phase = game.phase === 'paused' ? 'playing' : 'paused';
    }
    if (game.phase !== 'playing') continue;
    if (code === 'KeyE') {
      if (eatBerry(game.player)) game.audio.play('eat');
    }
    if (code === 'KeyQ') {
      if (eatMeat(game.player)) game.audio.play('eat');
    }
    if (code === 'KeyB') {
      game.player.buildMode = game.player.buildMode ? null : 'campfire';
      if (game.player.buildMode) game.audio.ensure();
    }
    if (code === 'Digit1') toggleBuildMode(game, 'campfire');
    if (code === 'Digit2') toggleBuildMode(game, 'wall');
    if (code === 'Space') {
      const worldX = game.player.x + Math.cos(game.player.facing) * 60;
      const worldY = game.player.y + Math.sin(game.player.facing) * 60;
      if (startAxeSwing(game.player, worldX, worldY)) {
        const event = resolveAxeSwing(game);
        if (event.type === 'chop-wood') game.audio.play('chop-wood');
        else if (event.type === 'chop-stone') game.audio.play('chop-stone');
        else if (event.type === 'gather-berries') game.audio.play('gather-berries');
        else if (event.type === 'hit-wolf') game.audio.play('hit-wolf');
      }
    }
  }
}

/** Clicks: title/end screens restart, HUD buttons act, the world is played. */
function handleClicks() {
  const click = takeClick(input);
  if (!click) return;
  game.audio.ensure();
  if (game.phase === 'title' || game.phase === 'gameover' || game.phase === 'victory') {
    startGame();
    return;
  }
  if (game.phase === 'paused') {
    if (!handleUiClick(game, click.x, click.y)) game.phase = 'playing';
    return;
  }
  if (game.phase !== 'playing') return;
  if (handleUiClick(game, click.x, click.y)) return;
  handleWorldClick(click);
}

/** The frame loop: fixed clamp, update, then draw. */
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  handleKeyPresses();
  handleClicks();
  // Only the playing state advances the simulation: the clock must stop
  // behind the victory and game-over screens, or their stats would drift.
  if (!game.frozen && game.phase === 'playing') update(dt);
  if (game.phase === 'title' && !game.frozen) game.elapsedSeconds += dt * 0.2;
  renderer.render(game);
  requestAnimationFrame(frame);
}

// Expose the game for debugging and for the screenshot harness.
window.emberwood = game;
requestAnimationFrame(frame);
