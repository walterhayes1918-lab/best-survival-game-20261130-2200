// render.js — everything the eye sees: the forest, the day/night light,
// the survivor and the wolves, and the HUD in the same woodland art.
// All drawing is plain Canvas 2D; nothing is loaded from anywhere.

import { CONFIG, isNight, isDusk, darknessLevel, costLabel } from './config.js';

const FONT = '"Trebuchet MS", Verdana, sans-serif';
const TITLE_FONT = 'Georgia, "Times New Roman", serif';

/** Clamp a value into a range. */
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/** A rounded rectangle path, for panels and buttons. */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = CONFIG.viewWidth;
  lightCanvas.height = CONFIG.viewHeight;
  const lightCtx = lightCanvas.getContext('2d');

  const renderer = {
    canvas,
    ctx,

    render(game) {
      const { player } = game;
      const camX = clamp(player.x - CONFIG.viewWidth / 2, 0, CONFIG.worldWidth - CONFIG.viewWidth);
      const camY = clamp(player.y - CONFIG.viewHeight / 2, 0, CONFIG.worldHeight - CONFIG.viewHeight);
      game.camera = { x: camX, y: camY };
      const shakeX = game.shakeX || 0;
      const shakeY = game.shakeY || 0;
      ctx.save();
      ctx.translate(-camX + shakeX, -camY + shakeY);
      this.drawGround(game);
      this.drawPond(game);
      this.drawGroundDetail(game);
      this.drawPickups(game);
      this.drawCampfires(game);
      this.drawWalls(game);
      this.drawDepthSorted(game);
      this.drawParticles(game);
      this.drawFloaters(game);
      ctx.restore();
      this.drawLighting(game);
      this.drawVignette();
      if (game.phase !== 'title') this.drawHud(game);
      if (game.phase === 'title') this.drawTitleScreen(game);
      if (game.phase === 'paused') this.drawPausedScreen(game);
      if (game.phase === 'gameover') this.drawEndScreen(game, false);
      if (game.phase === 'victory') this.drawEndScreen(game, true);
      this.drawBanner(game);
    },

    // ---------------------------------------------------------- the world

    drawGround(game) {
      const night = darknessLevel(game);
      const g = ctx.createLinearGradient(0, 0, 0, CONFIG.worldHeight);
      g.addColorStop(0, '#4d7a3a');
      g.addColorStop(0.5, '#557f3c');
      g.addColorStop(1, '#42682f');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, CONFIG.worldWidth, CONFIG.worldHeight);
      // Soft light patches break up the flat green.
      ctx.fillStyle = 'rgba(255, 244, 180, 0.05)';
      for (let i = 0; i < 40; i++) {
        const px = ((i * 397) % CONFIG.worldWidth) + 60;
        const py = ((i * 251) % CONFIG.worldHeight) + 60;
        ctx.beginPath();
        ctx.ellipse(px, py, 130, 90, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      void night;
    },

    drawPond(game) {
      const { pondX, pondY, pondRadiusX, pondRadiusY } = CONFIG;
      ctx.fillStyle = '#3f7fa8';
      ctx.beginPath();
      ctx.ellipse(pondX, pondY, pondRadiusX, pondRadiusY, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5aa3c8';
      ctx.beginPath();
      ctx.ellipse(pondX - 12, pondY - 8, pondRadiusX * 0.82, pondRadiusY * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      const t = game.elapsedSeconds;
      for (let i = 0; i < 3; i++) {
        const wob = Math.sin(t * 1.4 + i * 2.1) * 8;
        ctx.beginPath();
        ctx.ellipse(pondX - 40 + i * 40, pondY - 20 + i * 18 + wob * 0.3, 34 - i * 6, 5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#2f5d3a';
      ctx.font = `600 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('MILL POND', pondX, pondY + pondRadiusY + 24);
    },

    drawGroundDetail(game) {
      const { world } = game;
      ctx.strokeStyle = '#3c6b2f';
      ctx.lineWidth = 2;
      for (const tuft of world.grassTufts) {
        ctx.beginPath();
        ctx.moveTo(tuft.x - 4, tuft.y);
        ctx.lineTo(tuft.x - 5 + tuft.lean, tuft.y - tuft.size);
        ctx.moveTo(tuft.x, tuft.y);
        ctx.lineTo(tuft.x + tuft.lean, tuft.y - tuft.size - 2);
        ctx.moveTo(tuft.x + 4, tuft.y);
        ctx.lineTo(tuft.x + 5 + tuft.lean, tuft.y - tuft.size);
        ctx.stroke();
      }
      for (const flower of world.flowers) {
        ctx.fillStyle = flower.color;
        ctx.beginPath();
        ctx.arc(flower.x, flower.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    },

    drawPickups(game) {
      for (const pickup of game.world.pickups) {
        const bob = Math.sin(game.elapsedSeconds * 3 + pickup.bobPhase) * 3;
        ctx.fillStyle = '#a34a2e';
        ctx.beginPath();
        ctx.ellipse(pickup.x, pickup.y + bob, 11, 8, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e8b08a';
        ctx.beginPath();
        ctx.arc(pickup.x - 8, pickup.y + bob - 2, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = `600 11px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('MEAT', pickup.x, pickup.y + bob - 14);
      }
    },

    drawCampfires(game) {
      for (const fire of game.world.campfires) {
        // Stone ring.
        ctx.fillStyle = '#8d8d94';
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(fire.x + Math.cos(a) * 20, fire.y + Math.sin(a) * 13, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        // Log teepee.
        ctx.strokeStyle = '#6b4423';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(fire.x - 10, fire.y + 8);
        ctx.lineTo(fire.x + 2, fire.y - 12);
        ctx.moveTo(fire.x + 10, fire.y + 8);
        ctx.lineTo(fire.x - 2, fire.y - 12);
        ctx.stroke();
        // Flame, flickering with time (frozen in a staged shot).
        const fl = game.frozen ? 0.5 : 0.5 + 0.5 * Math.sin(game.elapsedSeconds * 11 + fire.flicker);
        const h = 20 + fl * 10;
        ctx.fillStyle = '#ff9a2e';
        ctx.beginPath();
        ctx.moveTo(fire.x, fire.y - h);
        ctx.quadraticCurveTo(fire.x + 11, fire.y - 6, fire.x + 5, fire.y + 6);
        ctx.quadraticCurveTo(fire.x, fire.y + 10, fire.x - 5, fire.y + 6);
        ctx.quadraticCurveTo(fire.x - 11, fire.y - 6, fire.x, fire.y - h);
        ctx.fill();
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath();
        ctx.moveTo(fire.x, fire.y - h * 0.55);
        ctx.quadraticCurveTo(fire.x + 6, fire.y - 2, fire.x + 3, fire.y + 5);
        ctx.quadraticCurveTo(fire.x, fire.y + 8, fire.x - 3, fire.y + 5);
        ctx.quadraticCurveTo(fire.x - 6, fire.y - 2, fire.x, fire.y - h * 0.55);
        ctx.fill();
        // Embers rising.
        if (!game.frozen) {
          ctx.fillStyle = 'rgba(255, 180, 80, 0.8)';
          for (let i = 0; i < 4; i++) {
            const p = (game.elapsedSeconds * 0.7 + i * 0.25) % 1;
            ctx.beginPath();
            ctx.arc(fire.x + Math.sin(i * 7) * 8, fire.y - 14 - p * 34, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    },

    drawWalls(game) {
      for (const wall of game.world.walls) {
        ctx.save();
        ctx.translate(wall.x, wall.y);
        ctx.fillStyle = '#7a5a30';
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i - 2) * 0.34;
          ctx.save();
          ctx.rotate(a * 0.35);
          ctx.beginPath();
          ctx.moveTo(-6 + (i - 2) * 11, 12);
          ctx.lineTo(-6 + (i - 2) * 11, -14);
          ctx.lineTo(-1 + (i - 2) * 11, -26);
          ctx.lineTo(4 + (i - 2) * 11, -14);
          ctx.lineTo(4 + (i - 2) * 11, 12);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
        // Damage shows as a crack bar above the wall.
        if (wall.health < wall.maxHealth) {
          ctx.fillStyle = 'rgba(0,0,0,0.5)';
          ctx.fillRect(wall.x - 22, wall.y - 40, 44, 6);
          ctx.fillStyle = '#e07856';
          ctx.fillRect(wall.x - 22, wall.y - 40, 44 * (wall.health / wall.maxHealth), 6);
        }
      }
    },

    /** Trees, rocks, bushes, wolves and the player, sorted by height. */
    drawDepthSorted(game) {
      const items = [];
      for (const tree of game.world.trees) if (tree.chopsLeft > 0) items.push({ y: tree.y, draw: () => this.drawTree(game, tree) });
      for (const rock of game.world.rocks) if (rock.hitsLeft > 0) items.push({ y: rock.y, draw: () => this.drawRock(game, rock) });
      for (const bush of game.world.bushes) items.push({ y: bush.y, draw: () => this.drawBush(game, bush) });
      for (const wolf of game.wolves) items.push({ y: wolf.y, draw: () => this.drawWolf(game, wolf) });
      items.push({ y: game.player.y, draw: () => this.drawPlayer(game) });
      items.sort((a, b) => a.y - b.y);
      for (const item of items) item.draw();
    },

    drawTree(game, tree) {
      const sway = game.frozen ? 0 : Math.sin(game.elapsedSeconds * 0.9 + tree.swayPhase) * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(tree.x + 4, tree.y + 8, tree.radius + 6, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5d3a1e';
      ctx.fillRect(tree.x - 5, tree.y - 6, 10, 22);
      ctx.fillStyle = tree.tint;
      ctx.beginPath();
      ctx.arc(tree.x + sway, tree.y - 26, tree.radius + 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a7d40';
      ctx.beginPath();
      ctx.arc(tree.x - 8 + sway, tree.y - 16, tree.radius * 0.62, 0, Math.PI * 2);
      ctx.arc(tree.x + 9 + sway, tree.y - 18, tree.radius * 0.58, 0, Math.PI * 2);
      ctx.fill();
      if (tree.chopsLeft < CONFIG.treeChops) {
        ctx.strokeStyle = '#e8d9a0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tree.x - 4, tree.y - 2);
        ctx.lineTo(tree.x + 3, tree.y + 4);
        ctx.stroke();
      }
    },

    drawRock(game, rock) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(rock.x + 3, rock.y + 6, rock.radius + 2, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rock.tint;
      ctx.beginPath();
      ctx.moveTo(rock.x - rock.radius, rock.y + 6);
      ctx.lineTo(rock.x - rock.radius * 0.6, rock.y - rock.radius * 0.8);
      ctx.lineTo(rock.x + rock.radius * 0.5, rock.y - rock.radius);
      ctx.lineTo(rock.x + rock.radius, rock.y + 2);
      ctx.lineTo(rock.x + rock.radius * 0.7, rock.y + 8);
      ctx.lineTo(rock.x - rock.radius * 0.7, rock.y + 9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.moveTo(rock.x - rock.radius * 0.5, rock.y - rock.radius * 0.7);
      ctx.lineTo(rock.x + rock.radius * 0.3, rock.y - rock.radius * 0.9);
      ctx.lineTo(rock.x + rock.radius * 0.1, rock.y - rock.radius * 0.3);
      ctx.closePath();
      ctx.fill();
    },

    drawBush(game, bush) {
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath();
      ctx.ellipse(bush.x + 3, bush.y + 7, bush.radius + 2, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bush.tint;
      ctx.beginPath();
      ctx.arc(bush.x, bush.y - 4, bush.radius, 0, Math.PI * 2);
      ctx.arc(bush.x - 12, bush.y + 2, bush.radius * 0.6, 0, Math.PI * 2);
      ctx.arc(bush.x + 12, bush.y + 2, bush.radius * 0.6, 0, Math.PI * 2);
      ctx.fill();
      if (bush.berriesLeft > 0) {
        ctx.fillStyle = '#8a3fd1';
        for (let i = 0; i < bush.berriesLeft; i++) {
          const a = (i / 3) * Math.PI * 2 + 0.6;
          ctx.beginPath();
          ctx.arc(bush.x + Math.cos(a) * 10, bush.y - 4 + Math.sin(a) * 7, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#c99df0';
        ctx.beginPath();
        ctx.arc(bush.x - 4, bush.y - 10, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    },

    drawWolf(game, wolf) {
      const flash = wolf.flash > 0;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(wolf.x + 3, wolf.y + 10, 20, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      const angle = Math.atan2(game.player.y - wolf.y, game.player.x - wolf.x);
      ctx.save();
      ctx.translate(wolf.x, wolf.y);
      ctx.rotate(angle);
      ctx.fillStyle = flash ? '#e8e8e8' : '#6f7680';
      // Body and tail.
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-20, -3);
      ctx.quadraticCurveTo(-32, -10, -34, 2);
      ctx.quadraticCurveTo(-28, 6, -20, 4);
      ctx.fill();
      // Head, ears, snout.
      ctx.beginPath();
      ctx.arc(18, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(12, -8);
      ctx.lineTo(15, -17);
      ctx.lineTo(19, -8);
      ctx.moveTo(20, -8);
      ctx.lineTo(24, -16);
      ctx.lineTo(27, -7);
      ctx.fill();
      ctx.fillStyle = '#4a4f57';
      ctx.beginPath();
      ctx.ellipse(28, 0, 6, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Eyes: they glow red in the dark.
      const eyeY = wolf.y - 4;
      const eyeX1 = wolf.x + Math.cos(angle - 0.35) * 12;
      const eyeX2 = wolf.x + Math.cos(angle + 0.35) * 12;
      ctx.fillStyle = isNight(game) ? '#ff3b2e' : '#2b1d12';
      ctx.beginPath();
      ctx.arc(eyeX1, eyeY + Math.sin(angle - 0.35) * 12, 2.4, 0, Math.PI * 2);
      ctx.arc(eyeX2, eyeY + Math.sin(angle + 0.35) * 12, 2.4, 0, Math.PI * 2);
      ctx.fill();
      // Health bar when hurt.
      if (wolf.health < wolf.maxHealth) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(wolf.x - 20, wolf.y - 30, 40, 5);
        ctx.fillStyle = '#ff6b5e';
        ctx.fillRect(wolf.x - 20, wolf.y - 30, 40 * (wolf.health / wolf.maxHealth), 5);
      }
    },

    drawPlayer(game) {
      const p = game.player;
      const bob = p.moving && !game.frozen ? Math.sin(game.elapsedSeconds * 12) * 2 : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(p.x + 3, p.y + 12, 16, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      // Hooded cloak.
      ctx.fillStyle = p.hurtFlash > 0 ? '#e8b0a0' : '#7a4a21';
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.quadraticCurveTo(15, -12, 14, 6);
      ctx.lineTo(10, 14);
      ctx.lineTo(-10, 14);
      ctx.lineTo(-14, 6);
      ctx.quadraticCurveTo(-15, -12, 0, -20);
      ctx.fill();
      // Face in the hood.
      ctx.fillStyle = '#f2c89b';
      ctx.beginPath();
      ctx.arc(Math.cos(p.facing) * 3, -8 + Math.sin(p.facing) * 3, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7a4a21';
      ctx.beginPath();
      ctx.arc(Math.cos(p.facing) * 3, -10 + Math.sin(p.facing) * 3, 7.5, Math.PI * 0.15, Math.PI * 0.85, true);
      ctx.fill();
      // Axe, swinging with the attack.
      const swing = p.swingTimer > 0 ? (0.28 - p.swingTimer) / 0.28 : 0;
      const axeAngle = p.facing + (p.swingTimer > 0 ? -1.2 + swing * 2.4 : -0.5);
      ctx.save();
      ctx.rotate(axeAngle);
      ctx.strokeStyle = '#6b4423';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(26, 0);
      ctx.stroke();
      ctx.fillStyle = '#c9ccd4';
      ctx.beginPath();
      ctx.moveTo(24, -7);
      ctx.lineTo(34, 0);
      ctx.lineTo(24, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.restore();
      // Swing arc flash.
      if (p.swingTimer > 0.18) {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 52, p.facing - 0.9, p.facing + 0.9);
        ctx.stroke();
      }
    },

    drawParticles(game) {
      for (const part of game.particles) {
        ctx.globalAlpha = Math.max(0, part.life / part.maxLife);
        ctx.fillStyle = part.color;
        ctx.fillRect(part.x - 2, part.y - 2, 4, 4);
      }
      ctx.globalAlpha = 1;
      // Fireflies drift at night; leaves drift by day.
      if (isNight(game)) {
        for (let i = 0; i < CONFIG.fireflyCount; i++) {
          const fx = game.camera.x + ((i * 173 + Math.sin(game.elapsedSeconds * 0.4 + i) * 40 + 1280) % 1280);
          const fy = game.camera.y + ((i * 211 + Math.cos(game.elapsedSeconds * 0.3 + i * 2) * 30 + 720) % 720);
          const glow = 0.4 + 0.4 * Math.sin(game.elapsedSeconds * 2 + i * 1.7);
          ctx.fillStyle = `rgba(190, 255, 120, ${glow})`;
          ctx.beginPath();
          ctx.arc(fx, fy, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = 'rgba(232, 196, 90, 0.7)';
        for (let i = 0; i < CONFIG.leafCount; i++) {
          const lx = game.camera.x + ((i * 149 + game.elapsedSeconds * 12 + 1280) % 1280);
          const ly = game.camera.y + ((i * 97 + game.elapsedSeconds * 20 + 720) % 720);
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(Math.sin(game.elapsedSeconds + i) * 0.6);
          ctx.fillRect(-3, -1.5, 6, 3);
          ctx.restore();
        }
      }
    },

    drawFloaters(game) {
      ctx.textAlign = 'center';
      ctx.font = `700 15px ${FONT}`;
      for (const floater of game.floaters) {
        ctx.globalAlpha = clamp(floater.life / floater.maxLife, 0, 1);
        ctx.fillStyle = floater.color;
        ctx.fillText(floater.text, floater.x, floater.y);
      }
      ctx.globalAlpha = 1;
    },

    // ---------------------------------------------------------- light

    drawLighting(game) {
      const darkness = darknessLevel(game);
      const dusk = isDusk(game) ? (darknessLevel(game)) : 0;
      if (darkness <= 0 && dusk <= 0) return;
      if (dusk > 0 && darkness < 1) {
        ctx.fillStyle = `rgba(255, 120, 40, ${0.10 * dusk})`;
        ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
      }
      if (darkness <= 0) return;
      lightCtx.clearRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
      lightCtx.fillStyle = `rgba(7, 9, 34, ${0.86 * darkness})`;
      lightCtx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
      lightCtx.globalCompositeOperation = 'destination-out';
      const cam = game.camera;
      const cutHole = (wx, wy, radius) => {
        const sx = wx - cam.x;
        const sy = wy - cam.y;
        const grad = lightCtx.createRadialGradient(sx, sy, radius * 0.25, sx, sy, radius);
        grad.addColorStop(0, 'rgba(0,0,0,1)');
        grad.addColorStop(0.75, 'rgba(0,0,0,0.85)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        lightCtx.fillStyle = grad;
        lightCtx.beginPath();
        lightCtx.arc(sx, sy, radius, 0, Math.PI * 2);
        lightCtx.fill();
      };
      cutHole(game.player.x, game.player.y, CONFIG.playerLightRadius);
      for (const fire of game.world.campfires) {
        if (!fire.lit) continue;
        const flicker = game.frozen ? 1 : 1 + Math.sin(game.elapsedSeconds * 9 + fire.flicker) * 0.06;
        cutHole(fire.x, fire.y, CONFIG.campfireLightRadius * flicker);
      }
      lightCtx.globalCompositeOperation = 'source-over';
      ctx.drawImage(lightCanvas, 0, 0);
      // Warm glow pooling around each fire.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const fire of game.world.campfires) {
        if (!fire.lit) continue;
        const sx = fire.x - cam.x;
        const sy = fire.y - cam.y;
        const grad = ctx.createRadialGradient(sx, sy, 10, sx, sy, 190);
        grad.addColorStop(0, 'rgba(255, 150, 50, 0.20)');
        grad.addColorStop(1, 'rgba(255, 150, 50, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sx, sy, 190, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },

    drawVignette() {
      const grad = ctx.createRadialGradient(640, 360, 320, 640, 360, 760);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
    },

    // ---------------------------------------------------------- HUD

    drawHud(game) {
      const p = game.player;
      const night = isNight(game);
      // Top bar.
      ctx.fillStyle = 'rgba(20, 26, 18, 0.82)';
      roundRect(ctx, 12, 10, 1256, 66, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(232, 196, 90, 0.45)';
      ctx.lineWidth = 2;
      roundRect(ctx, 12, 10, 1256, 66, 12);
      ctx.stroke();

      // Day counter + time dial.
      ctx.fillStyle = '#f2e6c8';
      ctx.font = `800 26px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`DAY ${game.day}`, 30, 46);
      ctx.font = `600 13px ${FONT}`;
      ctx.fillStyle = night ? '#9fb4ff' : '#ffd94d';
      ctx.fillText(night ? 'NIGHT — WOLVES HUNT' : isDusk(game) ? 'DUSK — NIGHT FALLS SOON' : 'DAYLIGHT — GATHER', 30, 66);
      this.drawTimeDial(game, 218, 43);

      // Health and hunger bars.
      this.drawStatBar(268, 24, 230, 'HEALTH', p.health, p.maxHealth, '#d94f3d', '#7a1f16');
      this.drawStatBar(268, 52, 230, 'HUNGER', p.hunger, p.maxHunger, '#e8a33d', '#6b4a12');

      // Inventory.
      const invX = 530;
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'left';
      this.drawInventoryItem(invX, 30, '#c98f4e', 'WOOD', p.wood, 'log');
      this.drawInventoryItem(invX + 128, 30, '#b9bcc4', 'STONE', p.stone, 'stone');
      this.drawInventoryItem(invX + 256, 30, '#b678e8', 'BERRIES', p.berries, 'berry');
      this.drawInventoryItem(invX + 384, 30, '#e07856', 'MEAT', p.meat, 'meat');
      ctx.fillStyle = '#cbbd97';
      ctx.font = `600 12px ${FONT}`;
      ctx.fillText('INVENTORY', invX, 66);

      // Mute + pause buttons, top right.
      game.uiRects.mute = { x: 1152, y: 22, w: 46, h: 42 };
      game.uiRects.pause = { x: 1206, y: 22, w: 46, h: 42 };
      this.drawSmallButton(game.uiRects.mute, game.audio.muted ? 'MUTE' : 'SOUND');
      this.drawSmallButton(game.uiRects.pause, game.phase === 'paused' ? 'PLAY' : 'PAUSE');

      // Objective pill under the bar.
      ctx.font = `700 16px ${FONT}`;
      const objW = ctx.measureText(game.objective).width + 36;
      ctx.fillStyle = 'rgba(20, 26, 18, 0.78)';
      roundRect(ctx, 640 - objW / 2, 86, objW, 32, 16);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.textAlign = 'center';
      ctx.fillText(game.objective, 640, 108);

      // Build buttons, bottom centre.
      this.drawBuildButtons(game);

      // Controls hint, bottom left.
      ctx.fillStyle = 'rgba(20, 26, 18, 0.66)';
      roundRect(ctx, 12, 676, 560, 32, 8);
      ctx.fill();
      ctx.fillStyle = '#d8cfae';
      ctx.font = `600 13px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText('WASD move · Click / Space chop & fight · E eat berry · Q eat meat · B build · P pause', 22, 697);
    },

    drawTimeDial(game, cx, cy) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f2e6c8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.stroke();
      // Horizon line: above it is day, below it night.
      ctx.strokeStyle = 'rgba(242,230,200,0.5)';
      ctx.beginPath();
      ctx.moveTo(-21, 0);
      ctx.lineTo(21, 0);
      ctx.stroke();
      const frac = (game.elapsedSeconds % CONFIG.dayLengthSeconds) / CONFIG.dayLengthSeconds;
      const a = Math.PI + frac * Math.PI; // sun/moon arc across the dial
      const dotX = Math.cos(a) * 15;
      const dotY = -Math.sin(a) * 15;
      ctx.fillStyle = isNight(game) ? '#dfe6ff' : '#ffd94d';
      ctx.beginPath();
      ctx.arc(dotX, dotY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },

    drawStatBar(x, y, w, label, value, max, color, dark) {
      ctx.fillStyle = '#f2e6c8';
      ctx.font = `700 12px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(label, x, y + 10);
      ctx.fillStyle = dark;
      roundRect(ctx, x + 62, y, w - 62, 14, 7);
      ctx.fill();
      ctx.fillStyle = color;
      const fillW = Math.max(0, (w - 62) * clamp(value / max, 0, 1));
      if (fillW > 0) {
        roundRect(ctx, x + 62, y, fillW, 14, 7);
        ctx.fill();
      }
      ctx.fillStyle = '#fff';
      ctx.font = `700 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.ceil(value)}`, x + 62 + (w - 62) / 2, y + 11);
    },

    drawInventoryItem(x, y, color, label, count, icon) {
      ctx.fillStyle = color;
      if (icon === 'log') {
        ctx.fillRect(x, y - 4, 16, 9);
        ctx.fillStyle = '#8a5a2b';
        ctx.fillRect(x + 12, y - 4, 4, 9);
      } else if (icon === 'stone') {
        ctx.beginPath();
        ctx.arc(x + 8, y, 8, 0, Math.PI * 2);
        ctx.fill();
      } else if (icon === 'berry') {
        ctx.beginPath();
        ctx.arc(x + 4, y - 2, 4, 0, Math.PI * 2);
        ctx.arc(x + 12, y - 2, 4, 0, Math.PI * 2);
        ctx.arc(x + 8, y + 4, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(x + 8, y, 10, 6, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f2e6c8';
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`${label} ${count}`, x + 24, y + 5);
    },

    drawSmallButton(rect, label) {
      ctx.fillStyle = 'rgba(232, 196, 90, 0.16)';
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(232, 196, 90, 0.6)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
      ctx.stroke();
      ctx.fillStyle = '#f2e6c8';
      ctx.font = `700 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 4);
    },

    drawBuildButtons(game) {
      const p = game.player;
      const y = 648;
      const defs = [
        { mode: 'campfire', label: `CAMPFIRE  (${costLabel(CONFIG.campfireCost)})  [1]`, cost: CONFIG.campfireCost },
        { mode: 'wall', label: `SPIKE WALL  (${costLabel(CONFIG.wallCost)})  [2]`, cost: CONFIG.wallCost },
      ];
      ctx.font = `700 14px ${FONT}`;
      let x = 640 - 300;
      game.uiRects.build = {};
      for (const def of defs) {
        const w = ctx.measureText(def.label).width + 30;
        const rect = { x, y, w, h: 34 };
        const afford = game.phase === 'playing' && p.wood >= (def.cost.wood || 0) && p.stone >= (def.cost.stone || 0);
        const active = p.buildMode === def.mode;
        ctx.fillStyle = active ? 'rgba(232, 196, 90, 0.85)' : afford ? 'rgba(20, 26, 18, 0.8)' : 'rgba(20, 26, 18, 0.45)';
        roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
        ctx.fill();
        ctx.strokeStyle = active ? '#ffe9a8' : 'rgba(232, 196, 90, 0.5)';
        ctx.lineWidth = 1.5;
        roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
        ctx.stroke();
        ctx.fillStyle = active ? '#241a08' : afford ? '#ffe9a8' : '#8d8468';
        ctx.textAlign = 'center';
        ctx.fillText(def.label, rect.x + rect.w / 2, rect.y + 22);
        game.uiRects.build[def.mode] = rect;
        x += w + 14;
      }
      if (p.buildMode) {
        ctx.fillStyle = '#ffe9a8';
        ctx.font = `700 14px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('Click a spot near you to build — right-click / B to cancel', 640, y - 10);
      }
    },

    drawBanner(game) {
      if (!game.banner || game.bannerTimer <= 0) return;
      ctx.globalAlpha = clamp(game.bannerTimer, 0, 1);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = `800 30px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(game.banner, 640, 170);
      ctx.globalAlpha = 1;
    },

    // ---------------------------------------------------------- screens

    drawTitleScreen(game) {
      ctx.fillStyle = 'rgba(8, 12, 8, 0.55)';
      ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe9a8';
      ctx.font = `800 84px ${TITLE_FONT}`;
      ctx.fillText('EMBERWOOD', 640, 210);
      ctx.fillStyle = '#f2e6c8';
      ctx.font = `italic 30px ${TITLE_FONT}`;
      ctx.fillText('Survive the Long Night', 640, 256);
      ctx.fillStyle = '#d8cfae';
      ctx.font = `600 18px ${FONT}`;
      ctx.fillText('Gather by day. Build a campfire. Hold off the wolves. See the dawn of Day 4.', 640, 310);
      ctx.fillText('Chop trees and rocks, pick berries, raise spike walls — and eat before hunger eats you.', 640, 338);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = `700 17px ${FONT}`;
      ctx.fillText('WASD / Arrows — move      Click / Space — chop, gather & fight', 640, 408);
      ctx.fillText('E — eat berry      Q — eat meat      B — build      P — pause      M — mute', 640, 436);
      const pulse = game.frozen ? 1 : 0.65 + 0.35 * Math.sin(game.elapsedSeconds * 4);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#ffd94d';
      ctx.font = `800 26px ${FONT}`;
      ctx.fillText('— CLICK TO START —', 640, 520);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#9aa58e';
      ctx.font = `600 14px ${FONT}`;
      ctx.fillText('An original game. Best played with keyboard and mouse.', 640, 668);
    },

    drawPausedScreen(game) {
      ctx.fillStyle = 'rgba(8, 12, 8, 0.6)';
      ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe9a8';
      ctx.font = `800 56px ${TITLE_FONT}`;
      ctx.fillText('PAUSED', 640, 330);
      ctx.fillStyle = '#f2e6c8';
      ctx.font = `600 20px ${FONT}`;
      ctx.fillText('Press P or click PLAY to keep surviving.', 640, 380);
    },

    drawEndScreen(game, victory) {
      ctx.fillStyle = victory ? 'rgba(20, 30, 12, 0.72)' : 'rgba(24, 8, 8, 0.72)';
      ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
      ctx.textAlign = 'center';
      ctx.fillStyle = victory ? '#ffe9a8' : '#ff8a7a';
      ctx.font = `800 58px ${TITLE_FONT}`;
      ctx.fillText(victory ? 'DAWN OF DAY 4' : 'THE FOREST CLAIMS YOU', 640, 220);
      ctx.fillStyle = '#f2e6c8';
      ctx.font = `italic 26px ${TITLE_FONT}`;
      ctx.fillText(victory ? 'You survived the long night. Emberwood is yours.' : 'Your fire went out on the cold ground.', 640, 266);
      const s = game.stats;
      ctx.font = `700 20px ${FONT}`;
      const lines = [
        `Days survived: ${s.daysSurvived}`,
        `Resources gathered: ${s.gathered}`,
        `Things built: ${s.built}`,
        `Wolves fought: ${s.wolvesFought}   ·   Wolves slain: ${s.wolvesSlain}`,
        `Wood ${game.player.wood}  ·  Stone ${game.player.stone}  ·  Berries ${game.player.berries}  ·  Meat ${game.player.meat}`,
      ];
      lines.forEach((line, i) => ctx.fillText(line, 640, 340 + i * 36));
      const pulse = game.frozen ? 1 : 0.65 + 0.35 * Math.sin(game.elapsedSeconds * 4);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#ffd94d';
      ctx.font = `800 22px ${FONT}`;
      ctx.fillText('— CLICK TO PLAY AGAIN —', 640, 570);
      ctx.globalAlpha = 1;
    },
  };

  return renderer;
}
