import { getNearestInteractable } from '../game/engine';
import { getTile } from '../game/map';
import {
  RARITY_COLORS,
  type CryptMap,
  type Enemy,
  type GameState,
} from '../game/types';
import { getSpriteSheet, type SpriteSheet } from './sprites';

export interface CameraTransform {
  zoom: number;
  offsetX: number; // screen css px of world (0,0)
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
  private dpr = 1;
  private cssW = 1280;
  private cssH = 720;
  private camX = 256;
  private camY = 176;
  private lastCam: CameraTransform = { zoom: 3, offsetX: 0, offsetY: 0, width: 1280, height: 720 };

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
    this.mapCanvas.width = map.width;
    this.mapCanvas.height = map.height;
    const mctx = this.mapCanvas.getContext('2d')!;
    mctx.imageSmoothingEnabled = false;
    mctx.fillStyle = '#0b090c';
    mctx.fillRect(0, 0, map.width, map.height);

    const ts = map.tileSize;
    for (let y = 0; y < map.rows; y++) {
      for (let x = 0; x < map.cols; x++) {
        const tile = getTile(map, x, y);
        const px = x * ts;
        const py = y * ts;
        if (tile === 'floor') {
          const variant = map.variants[y * map.cols + x];
          mctx.drawImage(this.sprites.floors[variant], px, py);
          // Subtle ambient shadow directly beneath north walls / pillars
          if (getTile(map, x, y - 1) !== 'floor') {
            mctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
            mctx.fillRect(px, py, ts, 4);
          }
          if (getTile(map, x - 1, y) !== 'floor') {
            mctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
            mctx.fillRect(px, py, 2, ts);
          }
        } else if (tile === 'pillar') {
          mctx.drawImage(this.sprites.pillar, px, py);
        } else {
          // Use front beveled wall whenever floor lies directly south
          const southIsFloor = y + 1 < map.rows && getTile(map, x, y + 1) === 'floor';
          mctx.drawImage(southIsFloor ? this.sprites.wallFront : this.sprites.wallTop, px, py);
        }
      }
    }

    // Subtle gothic floor rune circle in center of arena
    const cx = map.heroSpawn.x;
    const cy = map.heroSpawn.y;
    mctx.save();
    mctx.strokeStyle = 'rgba(140, 106, 61, 0.25)';
    mctx.lineWidth = 1;
    mctx.beginPath();
    mctx.arc(cx, cy, 34, 0, Math.PI * 2);
    mctx.stroke();
    mctx.beginPath();
    mctx.arc(cx, cy, 24, 0, Math.PI * 2);
    mctx.stroke();
    mctx.restore();

    // Decorative bones baked onto static floor
    for (const bone of map.bones) {
      const sprite = this.sprites.bones[bone.variant % this.sprites.bones.length];
      mctx.drawImage(sprite, Math.round(bone.x - sprite.width / 2), Math.round(bone.y - sprite.height / 2));
    }

