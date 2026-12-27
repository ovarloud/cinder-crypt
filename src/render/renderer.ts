import { getNearestInteractable, isBossKind } from '../game/engine';
import { getTile } from '../game/map';
import {
  RARITY_COLORS,
  type CryptMap,
  type Enemy,
  type GameState,
  type WorldId,
} from '../game/types';
import { WORLD_CONFIGS } from '../game/worlds';
import { getSpriteSheet, type SpriteSheet } from './sprites';

export interface CameraTransform {
  zoom: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

export class CryptRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sprites: SpriteSheet;
  private mapCanvas: HTMLCanvasElement;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private builtMapKey = '';
  private dpr = 1;
  private cssW = 1280;
  private cssH = 720;
  private camX = 480;
  private camY = 320;
  private lastCam: CameraTransform = { zoom: 1.8, offsetX: 0, offsetY: 0, width: 1280, height: 720 };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D non supporté');
    this.ctx = ctx;
    this.sprites = getSpriteSheet();

    this.mapCanvas = document.createElement('canvas');
    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d')!;
  }

  public initMap(map: CryptMap): void {
    this.builtMapKey = `${map.worldId}:${map.floor}:${map.width}x${map.height}`;
    this.mapCanvas.width = map.width;
    this.mapCanvas.height = map.height;
    const mctx = this.mapCanvas.getContext('2d')!;
    mctx.imageSmoothingEnabled = false;
    const biome = this.sprites.biomes[map.worldId];
    const worldCfg = WORLD_CONFIGS[map.worldId];

    mctx.fillStyle = worldCfg.palette.voidBg;
    mctx.fillRect(0, 0, map.width, map.height);

    const ts = map.tileSize;
    for (let y = 0; y < map.rows; y++) {
      for (let x = 0; x < map.cols; x++) {
        const tile = getTile(map, x, y);
        const px = x * ts;
        const py = y * ts;
        if (tile === 'floor' || tile === 'hazard') {
          const variant = map.variants[y * map.cols + x];
          mctx.drawImage(biome.floors[variant], px, py);
          if (getTile(map, x, y - 1) === 'wall' || getTile(map, x, y - 1) === 'pillar') {
            mctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            mctx.fillRect(px, py, ts, 9);
          }
          if (getTile(map, x - 1, y) === 'wall' || getTile(map, x - 1, y) === 'pillar') {
            mctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
            mctx.fillRect(px, py, 5, ts);
          }
        } else if (tile === 'pillar') {
          mctx.drawImage(biome.pillar, px, py);
        } else {
          const southWalkable =
            y + 1 < map.rows &&
            (getTile(map, x, y + 1) === 'floor' || getTile(map, x, y + 1) === 'hazard');
          mctx.drawImage(southWalkable ? biome.wallFront : biome.wallTop, px, py);
        }
      }
    }

    // Subtle gothic ritual ring at hero spawn
    mctx.save();
    mctx.strokeStyle = `${worldCfg.palette.accent}44`;
    mctx.lineWidth = 2;
    mctx.beginPath();
    mctx.arc(map.heroSpawn.x, map.heroSpawn.y, 64, 0, Math.PI * 2);
    mctx.stroke();
    mctx.beginPath();
    mctx.arc(map.heroSpawn.x, map.heroSpawn.y, 44, 0, Math.PI * 2);
    mctx.stroke();
    mctx.restore();

    // Decorative biome props baked statically
    for (const d of map.decor) {
      const spr = this.sprites.decor[d.kind];
      mctx.drawImage(spr, Math.round(d.x - spr.width / 2), Math.round(d.y - spr.height / 2));
    }

    // Stone portal dais
    mctx.fillStyle = '#241f2c';
    mctx.beginPath();
    mctx.arc(map.portalPos.x, map.portalPos.y, 26, 0, Math.PI * 2);
    mctx.fill();
    mctx.strokeStyle = worldCfg.palette.accent;
    mctx.lineWidth = 2.5;
    mctx.stroke();

    // Snap camera gently to new floor spawn
    this.camX = map.heroSpawn.x;
    this.camY = map.heroSpawn.y;
  }

  public resize(width: number, height: number): void {
    this.cssW = Math.max(200, Math.floor(width));
    this.cssH = Math.max(200, Math.floor(height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.floor(this.cssW * this.dpr);
    this.canvas.height = Math.floor(this.cssH * this.dpr);
    this.canvas.style.width = `${this.cssW}px`;
    this.canvas.style.height = `${this.cssH}px`;

    this.lightCanvas.width = Math.max(120, Math.floor(this.cssW / 3));
    this.lightCanvas.height = Math.max(100, Math.floor(this.cssH / 3));
  }

  public screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.lastCam.offsetX) / this.lastCam.zoom,
      y: (sy - this.lastCam.offsetY) / this.lastCam.zoom,
    };
  }

  private computeZoom(): number {
    // Finer 32px tiles need ~1.5x..2.0x zoom for crisp, richly detailed dark fantasy view
    const minDim = Math.min(this.cssW, this.cssH);
    if (minDim < 460) return 1.48; // portrait phone
    if (minDim < 820) return this.cssW >= 1100 ? 1.82 : 1.66; // desktop 720p / tablet
    return 2.05;
  }

  public render(state: GameState): void {
    const ctx = this.ctx;
    const map = state.map;
    const worldCfg = WORLD_CONFIGS[state.worldId];

    const key = `${map.worldId}:${map.floor}:${map.width}x${map.height}`;
    if (key !== this.builtMapKey) this.initMap(map);

    const zoom = this.computeZoom();
    const targetX = state.mode === 'title' ? map.heroSpawn.x : state.hero.x;
    const targetY = state.mode === 'title' ? map.heroSpawn.y - 18 : state.hero.y;
    const follow = state.mode === 'title' ? 0.06 : 0.14;
    this.camX += (targetX - this.camX) * follow;
    this.camY += (targetY - this.camY) * follow;

    const viewWorldW = this.cssW / zoom;
    const viewWorldH = this.cssH / zoom;
    let cx = this.camX;
    let cy = this.camY;
    if (viewWorldW < map.width) {
      cx = Math.max(viewWorldW / 2, Math.min(map.width - viewWorldW / 2, cx));
    } else {
      cx = map.width / 2;
    }
    if (viewWorldH < map.height) {
      cy = Math.max(viewWorldH / 2, Math.min(map.height - viewWorldH / 2, cy));
    } else {
      cy = map.height / 2;
    }

    let shakeX = 0;
    let shakeY = 0;
    if (state.shakeTimer > 0 && state.shakeMagnitude > 0) {
      shakeX = (Math.random() - 0.5) * 2 * state.shakeMagnitude;
      shakeY = (Math.random() - 0.5) * 2 * state.shakeMagnitude;
    }

    const offsetX = Math.round(this.cssW / 2 - cx * zoom + shakeX * zoom * 0.45);
    const offsetY = Math.round(this.cssH / 2 - cy * zoom + shakeY * zoom * 0.45);
    this.lastCam = { zoom, offsetX, offsetY, width: this.cssW, height: this.cssH };

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = worldCfg.palette.voidBg;
    ctx.fillRect(0, 0, this.cssW, this.cssH);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(zoom, zoom);

    // 1. Static pre-rendered map
    ctx.drawImage(this.mapCanvas, 0, 0);

    // 2. Animated static biome hazard tiles (bubbling acid / lava cracks)
    const hazFrame = Math.floor(state.time * 2.5) % 2;
    const hazSpr = this.sprites.biomes[state.worldId].hazard[hazFrame];
    const ts = map.tileSize;
    for (let y = 0; y < map.rows; y++) {
      for (let x = 0; x < map.cols; x++) {
        if (getTile(map, x, y) === 'hazard') {
          ctx.drawImage(hazSpr, x * ts, y * ts);
        }
      }
    }

    // 3. Lingering boss/swamp hazard zones
    for (const hz of state.hazardZones) {
      const alpha = Math.min(1, hz.life / Math.min(1, hz.maxLife));
      ctx.save();
      ctx.globalAlpha = 0.5 * alpha + Math.sin(state.time * 7) * 0.08;
      ctx.fillStyle = hz.kind === 'poison' ? '#40c057' : '#ff5d1f';
      ctx.beginPath();
      ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hz.kind === 'poison' ? '#b2f2bb' : '#ffd43b';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // 4. Active Floor/Boss Portal
    if (state.portalActive) {
      this.drawPortal(ctx, map.portalPos.x, map.portalPos.y, state.time, state.worldId);
    }

    // 5. Boss telegraphs (circles AND directional charge lanes)
    for (const tel of state.telegraphs) {
      const p = Math.min(1, tel.elapsed / tel.duration);
      ctx.save();
      if (tel.kind === 'boss_charge' && tel.x2 !== undefined && tel.y2 !== undefined) {
        ctx.strokeStyle = `rgba(255, 68, 56, ${0.42 + p * 0.4})`;
        ctx.lineWidth = tel.width ?? 32;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tel.x, tel.y);
        ctx.lineTo(tel.x2, tel.y2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 196, 102, ${0.55 + p * 0.4})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(tel.x, tel.y);
        ctx.lineTo(tel.x2, tel.y2);
        ctx.stroke();
      } else {
        const isPoison = tel.kind === 'poison_pool';
        const col = isPoison ? '64, 192, 87' : '220, 48, 36';
        ctx.fillStyle = `rgba(${col}, ${0.15 + p * 0.25})`;
        ctx.beginPath();
        ctx.arc(tel.x, tel.y, tel.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(${col}, ${0.65 + p * 0.35})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(tel.x, tel.y, tel.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(${col}, ${0.22 + p * 0.22})`;
        ctx.beginPath();
        ctx.arc(tel.x, tel.y, tel.radius * p, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Dash ghosts behind hero
    for (const g of state.dashGhosts) {
      const alpha = (g.life / g.maxLife) * 0.42;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(Math.round(g.x), Math.round(g.y));
      ctx.scale(g.facingX, 1);
      ctx.drawImage(this.sprites.hero[state.heroClass].flash, -16, -22);
      ctx.restore();
    }

    // 7. Ground drops & Diablo vertical rarity beams
    const nearby =
      state.mode === 'playing' || state.mode === 'floor_clear' || state.mode === 'victory'
        ? getNearestInteractable(state, 66)
        : null;

    for (const drop of state.drops) {
      const bob = Math.sin(state.time * 4.5 + drop.bobOffset) * 2.5;
      if (drop.kind === 'gold') {
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(drop.x - 6, drop.y + 4, 12, 3);
        ctx.drawImage(this.sprites.gold, Math.round(drop.x - 7), Math.round(drop.y - 7 + bob));
      } else if (drop.kind === 'essence') {
        ctx.fillStyle = 'rgba(34,184,207,0.32)';
        ctx.beginPath();
        ctx.arc(drop.x, drop.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(this.sprites.essence, Math.round(drop.x - 8), Math.round(drop.y - 10 + bob));
      } else if (drop.kind === 'potion') {
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(drop.x - 6, drop.y + 5, 12, 3);
        ctx.drawImage(this.sprites.potion, Math.round(drop.x - 7), Math.round(drop.y - 9 + bob));
      } else {
        const rarityColor = RARITY_COLORS[drop.item.rarity];
        const beamH =
          drop.item.rarity === 'legendary'
            ? 74
            : drop.item.rarity === 'rare'
              ? 48
              : drop.item.rarity === 'magic'
                ? 30
                : 14;
        const grad = ctx.createLinearGradient(drop.x, drop.y, drop.x, drop.y - beamH);
        grad.addColorStop(0, `${rarityColor}88`);
        grad.addColorStop(1, `${rarityColor}00`);
        ctx.fillStyle = grad;
        ctx.fillRect(
          drop.x - (drop.item.rarity === 'legendary' ? 5 : 3),
          drop.y - beamH,
          drop.item.rarity === 'legendary' ? 10 : 6,
          beamH
        );

        ctx.strokeStyle = `${rarityColor}cc`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(drop.x, drop.y + 4, 12, 5, 0, 0, Math.PI * 2);
        ctx.stroke();

        const icon =
          drop.item.slot === 'weapon'
            ? this.sprites.icons.weapon[drop.item.weaponType ?? 'sword']
            : drop.item.slot === 'offhand'
              ? this.sprites.icons.offhand[drop.item.offhandType ?? 'shield']
              : drop.item.slot === 'armor'
                ? this.sprites.icons.armor
                : this.sprites.icons.ring;
        ctx.drawImage(icon, Math.round(drop.x - 12), Math.round(drop.y - 16 + bob), 24, 24);
      }
    }

    // 8. Y-sorted entities
    const drawList: Array<{ y: number; draw: () => void }> = [];

    if (map.altarPos) {
      const aPos = map.altarPos;
      drawList.push({
        y: aPos.y,
        draw: () => {
          const frame = Math.floor(state.time * 2.5) % 2;
          ctx.fillStyle = 'rgba(130, 100, 255, 0.2)';
          ctx.beginPath();
          ctx.ellipse(aPos.x, aPos.y + 6, 20, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(this.sprites.altar[frame], Math.round(aPos.x - 16), Math.round(aPos.y - 20));
        },
      });
    }

    for (const chest of state.chests) {
      drawList.push({
        y: chest.y,
        draw: () => {
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fillRect(chest.x - 12, chest.y + 4, 24, 5);
          const spr = chest.opened ? this.sprites.chestOpen : this.sprites.chestClosed;
          ctx.drawImage(spr, Math.round(chest.x - 13), Math.round(chest.y - 14));
        },
      });
    }

    const torchFrames = this.sprites.biomes[state.worldId].torch;
    for (const torch of map.torches) {
      drawList.push({
        y: torch.y,
        draw: () => {
          const frame = Math.floor(state.time * 7 + torch.phase * 3) % 2;
          ctx.drawImage(torchFrames[frame], Math.round(torch.x - 8), Math.round(torch.y - 16));
        },
      });
    }

    for (const enemy of state.enemies) {
      drawList.push({ y: enemy.y, draw: () => this.drawEnemy(ctx, enemy, state.time) });
    }

    drawList.push({ y: state.hero.y, draw: () => this.drawHero(ctx, state) });

    drawList.sort((a, b) => a.y - b.y);
    for (const entry of drawList) entry.draw();

    // 9. Projectiles (directional arrows, bolts, spectral arrows, fireballs, venom, orbs)
    for (const proj of state.projectiles) {
      ctx.save();
      ctx.translate(proj.x, proj.y);
      ctx.rotate(proj.angle);
      if (proj.kind === 'arrow' || proj.kind === 'bolt' || proj.kind === 'spectral_arrow') {
        const len = proj.kind === 'bolt' ? 12 : 16;
        if (proj.kind === 'spectral_arrow') {
          ctx.fillStyle = 'rgba(99, 230, 190, 0.35)';
          ctx.fillRect(-len * 0.7, -3, len * 1.3, 6);
        }
        ctx.fillStyle = proj.color;
        ctx.fillRect(-len * 0.5, -1, len, 2);
        ctx.fillStyle = proj.kind === 'spectral_arrow' ? '#e6fcf5' : '#dfe4ee';
        ctx.fillRect(len * 0.35, -2.5, 4, 5);
        ctx.fillStyle = proj.kind === 'arrow' ? '#c93832' : '#74c0fc';
        ctx.fillRect(-len * 0.5 - 2, -2, 3, 4);
      } else {
        ctx.fillStyle = `${proj.color}55`;
        ctx.beginPath();
        ctx.arc(0, 0, proj.radius + 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = proj.color;
        ctx.beginPath();
        ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff9db';
        ctx.fillRect(-2, -2, 4, 4);
      }
      ctx.restore();
    }

    // 10. Slash arcs & Ash Nova
    for (const slash of state.slashes) {
      const p = slash.life / slash.maxLife;
      ctx.save();
      if (slash.kind === 'cleave') {
        ctx.strokeStyle = slash.color;
        ctx.globalAlpha = Math.min(1, p * 1.35);
        ctx.lineWidth = 8 * p + 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(slash.x, slash.y, slash.radius, slash.angle - slash.arc / 2, slash.angle + slash.arc / 2);
        ctx.stroke();

        ctx.strokeStyle = '#ff9f43';
        ctx.globalAlpha = p * 0.55;
        ctx.lineWidth = 4 * p;
        ctx.beginPath();
        ctx.arc(slash.x, slash.y, slash.radius - 8, slash.angle - slash.arc / 2, slash.angle + slash.arc / 2);
        ctx.stroke();
      } else {
        const r = 18 + slash.radius * (1 - p);
        ctx.strokeStyle = '#ff9b38';
        ctx.globalAlpha = p * 0.9;
        ctx.lineWidth = 10 * p + 2;
        ctx.beginPath();
        ctx.arc(slash.x, slash.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffe599';
        ctx.globalAlpha = p * 0.7;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(slash.x, slash.y, Math.max(8, r - 10), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 11. Particles
    for (const part of state.particles) {
      ctx.globalAlpha = Math.min(1, part.life / part.maxLife);
      ctx.fillStyle = part.color;
      ctx.fillRect(Math.round(part.x), Math.round(part.y), part.size, part.size);
    }
    ctx.globalAlpha = 1;

    ctx.restore(); // end world transform

    // 12. Spooky biome-tinted darkness mask + torch glows
    this.drawLighting(state, zoom, offsetX, offsetY);

    // 13. Glowing monster eyes rendered ABOVE darkness pass for spooky dungeon tension!
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(zoom, zoom);
    for (const e of state.enemies) {
      const dist = Math.hypot(e.x - state.hero.x, e.y - state.hero.y);
      if (dist > 340) continue;
      const isBoss = isBossKind(e.kind);
      const pair = this.sprites.enemies[e.kind];
      ctx.save();
      ctx.translate(Math.round(e.x), Math.round(e.y));
      ctx.scale(e.facingX, 1);
      ctx.drawImage(pair.eyes, isBoss ? -24 : -16, isBoss ? -34 : -22);
      ctx.restore();
    }
    ctx.restore();

    // 14. Screen-space floating damage numbers & item labels
    this.drawLabels(ctx, state, zoom, offsetX, offsetY, nearby?.id ?? null);

    // 15. Corner Minimap (during run)
    if (state.mode === 'playing' || state.mode === 'floor_clear' || state.mode === 'victory') {
      this.drawMinimap(ctx, state);
    }

    ctx.restore();
  }

  private drawPortal(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    time: number,
    worldId: WorldId
  ): void {
    const pulse = 0.88 + Math.sin(time * 4) * 0.12;
    ctx.save();
    const outerCol =
      worldId === 'swamp' ? '#51e6a2' : worldId === 'sanctum' ? '#ff6b35' : '#ffaa44';
    const grad = ctx.createRadialGradient(x, y, 4, x, y, 34 * pulse);
    grad.addColorStop(0, '#fff4cc');
    grad.addColorStop(0.45, outerCol);
    grad.addColorStop(0.85, 'rgba(180, 42, 32, 0.3)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, 34 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffd55a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 18 + Math.sin(time * 6) * 2.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawHero(ctx: CanvasRenderingContext2D, state: GameState): void {
    const h = state.hero;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.ellipse(h.x, h.y + 8, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Enchanted weapon aura glow around hero
    if (state.equipment.weapon && state.equipment.weapon.enchantments.length > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(177, 151, 252, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(h.x, h.y + 6, 15 + Math.sin(state.time * 5) * 1.5, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const frames = this.sprites.hero[state.heroClass];
    const isMoving = Math.hypot(h.vx, h.vy) > 10;
    let sprite = frames.idle;
    if (h.hurtFlashTimer > 0) sprite = frames.flash;
    else if (h.attackAnimTimer > 0) sprite = frames.attack;
    else if (isMoving) sprite = Math.floor(h.walkTime) % 2 === 0 ? frames.walk1 : frames.walk2;

    ctx.save();
    ctx.translate(Math.round(h.x), Math.round(h.y));
    if (h.invulnTimer > 0 && h.dashTimer <= 0 && Math.floor(state.time * 18) % 2 === 0) {
      ctx.globalAlpha = 0.65;
    }
    ctx.scale(h.facingX, 1);
    // Draw offhand shield/quiver behind or on off-side
    const offType = state.equipment.offhand?.offhandType;
    if (offType) {
      ctx.drawImage(this.sprites.offhands[offType], -20, -14, 18, 18);
    }
    ctx.drawImage(sprite, -16, -22);
    // Draw equipped weapon sprite!
    const wType = state.equipment.weapon?.weaponType ?? (state.heroClass === 'archer' ? 'bow' : 'sword');
    ctx.save();
    if (h.attackAnimTimer > 0 && (wType === 'sword' || wType === 'axe' || wType === 'mace' || wType === 'daggers')) {
      ctx.translate(10, -2);
      ctx.rotate(0.75);
      ctx.drawImage(this.sprites.weapons[wType], -6, -16, 22, 22);
    } else {
      ctx.drawImage(this.sprites.weapons[wType], 1, -18, 22, 22);
    }
    ctx.restore();
    ctx.restore();

    // Shield block dome flash
    if (h.blockFlashTimer > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(116, 192, 252, ${h.blockFlashTimer * 3.5})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(h.x, h.y - 2, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
    const isBoss = isBossKind(e.kind);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + (isBoss ? 12 : 7), isBoss ? 22 : 11, isBoss ? 8 : 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Elite glowing affix aura
    if (e.isElite) {
      const auraCol =
        e.eliteAffix === 'fiery'
          ? '#ff6b2b'
          : e.eliteAffix === 'vampiric'
            ? '#e03131'
            : e.eliteAffix === 'swift'
              ? '#66d9e8'
              : '#ffd43b';
      ctx.save();
      ctx.strokeStyle = auraCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 6, e.radius + 5 + Math.sin(time * 6) * 1.5, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const pair = this.sprites.enemies[e.kind];
    const sprite = e.hurtFlashTimer > 0 ? pair.flash : Math.floor(e.walkTime) % 2 === 0 ? pair.f1 : pair.f2;

    if (e.state === 'windup') {
      ctx.strokeStyle = 'rgba(255, 88, 62, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 4 + Math.sin(time * 28) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(Math.round(e.x), Math.round(e.y));
    ctx.scale(e.facingX, 1);
    ctx.drawImage(sprite, isBoss ? -24 : -16, isBoss ? -34 : -22);
    ctx.restore();

    // Burn / Stun indicators
    if (e.stunTimer > 0) {
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(e.x - 4 + Math.sin(time * 16) * 5, e.y - e.radius - 16, 4, 4);
    }

    if (!isBoss && (e.hp < e.maxHp || e.isElite)) {
      const bw = e.isElite ? 34 : 26;
      const bx = Math.round(e.x - bw / 2);
      const by = Math.round(e.y - (e.kind === 'brute' ? 30 : 26));
      ctx.fillStyle = '#09070a';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = '#331518';
      ctx.fillRect(bx, by, bw, 4);
      ctx.fillStyle = e.isElite ? '#ff9f43' : '#d43a3a';
      ctx.fillRect(bx, by, Math.max(1, Math.round((e.hp / e.maxHp) * bw)), 4);
    }
  }

  private drawLighting(state: GameState, zoom: number, offsetX: number, offsetY: number): void {
    const lctx = this.lightCtx;
    const lw = this.lightCanvas.width;
    const lh = this.lightCanvas.height;
    const sx = lw / this.cssW;
    const sy = lh / this.cssH;
    const worldCfg = WORLD_CONFIGS[state.worldId];

    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = worldCfg.palette.ambientMask;
    lctx.fillRect(0, 0, lw, lh);

    lctx.globalCompositeOperation = 'destination-out';
    const punchLight = (wx: number, wy: number, radiusWorld: number, strength: number) => {
      const px = (wx * zoom + offsetX) * sx;
      const py = (wy * zoom + offsetY) * sy;
      const pr = radiusWorld * zoom * sx;
      const g = lctx.createRadialGradient(px, py, pr * 0.14, px, py, pr);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(px, py, pr, 0, Math.PI * 2);
      lctx.fill();
    };

    const flicker = 1 + Math.sin(state.time * 5.2) * 0.04;
    punchLight(state.hero.x, state.hero.y, 260 * flicker, 1.0);

    for (const torch of state.map.torches) {
      const f = 0.92 + Math.sin(state.time * 8.5 + torch.phase * 4) * 0.08;
      punchLight(torch.x, torch.y, 175 * f, 0.95);
    }
    if (state.map.altarPos) {
      punchLight(state.map.altarPos.x, state.map.altarPos.y, 145, 0.92);
    }
    if (state.portalActive) {
      punchLight(state.map.portalPos.x, state.map.portalPos.y, 150, 0.96);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.lightCanvas, 0, 0, this.cssW, this.cssH);

    // Additive colored biome glow around torches
    ctx.globalCompositeOperation = 'lighter';
    for (const torch of state.map.torches) {
      const f = 0.9 + Math.sin(state.time * 9 + torch.phase * 5) * 0.1;
      const px = torch.x * zoom + offsetX;
      const py = (torch.y - 6) * zoom + offsetY;
      const r = 64 * zoom * f;
      const glow = ctx.createRadialGradient(px, py, 2, px, py, r);
      glow.addColorStop(0, worldCfg.palette.torchGlow);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.imageSmoothingEnabled = false;

    const vig = ctx.createRadialGradient(
      this.cssW / 2,
      this.cssH / 2,
      Math.min(this.cssW, this.cssH) * 0.34,
      this.cssW / 2,
      this.cssH / 2,
      Math.max(this.cssW, this.cssH) * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(5,3,8,0.68)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.cssW, this.cssH);
  }

  private drawLabels(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    zoom: number,
    offsetX: number,
    offsetY: number,
    highlightId: string | null
  ): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = 'bold 11px ui-serif, Georgia, serif';
    for (const drop of state.drops) {
      if (drop.kind !== 'item') continue;
      const dist = Math.hypot(drop.x - state.hero.x, drop.y - state.hero.y);
      const isHi = drop.id === highlightId;
      if (!isHi && dist > 125 && drop.item.rarity !== 'legendary') continue;

      const sx = drop.x * zoom + offsetX;
      const sy = (drop.y - 26) * zoom + offsetY;
      const prefix = drop.item.enchantments.length > 0 ? '✦ ' : '';
      const text = `${prefix}${drop.item.name}`;
      const tw = ctx.measureText(text).width;
      const padX = 6;
      ctx.fillStyle = isHi ? 'rgba(20, 14, 22, 0.94)' : 'rgba(11, 9, 12, 0.8)';
      ctx.strokeStyle = RARITY_COLORS[drop.item.rarity];
      ctx.lineWidth = isHi ? 1.5 : 1;
      ctx.fillRect(sx - tw / 2 - padX, sy - 9, tw + padX * 2, 18);
      ctx.strokeRect(sx - tw / 2 - padX, sy - 9, tw + padX * 2, 18);
      ctx.fillStyle = RARITY_COLORS[drop.item.rarity];
      ctx.fillText(text, sx, sy);
    }

    // Altar subtle label when nearby
    if (state.map.altarPos && Math.hypot(state.map.altarPos.x - state.hero.x, state.map.altarPos.y - state.hero.y) < 120) {
      const sx = state.map.altarPos.x * zoom + offsetX;
      const sy = (state.map.altarPos.y - 28) * zoom + offsetY;
      const text = '✦ Autel d’Enchantement';
      const tw = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(18, 12, 26, 0.9)';
      ctx.strokeStyle = '#b197fc';
      ctx.lineWidth = 1;
      ctx.fillRect(sx - tw / 2 - 6, sy - 9, tw + 12, 18);
      ctx.strokeRect(sx - tw / 2 - 6, sy - 9, tw + 12, 18);
      ctx.fillStyle = '#d0bfff';
      ctx.fillText(text, sx, sy);
    }

    for (const ft of state.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.6);
      const sx = ft.x * zoom + offsetX;
      const sy = ft.y * zoom + offsetY;
      ctx.globalAlpha = alpha;
      ctx.font = ft.isCrit
        ? '900 17px ui-serif, Georgia, serif'
        : '700 13px ui-serif, Georgia, serif';
      ctx.fillStyle = '#09070a';
      ctx.fillText(ft.text, sx + 1.5, sy + 1.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, sx, sy);
    }
    ctx.restore();
  }

  private drawMinimap(ctx: CanvasRenderingContext2D, state: GameState): void {
    const map = state.map;
    const isNarrow = this.cssW < 640;
    const scale = isNarrow ? 2.4 : 3.2;
    const mw = Math.round(map.cols * scale);
    const mh = Math.round(map.rows * scale);
    const mx = isNarrow ? 10 : this.cssW - mw - 14;
    const my = isNarrow ? 118 : 62;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 8, 14, 0.78)';
    ctx.strokeStyle = 'rgba(207, 160, 89, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
    ctx.strokeRect(mx - 2, my - 2, mw + 4, mh + 4);

    for (let ty = 0; ty < map.rows; ty++) {
      for (let tx = 0; tx < map.cols; tx++) {
        if (!map.explored[ty * map.cols + tx]) continue;
        const t = getTile(map, tx, ty);
        ctx.fillStyle =
          t === 'wall' || t === 'pillar'
            ? '#52495e'
            : t === 'hazard'
              ? '#c95b2a'
              : '#25202e';
        ctx.fillRect(mx + tx * scale, my + ty * scale, scale, scale);
      }
    }

    // Altar dot (violet)
    if (map.altarPos) {
      ctx.fillStyle = '#b197fc';
      ctx.fillRect(
        mx + (map.altarPos.x / map.tileSize) * scale - 2,
        my + (map.altarPos.y / map.tileSize) * scale - 2,
        4,
        4
      );
    }
    // Unopened chest dots (gold)
    for (const c of state.chests) {
      if (c.opened) continue;
      ctx.fillStyle = '#f2ca4b';
      ctx.fillRect(mx + (c.x / map.tileSize) * scale - 1.5, my + (c.y / map.tileSize) * scale - 1.5, 3, 3);
    }
    // Active portal dot (cyan)
    if (state.portalActive) {
      ctx.fillStyle = '#66d9e8';
      ctx.fillRect(
        mx + (map.portalPos.x / map.tileSize) * scale - 2,
        my + (map.portalPos.y / map.tileSize) * scale - 2,
        4,
        4
      );
    }
    // Enemy dots (red / orange for boss)
    for (const e of state.enemies) {
      const tx = Math.floor(e.x / map.tileSize);
      const ty = Math.floor(e.y / map.tileSize);
      if (!map.explored[ty * map.cols + tx] && !isBossKind(e.kind)) continue;
      ctx.fillStyle = isBossKind(e.kind) ? '#ff8b2e' : e.isElite ? '#ffd43b' : '#e0463c';
      const s = isBossKind(e.kind) ? 4 : 2.5;
      ctx.fillRect(mx + (e.x / map.tileSize) * scale - s / 2, my + (e.y / map.tileSize) * scale - s / 2, s, s);
    }
    // Hero dot (bright white)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(
      mx + (state.hero.x / map.tileSize) * scale - 2,
      my + (state.hero.y / map.tileSize) * scale - 2,
      4,
      4
    );
    ctx.restore();
  }
}