    // Portal stone pedestal under portal position
    mctx.fillStyle = '#2d2633';
    mctx.beginPath();
    mctx.arc(map.portalPos.x, map.portalPos.y, 13, 0, Math.PI * 2);
    mctx.fill();
    mctx.strokeStyle = '#6f5534';
    mctx.lineWidth = 1.5;
    mctx.stroke();
  }

  public resize(width: number, height: number): void {
    this.cssW = Math.max(200, Math.floor(width));
    this.cssH = Math.max(200, Math.floor(height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.floor(this.cssW * this.dpr);
    this.canvas.height = Math.floor(this.cssH * this.dpr);
    this.canvas.style.width = `${this.cssW}px`;
    this.canvas.style.height = `${this.cssH}px`;

    // Low-res lighting buffer for ultra-fast smooth atmospheric lighting on mobile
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
    // Frame crisp pixel art nicely across phone portrait, tablet, and desktop
    const minDim = Math.min(this.cssW, this.cssH);
    if (minDim < 460) {
      // Phone portrait / compact screen
      return 2.6;
    }
    if (minDim < 820) {
      // Tablet or desktop 720p
      return this.cssW >= 1100 ? 3.2 : 2.9;
    }
    return 3.5;
  }

  public render(state: GameState): void {
    const ctx = this.ctx;
    const map = state.map;

    if (this.mapCanvas.width !== map.width || this.mapCanvas.height !== map.height) {
      this.initMap(map);
    }

    const zoom = this.computeZoom();
    // Smooth camera follow centered on hero (or gentle overview on title)
    const targetX = state.mode === 'title' ? map.heroSpawn.x : state.hero.x;
    const targetY = state.mode === 'title' ? map.heroSpawn.y - 8 : state.hero.y;
    const follow = state.mode === 'title' ? 0.05 : 0.14;
    this.camX += (targetX - this.camX) * follow;
    this.camY += (targetY - this.camY) * follow;

    // Clamp camera inside map edges when viewport is smaller than map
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

    // Obsidian void around map
    ctx.fillStyle = '#0b090c';
    ctx.fillRect(0, 0, this.cssW, this.cssH);

    // Transform into crisp world coordinates
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(zoom, zoom);

    // 1. Pre-rendered crypt map
    ctx.drawImage(this.mapCanvas, 0, 0);

    // 2. Return portal animation when boss is defeated
    if (state.portalActive) {
      this.drawPortal(ctx, map.portalPos.x, map.portalPos.y, state.time);
    }

    // 3. Boss ground warning telegraphs
    for (const tel of state.telegraphs) {
      const p = Math.min(1, tel.elapsed / tel.duration);
      ctx.save();
      ctx.fillStyle = `rgba(210, 42, 34, ${0.14 + p * 0.28})`;
      ctx.beginPath();
      ctx.arc(tel.x, tel.y, tel.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 110, 64, ${0.55 + p * 0.45})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(tel.x, tel.y, tel.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Inner filling circle showing exact detonation timing
      ctx.fillStyle = `rgba(255, 92, 46, ${0.22 + p * 0.2})`;
      ctx.beginPath();
      ctx.arc(tel.x, tel.y, tel.radius * p, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Dash ghosts behind hero
    for (const g of state.dashGhosts) {
      const alpha = (g.life / g.maxLife) * 0.42;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(Math.round(g.x), Math.round(g.y));
      ctx.scale(g.facingX, 1);
      ctx.drawImage(this.sprites.heroHitFlash, -8, -11);
      ctx.restore();
    }

    // 5. Loot drops & Diablo vertical rarity beams
    const nearby = state.mode === 'playing' || state.mode === 'victory'
      ? getNearestInteractable(state, 42)
      : null;

    for (const drop of state.drops) {
      const bob = Math.sin(state.time * 4.5 + drop.bobOffset) * 1.4;
      if (drop.kind === 'gold') {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(drop.x - 3, drop.y + 2, 6, 2);
        ctx.drawImage(this.sprites.gold, Math.round(drop.x - 4), Math.round(drop.y - 4 + bob));
      } else if (drop.kind === 'potion') {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(drop.x - 3, drop.y + 3, 6, 2);
        ctx.drawImage(this.sprites.potion, Math.round(drop.x - 4), Math.round(drop.y - 5 + bob));
      } else {
        const rarityColor = RARITY_COLORS[drop.item.rarity];
        // Vertical glowing rarity light pillar (classic Diablo drop readability)
        const beamHeight =
          drop.item.rarity === 'legendary'
            ? 38
            : drop.item.rarity === 'rare'
              ? 24
              : drop.item.rarity === 'magic'
                ? 16
                : 8;
        const grad = ctx.createLinearGradient(drop.x, drop.y, drop.x, drop.y - beamHeight);
        grad.addColorStop(0, `${rarityColor}88`);
        grad.addColorStop(1, `${rarityColor}00`);
        ctx.fillStyle = grad;
        ctx.fillRect(drop.x - (drop.item.rarity === 'legendary' ? 2.5 : 1.5), drop.y - beamHeight, drop.item.rarity === 'legendary' ? 5 : 3, beamHeight);

        // Ground glow ring
        ctx.strokeStyle = `${rarityColor}aa`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.ellipse(drop.x, drop.y + 2, 6, 3, 0, 0, Math.PI * 2);
        ctx.stroke();

        const icon = this.sprites.icons[drop.item.slot];
        ctx.drawImage(icon, Math.round(drop.x - 5.5), Math.round(drop.y - 7 + bob), 11, 11);
      }
    }

    // 6. Y-sorted entities (chests, torches, enemies, hero)
    const drawList: Array<{ y: number; draw: () => void }> = [];

    for (const chest of state.chests) {
      drawList.push({
        y: chest.y,
        draw: () => {
          ctx.fillStyle = 'rgba(0,0,0,0.42)';
          ctx.fillRect(chest.x - 7, chest.y + 2, 14, 3);
          const spr = chest.opened ? this.sprites.chestOpen : this.sprites.chestClosed;
          ctx.drawImage(spr, Math.round(chest.x - 8), Math.round(chest.y - 7));
        },
      });
    }

    for (const torch of map.torches) {
      drawList.push({
        y: torch.y,
        draw: () => {
          const frame = Math.floor(state.time * 7 + torch.phase * 3) % 2;
          const spr = this.sprites.torch[frame];
          ctx.drawImage(spr, Math.round(torch.x - 4), Math.round(torch.y - 7));
        },
      });
    }

    for (const enemy of state.enemies) {
      drawList.push({
        y: enemy.y,
        draw: () => this.drawEnemy(ctx, enemy, state.time),
      });
    }

    drawList.push({
      y: state.hero.y,
      draw: () => this.drawHero(ctx, state),
    });

    drawList.sort((a, b) => a.y - b.y);
    for (const entry of drawList) {
      entry.draw();
    }

    // 7. Projectiles
    for (const proj of state.projectiles) {
      ctx.fillStyle = 'rgba(255, 110, 40, 0.35)';
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, proj.radius + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = proj.color;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(proj.x - 1, proj.y - 1, 2, 2);
    }

    // 8. Slash arcs & Ash Nova shockwave
    for (const slash of state.slashes) {
      const p = slash.life / slash.maxLife;
      ctx.save();
      if (slash.kind === 'cleave') {
        ctx.strokeStyle = slash.color;
        ctx.globalAlpha = Math.min(1, p * 1.4);
        ctx.lineWidth = 4.5 * p + 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(slash.x, slash.y, slash.radius, slash.angle - slash.arc / 2, slash.angle + slash.arc / 2);
        ctx.stroke();

        ctx.strokeStyle = '#ff9f43';
        ctx.globalAlpha = p * 0.6;
        ctx.lineWidth = 2.2 * p;
        ctx.beginPath();
        ctx.arc(slash.x, slash.y, slash.radius - 4, slash.angle - slash.arc / 2, slash.angle + slash.arc / 2);
        ctx.stroke();
      } else {
        const expand = 1 - p;
        const r = 10 + slash.radius * expand;
        ctx.strokeStyle = '#ff9b38';
        ctx.globalAlpha = p * 0.9;
        ctx.lineWidth = 6 * p + 1;
        ctx.beginPath();
        ctx.arc(slash.x, slash.y, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#ffe599';
        ctx.globalAlpha = p * 0.7;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(slash.x, slash.y, Math.max(4, r - 6), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 9. Particles
    for (const part of state.particles) {
      const alpha = Math.min(1, part.life / part.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = part.color;
      ctx.fillRect(Math.round(part.x), Math.round(part.y), part.size, part.size);
    }
    ctx.globalAlpha = 1;

    ctx.restore(); // end world transform

    // 10. Atmospheric dynamic gothic lighting overlay
    this.drawLighting(state, zoom, offsetX, offsetY);

    // 11. Screen-space crisp labels (floating damage numbers + ground item nameplates)
    this.drawLabels(ctx, state, zoom, offsetX, offsetY, nearby?.id ?? null);

    ctx.restore();
  }

  private drawPortal(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
    const pulse = 0.85 + Math.sin(time * 4) * 0.15;
    ctx.save();
    const grad = ctx.createRadialGradient(x, y, 2, x, y, 16 * pulse);
    grad.addColorStop(0, '#ffe89c');
    grad.addColorStop(0.45, '#ff8b2e');
    grad.addColorStop(0.85, 'rgba(180, 42, 32, 0.35)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, 16 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffd55a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, 9 + Math.sin(time * 6) * 1.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawHero(ctx: CanvasRenderingContext2D, state: GameState): void {
    const h = state.hero;
    // Ground contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(h.x, h.y + 4, 6.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    const isMoving = Math.hypot(h.vx, h.vy) > 4;
    let sprite = this.sprites.heroIdle;
    if (h.hurtFlashTimer > 0) {
      sprite = this.sprites.heroHitFlash;
    } else if (h.attackAnimTimer > 0) {
      sprite = this.sprites.heroAttack;
    } else if (isMoving) {
      sprite = Math.floor(h.walkTime) % 2 === 0 ? this.sprites.heroWalk1 : this.sprites.heroWalk2;
    }

    ctx.save();
    ctx.translate(Math.round(h.x), Math.round(h.y));
    if (h.invulnTimer > 0 && h.dashTimer <= 0 && Math.floor(state.time * 18) % 2 === 0) {
      ctx.globalAlpha = 0.65;
    }
    ctx.scale(h.facingX, 1);
    ctx.drawImage(sprite, -8, -11);
    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
    const isBoss = e.kind === 'boss';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + (isBoss ? 7 : 4), isBoss ? 11 : 6, isBoss ? 4.5 : 2.6, 0, 0, Math.PI * 2);
    ctx.fill();

    const frame = Math.floor(e.walkTime) % 2;
    let sprite: HTMLCanvasElement;
    if (e.hurtFlashTimer > 0) {
      sprite = isBoss
        ? this.sprites.bossFlash
        : e.kind === 'cultist'
          ? this.sprites.cultistFlash
          : this.sprites.skeletonFlash;
    } else if (isBoss) {
      sprite = frame === 0 ? this.sprites.boss1 : this.sprites.boss2;
    } else if (e.kind === 'cultist') {
      sprite = frame === 0 ? this.sprites.cultist1 : this.sprites.cultist2;
    } else {
      sprite = frame === 0 ? this.sprites.skeleton1 : this.sprites.skeleton2;
    }

    // Windup telegraph rim pulse
    if (e.state === 'windup') {
      ctx.strokeStyle = 'rgba(255, 88, 62, 0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 2 + Math.sin(time * 28) * 1.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(Math.round(e.x), Math.round(e.y));
    ctx.scale(e.facingX, 1);
    if (isBoss) {
      ctx.drawImage(sprite, -12, -16);
    } else {
      ctx.drawImage(sprite, -8, -11);
    }
    ctx.restore();

    // Compact enemy HP bar (boss also has full bar at top of HUD)
    if (!isBoss && e.hp < e.maxHp) {
      const bw = 14;
      const bx = Math.round(e.x - bw / 2);
      const by = Math.round(e.y - 14);
      ctx.fillStyle = '#0b090c';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
      ctx.fillStyle = '#3a1a1a';
      ctx.fillRect(bx, by, bw, 2);
      ctx.fillStyle = '#d43a3a';
      ctx.fillRect(bx, by, Math.max(1, Math.round((e.hp / e.maxHp) * bw)), 2);
    }
  }

  private drawLighting(state: GameState, zoom: number, offsetX: number, offsetY: number): void {
    const lctx = this.lightCtx;
    const lw = this.lightCanvas.width;
    const lh = this.lightCanvas.height;
    const sx = lw / this.cssW;
    const sy = lh / this.cssH;

    // Warm dark ambient shadow (rich dark fantasy without crushing walls into pure black)
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = 'rgba(12, 9, 16, 0.40)';
    lctx.fillRect(0, 0, lw, lh);

    // Cut out warm light pools around hero & flickering torches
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

    const heroFlicker = 1 + Math.sin(state.time * 5.2) * 0.04;
    punchLight(state.hero.x, state.hero.y, 165 * heroFlicker, 1.0);

    for (const torch of state.map.torches) {
      const f = 0.92 + Math.sin(state.time * 8.5 + torch.phase * 4) * 0.08;
      punchLight(torch.x, torch.y, 106 * f, 0.96);
    }

    if (state.portalActive) {
      punchLight(state.map.portalPos.x, state.map.portalPos.y, 88, 0.96);
    }

    // Stamp shadow map over scene
    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.lightCanvas, 0, 0, this.cssW, this.cssH);

    // Additive warm torch glow tint
    ctx.globalCompositeOperation = 'lighter';
    for (const torch of state.map.torches) {
      const f = 0.9 + Math.sin(state.time * 9 + torch.phase * 5) * 0.1;
      const px = torch.x * zoom + offsetX;
      const py = (torch.y - 3) * zoom + offsetY;
      const r = 34 * zoom * f;
      const glow = ctx.createRadialGradient(px, py, 2, px, py, r);
      glow.addColorStop(0, 'rgba(255, 148, 52, 0.22)');
      glow.addColorStop(1, 'rgba(255, 92, 24, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.imageSmoothingEnabled = false;

    // Subtle gothic edge vignette
    const vig = ctx.createRadialGradient(
      this.cssW / 2,
      this.cssH / 2,
      Math.min(this.cssW, this.cssH) * 0.34,
      this.cssW / 2,
      this.cssH / 2,
      Math.max(this.cssW, this.cssH) * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6,4,8,0.62)');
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

    // Ground item nameplates when hero is near or item is legendary/rare
    ctx.font = 'bold 11px ui-serif, Georgia, serif';
    for (const drop of state.drops) {
      if (drop.kind !== 'item') continue;
      const dist = Math.hypot(drop.x - state.hero.x, drop.y - state.hero.y);
      const isHighlighted = drop.id === highlightId;
      if (!isHighlighted && dist > 64 && drop.item.rarity !== 'legendary') continue;

      const sx = drop.x * zoom + offsetX;
      const sy = (drop.y - 14) * zoom + offsetY;
      const text = drop.item.name;
      const tw = ctx.measureText(text).width;
      const padX = 6;
      ctx.fillStyle = isHighlighted ? 'rgba(20, 14, 18, 0.92)' : 'rgba(11, 9, 12, 0.78)';
      ctx.strokeStyle = RARITY_COLORS[drop.item.rarity];
      ctx.lineWidth = isHighlighted ? 1.5 : 1;
      ctx.fillRect(sx - tw / 2 - padX, sy - 9, tw + padX * 2, 18);
      ctx.strokeRect(sx - tw / 2 - padX, sy - 9, tw + padX * 2, 18);
      ctx.fillStyle = RARITY_COLORS[drop.item.rarity];
      ctx.fillText(text, sx, sy);
    }

    // Floating combat damage numbers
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
}
