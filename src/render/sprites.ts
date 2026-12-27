import type {
  DecorKind,
  EnemyKind,
  HeroClass,
  OffhandType,
  WeaponType,
  WorldId,
} from '../game/types';

export interface BiomeTiles {
  floors: HTMLCanvasElement[];
  wallTop: HTMLCanvasElement;
  wallFront: HTMLCanvasElement;
  pillar: HTMLCanvasElement;
  hazard: [HTMLCanvasElement, HTMLCanvasElement];
  torch: [HTMLCanvasElement, HTMLCanvasElement];
}

export interface SpritePair {
  f1: HTMLCanvasElement;
  f2: HTMLCanvasElement;
  flash: HTMLCanvasElement;
  eyes: HTMLCanvasElement;
}

export interface SpriteSheet {
  hero: Record<HeroClass, { idle: HTMLCanvasElement; walk1: HTMLCanvasElement; walk2: HTMLCanvasElement; attack: HTMLCanvasElement; flash: HTMLCanvasElement }>;
  weapons: Record<WeaponType, HTMLCanvasElement>;
  offhands: Record<OffhandType, HTMLCanvasElement>;
  enemies: Record<EnemyKind, SpritePair>;
  biomes: Record<WorldId, BiomeTiles>;
  decor: Record<DecorKind, HTMLCanvasElement>;
  altar: [HTMLCanvasElement, HTMLCanvasElement];
  chestClosed: HTMLCanvasElement;
  chestOpen: HTMLCanvasElement;
  gold: HTMLCanvasElement;
  essence: HTMLCanvasElement;
  potion: HTMLCanvasElement;
  icons: {
    weapon: Record<WeaponType, HTMLCanvasElement>;
    offhand: Record<OffhandType, HTMLCanvasElement>;
    armor: HTMLCanvasElement;
    ring: HTMLCanvasElement;
  };
}

class PixelPainter {
  public readonly canvas: HTMLCanvasElement;
  public readonly ctx: CanvasRenderingContext2D;
  public readonly w: number;
  public readonly h: number;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
  }

  public px(x: number, y: number, color: string): this {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    return this;
  }

  public rect(x: number, y: number, w: number, h: number, color: string): this {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    return this;
  }

  public circle(cx: number, cy: number, r: number, color: string): this {
    this.ctx.fillStyle = color;
    const r2 = r * r;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r2) {
          this.ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return this;
  }

  public line(x0: number, y0: number, x1: number, y1: number, color: string, thick = 1): this {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = Math.round(x0 + (x1 - x0) * t);
      const y = Math.round(y0 + (y1 - y0) * t);
      this.rect(x, y, thick, thick, color);
    }
    return this;
  }

  public addOutline(outlineColor = '#0a070d'): this {
    const img = this.ctx.getImageData(0, 0, this.w, this.h);
    const src = new Uint8ClampedArray(img.data);
    const hex = outlineColor.replace('#', '');
    const or = parseInt(hex.slice(0, 2), 16);
    const og = parseInt(hex.slice(2, 4), 16);
    const ob = parseInt(hex.slice(4, 6), 16);

    const alphaAt = (x: number, y: number): number => {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
      return src[(y * this.w + x) * 4 + 3];
    };

    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const idx = (y * this.w + x) * 4;
        if (src[idx + 3] > 0) continue;
        if (
          alphaAt(x - 1, y) > 0 ||
          alphaAt(x + 1, y) > 0 ||
          alphaAt(x, y - 1) > 0 ||
          alphaAt(x, y + 1) > 0
        ) {
          img.data[idx] = or;
          img.data[idx + 1] = og;
          img.data[idx + 2] = ob;
          img.data[idx + 3] = 255;
        }
      }
    }
    this.ctx.putImageData(img, 0, 0);
    return this;
  }
}

function makeSolidFlash(src: HTMLCanvasElement, color = '#ffffff'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

function makeEyesOnly(w: number, h: number, points: Array<[number, number, string]>): HTMLCanvasElement {
  const p = new PixelPainter(w, h);
  for (const [x, y, col] of points) p.px(x, y, col);
  return p.canvas;
}

// ==========================================
// 32x32 EXPRESSIVE HEROES ("une belle tronche")
// ==========================================
function buildKnightFrame(legPhase: number, attacking = false): HTMLCanvasElement {
  const p = new PixelPainter(32, 32);
  const bob = legPhase === 1 ? -1 : 0;

  // Flowing crimson cape behind body
  p.rect(8, 12 + bob, 14, 13, '#5c1414');
  p.rect(7, 15 + bob, 4, 10 + (legPhase === 2 ? 1 : 0), '#7d1b1b');
  p.rect(19, 14 + bob, 4, 11, '#471010');
  p.rect(9, 13 + bob, 4, 9, '#b52828');

  // Steel boots & legs
  const lLeg = legPhase === 1 ? -2 : legPhase === 2 ? 1 : 0;
  const rLeg = legPhase === 1 ? 1 : legPhase === 2 ? -2 : 0;
  p.rect(11, 22 + lLeg, 4, 6, '#3e4450');
  p.rect(11, 26 + lLeg, 5, 3, '#5e432c');
  p.rect(16, 22 + rLeg, 4, 6, '#505766');
  p.rect(16, 26 + rLeg, 5, 3, '#725135');
  p.rect(11, 23 + lLeg, 2, 2, '#9299a8'); // knee guard highlight
  p.rect(17, 23 + rLeg, 2, 2, '#aeb5c4');

  // Articulated torso armor + crimson-gold tabard
  p.rect(10, 12 + bob, 11, 10, '#626977');
  p.rect(11, 13 + bob, 9, 8, '#8a92a2');
  p.rect(13, 13 + bob, 5, 10, '#a62626'); // crimson tabard
  p.rect(14, 14 + bob, 3, 8, '#c93832');
  p.rect(15, 15 + bob, 1, 5, '#e8bc5e'); // gold cross trim
  p.rect(14, 16 + bob, 3, 1, '#e8bc5e');
  p.rect(10, 19 + bob, 11, 2, '#4c321d'); // leather belt
  p.rect(14, 19 + bob, 3, 2, '#e6b856'); // gold buckle

  // Rounded steel pauldrons with bronze trim
  p.rect(8, 11 + bob, 4, 5, '#7e8696');
  p.rect(9, 11 + bob, 2, 2, '#cfd5e2');
  p.rect(8, 15 + bob, 4, 1, '#b88940');
  p.rect(19, 11 + bob, 4, 5, '#687080');
  p.rect(20, 11 + bob, 2, 2, '#bcc3d2');
  p.rect(19, 15 + bob, 4, 1, '#b88940');

  // Gauntlet arm (forward when attacking)
  if (attacking) {
    p.rect(21, 13 + bob, 5, 3, '#8a92a2');
    p.rect(24, 12 + bob, 3, 3, '#cfd5e2');
  } else {
    p.rect(20, 15 + bob, 3, 5, '#757d8c');
    p.rect(20, 18 + bob, 3, 2, '#b88940');
  }

  // Expressive face under open-faced steel helm
  p.rect(11, 5 + bob, 9, 7, '#6b7382');
  p.rect(12, 6 + bob, 7, 5, '#e5b892'); // warm skin
  p.rect(12, 10 + bob, 7, 2, '#5c3c28'); // trimmed dark beard / jaw shade
  p.rect(13, 8 + bob, 2, 1, '#3b2416'); // left brow
  p.rect(16, 8 + bob, 2, 1, '#3b2416'); // right brow
  p.px(13, 9 + bob, '#1a1210');
  p.px(14, 9 + bob, '#ffbe55'); // determined amber eye glint
  p.px(17, 9 + bob, '#1a1210');
  p.px(16, 9 + bob, '#ffbe55');

  // Crowned steel helmet + crimson plume
  p.rect(10, 4 + bob, 11, 3, '#8b93a3');
  p.rect(11, 3 + bob, 9, 2, '#bcc4d4');
  p.rect(12, 3 + bob, 4, 1, '#eef2fa'); // specular shine
  p.rect(10, 6 + bob, 2, 4, '#6f7787'); // cheekguard
  p.rect(19, 6 + bob, 2, 4, '#5a6270');
  p.rect(15, 5 + bob, 1, 2, '#d8a64e'); // nasal strip
  // Flowing crimson crest plume
  p.rect(14, 1 + bob, 3, 2, '#b52828');
  p.rect(11, 1 + bob, 3, 2, '#d93d35');
  p.rect(9, 2 + bob, 3, 2, '#8c1d1d');
  // Small steel wing horns
  p.px(9, 4 + bob, '#cfd5e2');
  p.px(8, 3 + bob, '#eef2fa');
  p.px(21, 4 + bob, '#a4acb8');
  p.px(22, 3 + bob, '#cfd5e2');

  p.addOutline('#0a070d');
  return p.canvas;
}

function buildArcherFrame(legPhase: number, attacking = false): HTMLCanvasElement {
  const p = new PixelPainter(32, 32);
  const bob = legPhase === 1 ? -1 : 0;

  // Quiver straps behind shoulder
  p.line(10, 8 + bob, 8, 17 + bob, '#5a3a22', 3);
  p.px(8, 6 + bob, '#f2e8cf'); // arrow fletching
  p.px(10, 5 + bob, '#f2e8cf');
  p.px(11, 6 + bob, '#d9c8a3');

  // Dark forest hunter cloak
  p.rect(8, 11 + bob, 15, 13, '#1a3829');
  p.rect(9, 12 + bob, 6, 11, '#26523b');
  p.rect(17, 13 + bob, 5, 10, '#14291e');
  p.rect(7, 16 + bob, 3, 7 + (legPhase === 2 ? 1 : 0), '#1f4230');

  // Agile leather boots & greaves
  const lLeg = legPhase === 1 ? -2 : legPhase === 2 ? 1 : 0;
  const rLeg = legPhase === 1 ? 1 : legPhase === 2 ? -2 : 0;
  p.rect(11, 22 + lLeg, 4, 6, '#362d26');
  p.rect(11, 26 + lLeg, 5, 3, '#4f331e');
  p.rect(16, 22 + rLeg, 4, 6, '#40352c');
  p.rect(16, 26 + rLeg, 5, 3, '#634128');

  // Fitted leather tunic + bronze chest strap
  p.rect(11, 12 + bob, 9, 10, '#4f3622');
  p.rect(12, 13 + bob, 7, 8, '#6e4c30');
  p.line(11, 12 + bob, 19, 19 + bob, '#2e1f14', 2);
  p.px(15, 15 + bob, '#d6a456'); // strap buckle
  p.rect(11, 19 + bob, 9, 2, '#3b2618');
  p.rect(14, 19 + bob, 3, 2, '#d6a456');

  // Hooded cloak shoulders
  p.rect(9, 11 + bob, 13, 3, '#2b5e43');
  p.rect(10, 11 + bob, 5, 1, '#438562');

  // Hands
  if (attacking) {
    p.rect(20, 13 + bob, 5, 3, '#6e4c30');
    p.rect(24, 13 + bob, 2, 2, '#e5b892');
  } else {
    p.rect(20, 15 + bob, 3, 4, '#4f3622');
    p.rect(20, 18 + bob, 2, 2, '#e5b892');
  }

  // Deep hood framing expressive hunter face & scarf
  p.rect(10, 3 + bob, 11, 9, '#1e4230');
  p.rect(11, 2 + bob, 9, 3, '#2b5e43');
  p.rect(12, 2 + bob, 5, 1, '#438562');
  p.rect(12, 6 + bob, 7, 5, '#e5b892'); // face
  p.rect(12, 5 + bob, 7, 2, '#382218'); // dark hair fringe
  p.rect(12, 9 + bob, 7, 3, '#234a36'); // lower scarf mask
  p.rect(13, 10 + bob, 5, 1, '#366b4f');
  p.px(13, 8 + bob, '#151214');
  p.px(14, 8 + bob, '#74f0be'); // sharp emerald-cyan eyes
  p.px(16, 8 + bob, '#74f0be');
  p.px(17, 8 + bob, '#151214');

  p.addOutline('#0a070d');
  return p.canvas;
}

// ==========================================
// WEAPONS & OFFHANDS (24x24 overlays & icons)
// ==========================================
function buildWeaponSprite(type: WeaponType): HTMLCanvasElement {
  const p = new PixelPainter(28, 28);
  if (type === 'sword') {
    p.line(7, 21, 21, 7, '#cfd5e2', 2);
    p.line(8, 20, 22, 6, '#ffffff', 1);
    p.line(10, 16, 12, 18, '#cfa059', 2);
    p.line(6, 22, 9, 19, '#5e3c22', 2);
    p.px(5, 23, '#cfa059');
  } else if (type === 'axe') {
    p.line(6, 22, 19, 9, '#69462b', 2);
    p.rect(15, 5, 7, 7, '#8a92a2');
    p.rect(18, 4, 5, 9, '#dfe4ee');
    p.rect(21, 5, 2, 7, '#ffffff');
    p.px(17, 11, '#cfa059');
    p.px(5, 23, '#cfa059');
  } else if (type === 'daggers') {
    p.line(6, 19, 15, 10, '#bfc7d6', 2);
    p.line(12, 22, 22, 12, '#dfe4ee', 2);
    p.px(15, 9, '#ffffff');
    p.px(22, 11, '#ffffff');
    p.rect(5, 19, 3, 2, '#9c6f34');
    p.rect(11, 21, 3, 2, '#9c6f34');
  } else if (type === 'mace') {
    p.line(6, 22, 17, 11, '#5e3f27', 2);
    p.circle(19, 9, 4, '#6b7382');
    p.circle(18, 8, 2.5, '#adb5c4');
    p.px(19, 4, '#dfe4ee');
    p.px(24, 9, '#dfe4ee');
    p.px(22, 6, '#ffffff');
    p.px(16, 6, '#cfa059');
    p.px(5, 23, '#cfa059');
  } else if (type === 'bow') {
    p.line(11, 4, 18, 8, '#7a4e28', 2);
    p.line(18, 8, 20, 14, '#8f5c30', 2);
    p.line(20, 14, 18, 20, '#7a4e28', 2);
    p.line(18, 20, 11, 24, '#5e3b1d', 2);
    p.line(11, 5, 11, 23, '#e8e0cf', 1); // bowstring
    p.line(10, 14, 24, 14, '#d9c39b', 1); // nocked arrow
    p.px(24, 14, '#dfe4ee');
  } else {
    // crossbow
    p.line(6, 17, 20, 11, '#5e3e24', 3);
    p.line(14, 5, 22, 19, '#7f8796', 2);
    p.line(14, 6, 11, 14, '#e6ddcc', 1);
    p.line(21, 18, 11, 14, '#e6ddcc', 1);
    p.line(11, 14, 24, 9, '#f0f4ff', 1); // bolt
    p.px(24, 9, '#ffbe55');
  }
  p.addOutline('#0a070d');
  return p.canvas;
}

function buildOffhandSprite(type: OffhandType): HTMLCanvasElement {
  const p = new PixelPainter(24, 24);
  if (type === 'shield') {
    p.rect(6, 4, 12, 11, '#6f7787');
    p.rect(7, 15, 10, 3, '#5c6372');
    p.rect(9, 18, 6, 2, '#4c5260');
    p.rect(7, 5, 10, 9, '#9e2626'); // heraldic crimson
    p.rect(11, 5, 2, 12, '#d8aa54');
    p.rect(7, 9, 10, 2, '#d8aa54');
    p.rect(10, 8, 4, 4, '#f2ca4b');
    p.px(8, 6, '#e04f43');
  } else {
    // quiver
    p.line(7, 19, 15, 7, '#634024', 5);
    p.line(8, 18, 15, 8, '#8a5a34', 3);
    p.rect(11, 5, 2, 3, '#f2e8cf');
    p.rect(14, 4, 2, 3, '#f2e8cf');
    p.rect(16, 6, 2, 3, '#51cf66');
    p.rect(8, 13, 6, 2, '#d6a456');
  }
  p.addOutline('#0a070d');
  return p.canvas;
}

function buildArmorIcon(): HTMLCanvasElement {
  const p = new PixelPainter(24, 24);
  p.rect(6, 4, 12, 15, '#687080');
  p.rect(3, 5, 4, 5, '#8a92a2');
  p.rect(17, 5, 4, 5, '#596170');
  p.rect(8, 5, 8, 11, '#9aa3b5');
  p.rect(10, 6, 4, 8, '#c5ccdc');
  p.rect(8, 13, 8, 2, '#b88940');
  p.rect(11, 13, 2, 2, '#ffd55a');
  p.rect(7, 16, 4, 4, '#757e8f');
  p.rect(13, 16, 4, 4, '#5a6270');
  p.addOutline('#0a070d');
  return p.canvas;
}

function buildRingIcon(): HTMLCanvasElement {
  const p = new PixelPainter(24, 24);
  p.circle(12, 13, 7, '#cfa059');
  p.circle(12, 13, 4.2, 'rgba(0,0,0,0)');
  p.ctx.clearRect(9, 10, 6, 6);
  p.rect(9, 4, 6, 5, '#e85d35');
  p.rect(10, 5, 4, 3, '#ffbe55');
  p.px(11, 5, '#ffffff');
  p.addOutline('#0a070d');
  return p.canvas;
}

// ==========================================
// 32x32 MONSTERS & 48x48 WORLD BOSSES
// ==========================================
function buildSkeleton(): SpritePair {
  const make = (f: number) => {
    const p = new PixelPainter(32, 32);
    const b = f === 0 ? 0 : -1;
    // Skull
    p.rect(11, 5 + b, 10, 8, '#d4cab6');
    p.rect(12, 4 + b, 8, 2, '#efe8d8');
    p.rect(13, 8 + b, 2, 2, '#141016');
    p.rect(17, 8 + b, 2, 2, '#141016');
    p.px(13, 9 + b, '#ff6b4a'); // subtle ember pinpoints
    p.px(17, 9 + b, '#ff6b4a');
    p.rect(13, 12 + b, 6, 2, '#b8ae9b');
    p.px(14, 13 + b, '#1a151c');
    p.px(16, 13 + b, '#1a151c');
    // Ribs & spine
    p.rect(15, 14 + b, 2, 8, '#a69d8b');
    p.rect(11, 15 + b, 10, 2, '#d4cab6');
    p.rect(12, 18 + b, 8, 1, '#c2b8a3');
    p.rect(13, 20 + b, 6, 1, '#a69d8b');
    // Legs
    p.rect(12, 22 + (f === 0 ? 0 : 1), 2, 6, '#c2b8a3');
    p.rect(18, 22 + (f === 0 ? 1 : 0), 2, 6, '#c2b8a3');
    // Rusted sword
    p.rect(8, 15 + b, 3, 5, '#b8ae9b');
    p.line(21, 19 + b, 26, 9 + b, '#8c8378', 2);
    p.px(26, 9 + b, '#cf9563');
    p.addOutline('#0a070d');
    return p.canvas;
  };
  const f1 = make(0);
  const f2 = make(1);
  return {
    f1,
    f2,
    flash: makeSolidFlash(f1),
    eyes: makeEyesOnly(32, 32, [
      [13, 9, '#ff7b4a'], [14, 9, '#ff7b4a'],
      [17, 9, '#ff7b4a'], [18, 9, '#ff7b4a'],
    ]),
  };
}

function buildGhoul(): SpritePair {
  const make = (f: number) => {
    const p = new PixelPainter(32, 32);
    const b = f === 0 ? 0 : 1;
    // Hunched rotting corpse body
    p.rect(10, 10 + b, 12, 12, '#4a6354');
    p.rect(11, 11 + b, 9, 8, '#668772');
    p.rect(13, 15 + b, 5, 4, '#7a2c2c'); // gore stain
    p.rect(12, 6 + b, 9, 7, '#7d9e87'); // head hunched forward
    p.rect(13, 7 + b, 3, 1, '#314237');
    p.px(13, 9 + b, '#d8f5a2');
    p.px(17, 9 + b, '#d8f5a2');
    p.rect(13, 11 + b, 6, 2, '#3d1d1d'); // snarling mouth
    p.px(14, 11 + b, '#efe8d8');
    p.px(17, 11 + b, '#efe8d8');
    // Long clawed arms
    p.rect(6, 12 + b, 4, 8, '#587562');
    p.px(6, 20 + b, '#d4cab6');
    p.px(8, 21 + b, '#d4cab6');
    p.rect(22, 12 + (f === 0 ? 1 : -1), 4, 8, '#587562');
    p.px(25, 20 + (f === 0 ? 1 : -1), '#d4cab6');
    // Legs
    p.rect(11, 22 + (f === 0 ? 0 : -1), 4, 6, '#394d41');
    p.rect(17, 22 + (f === 0 ? -1 : 0), 4, 6, '#394d41');
    p.addOutline('#0a070d');
    return p.canvas;
  };
  const f1 = make(0);
  const f2 = make(1);
  return {
    f1,
    f2,
    flash: makeSolidFlash(f1),
    eyes: makeEyesOnly(32, 32, [
      [13, 9, '#c0eb75'], [14, 9, '#d8f5a2'],
      [17, 9, '#c0eb75'], [18, 9, '#d8f5a2'],
    ]),
  };
}

function buildEnemyArcher(): SpritePair {
  const make = (f: number) => {
    const p = new PixelPainter(32, 32);
    const b = f === 0 ? 0 : -1;
    // Hooded skeletal archer
    p.rect(11, 4 + b, 10, 9, '#332c3d');
    p.rect(12, 6 + b, 8, 6, '#d4cab6');
    p.px(13, 9 + b, '#ffd43b');
    p.px(17, 9 + b, '#ffd43b');
    p.rect(11, 13 + b, 10, 9, '#2b2533');
    p.rect(13, 14 + b, 6, 6, '#b8ae9b');
    p.rect(12, 22 + (f === 0 ? 0 : 1), 3, 6, '#8f8573');
    p.rect(17, 22 + (f === 0 ? 1 : 0), 3, 6, '#8f8573');
    // Curved dark bow
    p.line(21, 9 + b, 25, 16 + b, '#7a512a', 2);
    p.line(25, 16 + b, 21, 23 + b, '#7a512a', 2);
    p.line(21, 9 + b, 21, 23 + b, '#d9cfc0', 1);
    p.addOutline('#0a070d');
    return p.canvas;
  };
  const f1 = make(0);
  const f2 = make(1);
  return {
    f1,
    f2,
    flash: makeSolidFlash(f1),
    eyes: makeEyesOnly(32, 32, [
      [13, 9, '#ffd43b'], [17, 9, '#ffd43b'],
    ]),
  };
}

function buildCultist(): SpritePair {
  const make = (f: number) => {
    const p = new PixelPainter(32, 32);
    const b = f === 0 ? 0 : -1;
    // Tall pointed gothic hood
    p.rect(14, 2 + b, 4, 3, '#3b1e2e');
    p.rect(11, 5 + b, 10, 7, '#4a2439');
    p.rect(12, 7 + b, 8, 5, '#120b14'); // dark void face
    p.px(13, 9 + b, '#ff8b2e');
    p.px(14, 9 + b, '#ffd55a');
    p.px(17, 9 + b, '#ff8b2e');
    p.px(18, 9 + b, '#ffd55a');
    // Flowing ceremonial robe
    p.rect(9, 12 + b, 14, 15, '#3b1d2e');
    p.rect(11, 13 + b, 10, 12, '#592944');
    p.rect(15, 13 + b, 2, 13, '#cfa059'); // gold stole
    // Ember staff
    p.line(23, 8 + b, 23, 27 + b, '#5e3c22', 2);
    p.circle(23, 6 + b, 2.6, '#ff6b2b');
    p.px(23, 5 + b, '#fff3b0');
    p.addOutline('#0a070d');
    return p.canvas;
  };
  const f1 = make(0);
  const f2 = make(1);
  return {
    f1,
    f2,
    flash: makeSolidFlash(f1),
    eyes: makeEyesOnly(32, 32, [
      [13, 9, '#ff9f43'], [14, 9, '#ffd55a'],
      [17, 9, '#ff9f43'], [18, 9, '#ffd55a'],
    ]),
  };
}

function buildWraith(): SpritePair {
  const make = (f: number) => {
    const p = new PixelPainter(32, 32);
    const b = f === 0 ? -1 : 1;
    // Ethereal tattered spectral shroud
    p.rect(10, 5 + b, 12, 14, '#215c58');
    p.rect(11, 4 + b, 10, 4, '#38877f');
    p.rect(12, 7 + b, 8, 6, '#0b1c1c');
    p.rect(13, 9 + b, 2, 2, '#63e6be');
    p.rect(17, 9 + b, 2, 2, '#63e6be');
    p.rect(10, 18 + b, 12, 6, '#2f7a73');
    // Wispy floating tails
    p.rect(10, 24 + b, 3, 4 - (f === 0 ? 1 : 0), '#63e6be');
    p.rect(15, 24 + b, 3, 5, '#3fa69b');
    p.rect(20, 23 + b, 2, 4, '#63e6be');
    p.rect(7, 13 + b, 3, 6, '#48b8ab');
    p.rect(22, 12 + b, 3, 6, '#48b8ab');
    p.addOutline('#081717');
    return p.canvas;
  };
  const f1 = make(0);
  const f2 = make(1);
  return {
    f1,
    f2,
    flash: makeSolidFlash(f1),
    eyes: makeEyesOnly(32, 32, [
      [13, 9, '#96f2d7'], [14, 9, '#63e6be'],
      [17, 9, '#96f2d7'], [18, 9, '#63e6be'],
    ]),
  };
}

function buildBrute(): SpritePair {
  const make = (f: number) => {
    const p = new PixelPainter(32, 32);
    const b = f === 0 ? 0 : -1;
    // Heavy hulking dread executioner
    p.rect(6, 9 + b, 20, 14, '#3d3438');
    p.rect(8, 10 + b, 16, 11, '#574a4f');
    p.rect(6, 9 + b, 5, 6, '#7a332b'); // spiked pauldrons
    p.rect(21, 9 + b, 5, 6, '#7a332b');
    p.px(7, 7 + b, '#d4cab6');
    p.px(24, 7 + b, '#d4cab6');
    // Iron cage head
    p.rect(11, 4 + b, 10, 7, '#2d282e');
    p.rect(12, 5 + b, 8, 5, '#473e47');
    p.px(13, 7 + b, '#ff4d4d');
    p.px(14, 7 + b, '#ff922b');
    p.px(17, 7 + b, '#ff4d4d');
    p.px(18, 7 + b, '#ff922b');
    // Heavy boots
    p.rect(9, 23 + (f === 0 ? 0 : 1), 6, 6, '#2b2429');
    p.rect(17, 23 + (f === 0 ? 1 : 0), 6, 6, '#2b2429');
    // Massive spiked club
    p.rect(25, 8 + b, 4, 16, '#5e432c');
    p.rect(24, 6 + b, 6, 6, '#6e6a70');
    p.px(29, 7 + b, '#e8e0cf');
    p.addOutline('#0a070d');
    return p.canvas;
  };
  const f1 = make(0);
  const f2 = make(1);
  return {
    f1,
    f2,
    flash: makeSolidFlash(f1),
    eyes: makeEyesOnly(32, 32, [
      [13, 7, '#ff6b35'], [14, 7, '#ffd55a'],
      [17, 7, '#ff6b35'], [18, 7, '#ffd55a'],
    ]),
  };
}

function buildBossCinder(): SpritePair {
  const make = (f: number) => {
    const p = new PixelPainter(48, 48);
    const b = f === 0 ? 0 : -1;
    // Crimson tattered mantle
    p.rect(9, 14 + b, 30, 26, '#541212');
    p.rect(12, 16 + b, 10, 22, '#8c1d1d');
    // Armored dread torso
    p.rect(13, 14 + b, 22, 19, '#3e424d');
    p.rect(16, 16 + b, 16, 13, '#5d6373');
    // Fiery molten core on chest
    p.circle(24, 22 + b, 4, '#ff6b2b');
    p.circle(24, 22 + b, 2, '#ffd55a');
    // Horned bronze pauldrons
    p.rect(8, 13 + b, 8, 8, '#7a592e');
    p.rect(32, 13 + b, 8, 8, '#7a592e');
    p.rect(9, 14 + b, 6, 4, '#cfa059');
    p.rect(33, 14 + b, 6, 4, '#cfa059');
    // Crowned skull helm + flaming crown
    p.rect(16, 7 + b, 16, 10, '#4f5563');
    p.rect(17, 9 + b, 14, 7, '#140c10');
    p.rect(19, 11 + b, 4, 2, '#ff8b2e');
    p.rect(25, 11 + b, 4, 2, '#ff8b2e');
    p.px(20, 11 + b, '#fff3b0');
    p.px(26, 11 + b, '#fff3b0');
    // Crown flames
    for (const cx of [17, 21, 24, 27, 31]) {
      p.rect(cx - 1, 3 + b + (f === 0 ? 0 : 1), 2, 4, '#ff6b2b');
      p.px(cx, 2 + b, '#ffd55a');
    }
    // Legs
    p.rect(15, 33 + (f === 0 ? 0 : 1), 7, 10, '#3e424d');
    p.rect(26, 33 + (f === 0 ? 1 : 0), 7, 10, '#3e424d');
    p.rect(14, 41 + (f === 0 ? 0 : 1), 9, 4, '#7a592e');
    p.rect(25, 41 + (f === 0 ? 1 : 0), 9, 4, '#7a592e');
    // Blazing greatsword
    p.line(39, 34 + b, 45, 7 + b, '#cfd5e2', 3);
    p.line(40, 31 + b, 44, 9 + b, '#ff8b2e', 1);
    p.rect(35, 31 + b, 9, 3, '#cfa059');
    p.addOutline('#0a070d');
    return p.canvas;
  };
  const f1 = make(0);
  const f2 = make(1);
  return {
    f1, f2, flash: makeSolidFlash(f1),
    eyes: makeEyesOnly(48, 48, [
      [19, 11, '#ffd55a'], [20, 11, '#fff3b0'], [21, 11, '#ff8b2e'],
      [25, 11, '#ffd55a'], [26, 11, '#fff3b0'], [27, 11, '#ff8b2e'],
    ]),
  };
}

function buildBossSwamp(): SpritePair {
  const make = (f: number) => {
    const p = new PixelPainter(48, 48);
    const b = f === 0 ? -1 : 1;
    // Massive gnarled swamp matriarch
    p.circle(24, 24 + b, 13, '#213b2d');
    p.circle(24, 22 + b, 10, '#315941');
    // Antlered root crown
    p.line(16, 11 + b, 10, 3 + b, '#5e4228', 2);
    p.line(12, 7 + b, 15, 2 + b, '#7a5534', 2);
    p.line(32, 11 + b, 38, 3 + b, '#5e4228', 2);
    p.line(36, 7 + b, 33, 2 + b, '#7a5534', 2);
    // Glowing toxic spore sacs
    p.circle(13, 19 + b, 4, '#43c962');
    p.circle(35, 19 + b, 4, '#43c962');
    p.px(13, 18 + b, '#d3f9d8');
    p.px(35, 18 + b, '#d3f9d8');
    // Haunting pale face
    p.rect(18, 12 + b, 12, 10, '#0f1f17');
    p.rect(19, 15 + b, 3, 2, '#69db7c');
    p.rect(26, 15 + b, 3, 2, '#69db7c');
    p.px(20, 15 + b, '#fff');
    p.px(27, 15 + b, '#fff');
    // Rooted tendrils bottom
    for (const rx of [14, 20, 26, 32]) {
      p.rect(rx - 2, 34 + b, 4, 8 + ((rx + f) % 3), '#3d2d22');
      p.px(rx - 1, 39 + b, '#51cf66');
    }
    p.addOutline('#07120c');
    return p.canvas;
  };
  const f1 = make(0);
  const f2 = make(1);
  return {
    f1, f2, flash: makeSolidFlash(f1),
    eyes: makeEyesOnly(48, 48, [
      [19, 15, '#69db7c'], [20, 15, '#d3f9d8'], [21, 15, '#51cf66'],
      [26, 15, '#69db7c'], [27, 15, '#d3f9d8'], [28, 15, '#51cf66'],
    ]),
  };
}

function buildBossHell(): SpritePair {
  const make = (f: number) => {
    const p = new PixelPainter(48, 48);
    const b = f === 0 ? 0 : -1;
    // Giant obsidian wings
    p.line(15, 18 + b, 3, 6 + b, '#401218', 5);
    p.line(3, 6 + b, 5, 22 + b, '#7d1924', 3);
    p.line(33, 18 + b, 45, 6 + b, '#401218', 5);
    p.line(45, 6 + b, 43, 22 + b, '#7d1924', 3);
    // Volcanic obsidian body
    p.rect(14, 14 + b, 20, 20, '#221821');
    p.rect(17, 16 + b, 14, 14, '#382530');
    // Glowing lava cracks
    p.line(19, 17 + b, 24, 24 + b, '#ff5d1f', 2);
    p.line(29, 17 + b, 24, 24 + b, '#ff5d1f', 2);
    p.circle(24, 24 + b, 3, '#ffd43b');
    // Great curved demon horns
    p.line(16, 10 + b, 10, 2 + b, '#cfa059', 3);
    p.line(32, 10 + b, 38, 2 + b, '#cfa059', 3);
    // Face
    p.rect(17, 8 + b, 14, 9, '#190f14');
    p.rect(19, 11 + b, 3, 2, '#ff3b3b');
    p.rect(26, 11 + b, 3, 2, '#ff3b3b');
    p.px(20, 11 + b, '#ffd43b');
    p.px(27, 11 + b, '#ffd43b');
    // Legs
    p.rect(15, 34 + (f === 0 ? 0 : 1), 6, 10, '#221821');
    p.rect(27, 34 + (f === 0 ? 1 : 0), 6, 10, '#221821');
    p.px(17, 39, '#ff5d1f');
    p.px(29, 39, '#ff5d1f');
    p.addOutline('#080406');
    return p.canvas;
  };
  const f1 = make(0);
  const f2 = make(1);
  return {
    f1, f2, flash: makeSolidFlash(f1),
    eyes: makeEyesOnly(48, 48, [
      [19, 11, '#ff4d4d'], [20, 11, '#ffd43b'], [21, 11, '#ff4d4d'],
      [26, 11, '#ff4d4d'], [27, 11, '#ffd43b'], [28, 11, '#ff4d4d'],
    ]),
  };
}

// ==========================================
// 32x32 BIOME TILE SUITES
// ==========================================
function buildBiomeTiles(worldId: WorldId): BiomeTiles {
  const pal =
    worldId === 'swamp'
      ? {
          grout: '#111a14', stoneA: '#1d2b22', stoneB: '#26382c', stoneHi: '#344c3c',
          wallTop: '#162119', wallFace: '#27382d', wallHi: '#415c4a', moss: '#3f7349',
          hazA: '#1e6e36', hazB: '#48d16a', hazC: '#a9f5ba',
          fireA: '#1c8c62', fireB: '#51e6a2', fireC: '#d3f9e8',
        }
      : worldId === 'sanctum'
        ? {
            grout: '#160a0d', stoneA: '#241418', stoneB: '#301b21', stoneHi: '#42252d',
            wallTop: '#1a0c10', wallFace: '#331a21', wallHi: '#572d38', moss: '#7a251d',
            hazA: '#a32312', hazB: '#ff5d1f', hazC: '#ffd43b',
            fireA: '#c92a2a', fireB: '#ff7b29', fireC: '#ffe066',
          }
        : {
            grout: '#121017', stoneA: '#211d28', stoneB: '#2b2634', stoneHi: '#3a3346',
            wallTop: '#17141c', wallFace: '#302b3a', wallHi: '#4f465e', moss: '#4a4354',
            hazA: '#6e2310', hazB: '#d95d1e', hazC: '#ffbe55',
            fireA: '#c94f1c', fireB: '#ff8b2e', fireC: '#ffd55a',
          };

  const makeFloor = (v: number) => {
    const p = new PixelPainter(32, 32);
    p.rect(0, 0, 32, 32, pal.grout);
    // 2x2 beveled flagstones per 32x32 tile for rich fine stone texture
    const blocks = [
      [1, 1, 14, 14], [17, 1, 14, 14],
      [1, 17, 14, 14], [17, 17, 14, 14],
    ];
    for (let i = 0; i < blocks.length; i++) {
      const [bx, by, bw, bh] = blocks[i];
      const base = (i + v) % 2 === 0 ? pal.stoneA : pal.stoneB;
      p.rect(bx, by, bw, bh, base);
      p.rect(bx, by, bw, 1, pal.stoneHi);
      p.rect(bx, by, 1, bh, pal.stoneHi);
      // subtle speckle / cracks
      if ((i + v) % 3 === 0) {
        p.px(bx + 4, by + 5, pal.grout);
        p.px(bx + 5, by + 6, pal.grout);
        p.px(bx + 6, by + 7, pal.stoneHi);
      }
      if (worldId === 'swamp' && v === 1 && i === 2) {
        p.rect(bx + 2, by + bh - 3, 5, 2, pal.moss);
        p.px(bx + 3, by + bh - 4, pal.moss);
      } else if (worldId === 'swamp' && v === 3 && i === 0) {
        p.rect(bx + 9, by + 2, 4, 2, pal.moss);
      } else if (worldId === 'sanctum' && v === 2 && i === 1) {
        p.line(bx + 4, by + 3, bx + 11, by + 10, pal.hazB, 1);
      } else if (worldId === 'sanctum' && v === 3 && i === 3) {
        p.line(bx + 2, by + 11, bx + 9, by + 6, pal.hazA, 1);
      }
    }
    return p.canvas;
  };

  const wallTop = new PixelPainter(32, 32);
  wallTop.rect(0, 0, 32, 32, pal.grout);
  wallTop.rect(1, 1, 30, 30, pal.wallTop);
  wallTop.rect(3, 3, 26, 26, pal.stoneA);
  wallTop.rect(4, 22, 24, 6, pal.wallFace);
  wallTop.rect(1, 29, 30, 2, pal.wallHi);

  const wallFront = new PixelPainter(32, 32);
  wallFront.rect(0, 0, 32, 32, pal.grout);
  wallFront.rect(0, 0, 32, 3, pal.wallHi);
  // Staggered stone brick courses
  for (let row = 0; row < 4; row++) {
    const ry = 4 + row * 7;
    const offset = row % 2 === 0 ? 0 : 8;
    for (let x = -8; x < 32; x += 16) {
      wallFront.rect(x + offset + 1, ry, 14, 6, pal.wallFace);
      wallFront.rect(x + offset + 1, ry, 14, 1, pal.wallHi);
    }
  }
  wallFront.rect(0, 29, 32, 3, pal.grout);

  const pillar = new PixelPainter(32, 32);
  pillar.rect(2, 1, 28, 30, pal.grout);
  pillar.rect(3, 2, 26, 5, pal.wallHi);
  pillar.rect(5, 7, 22, 19, pal.wallFace);
  pillar.rect(8, 8, 4, 17, pal.wallHi);
  pillar.rect(16, 8, 2, 17, pal.grout);
  pillar.rect(22, 8, 3, 17, pal.stoneA);
  pillar.rect(3, 25, 26, 5, pal.wallHi);
  pillar.rect(4, 29, 24, 2, pal.grout);
  if (worldId === 'swamp') {
    pillar.rect(5, 16, 6, 8, pal.moss);
  }

  const makeHazard = (f: number) => {
    const p = new PixelPainter(32, 32);
    p.rect(0, 0, 32, 32, pal.grout);
    p.rect(2, 2, 28, 28, pal.hazA);
    p.circle(16 + (f === 0 ? -2 : 2), 15, 9, pal.hazB);
    p.circle(10, 22, 4, pal.hazB);
    p.circle(23, 10, 3, pal.hazC);
    p.px(16 + (f === 0 ? 1 : -2), 14, pal.hazC);
    return p.canvas;
  };

  const makeTorch = (f: number) => {
    const p = new PixelPainter(16, 24);
    p.rect(6, 12, 4, 10, '#5c3c22');
    p.rect(5, 11, 6, 2, '#9e7a44');
    p.circle(8, 8 + (f === 0 ? 0 : -1), 4, pal.fireA);
    p.circle(8, 7 + (f === 0 ? 0 : 1), 2.8, pal.fireB);
    p.px(8 + (f === 0 ? -1 : 1), 6, pal.fireC);
    p.px(8, 3 + f, pal.fireC);
    p.addOutline('#0a070d');
    return p.canvas;
  };

  return {
    floors: [makeFloor(0), makeFloor(1), makeFloor(2), makeFloor(3)],
    wallTop: wallTop.canvas,
    wallFront: wallFront.canvas,
    pillar: pillar.canvas,
    hazard: [makeHazard(0), makeHazard(1)],
    torch: [makeTorch(0), makeTorch(1)],
  };
}

function buildDecor(kind: DecorKind): HTMLCanvasElement {
  const p = new PixelPainter(24, 24);
  if (kind === 'coffin') {
    p.rect(5, 4, 14, 17, '#3b2921');
    p.rect(6, 5, 12, 15, '#593d30');
    p.rect(11, 7, 2, 10, '#8c6a3d');
    p.rect(8, 10, 8, 2, '#8c6a3d');
  } else if (kind === 'roots') {
    p.line(2, 18, 12, 12, '#3d2f22', 3);
    p.line(12, 12, 21, 16, '#4d3a2a', 2);
    p.line(9, 13, 14, 6, '#3f7349', 2);
  } else if (kind === 'chains') {
    p.line(6, 2, 14, 12, '#5a6070', 2);
    p.circle(15, 14, 3, '#464b59');
    p.px(15, 13, '#8c92a4');
  } else if (kind === 'skull') {
    p.circle(12, 12, 4, '#d4cab6');
    p.px(10, 12, '#141016');
    p.px(14, 12, '#141016');
    p.rect(10, 15, 4, 2, '#b8ae9b');
  } else {
    p.line(4, 15, 14, 12, '#c9bfb0', 2);
    p.line(11, 18, 20, 11, '#d8d0c2', 2);
    p.circle(15, 8, 3, '#c9bfb0');
  }
  p.addOutline('#0a070d');
  return p.canvas;
}

function buildAltar(frame: number): HTMLCanvasElement {
  const p = new PixelPainter(32, 32);
  // Obsidian stone pedestal (Minecraft Enchanting Table inspired!)
  p.rect(4, 18, 24, 11, '#1d1624');
  p.rect(5, 19, 22, 8, '#2d2238');
  p.rect(6, 15, 20, 5, '#7c1d2e'); // crimson altar cloth
  p.rect(8, 16, 16, 2, '#b5283d');
  p.px(6, 19, '#ffd55a');
  p.px(25, 19, '#ffd55a');
  p.px(16, 19, '#66d9e8');
  // Floating glowing rune grimoire
  const fy = frame === 0 ? 0 : -2;
  p.rect(9, 7 + fy, 6, 7, '#5c3c22');
  p.rect(17, 7 + fy, 6, 7, '#5c3c22');
  p.rect(10, 8 + fy, 5, 5, '#f0e6d2');
  p.rect(17, 8 + fy, 5, 5, '#e8dcc2');
  p.px(12, 10 + fy, '#b197fc');
  p.px(19, 10 + fy, '#66d9e8');
  p.px(15, 5 + fy, '#d0bfff');
  p.addOutline('#09060c');
  return p.canvas;
}

function buildChest(opened: boolean): HTMLCanvasElement {
  const p = new PixelPainter(26, 22);
  p.rect(3, 5, 20, 14, '#593722');
  p.rect(4, 6, 18, 12, '#784c30');
  p.rect(3, 5, 20, 2, '#cfa059');
  p.rect(3, 17, 20, 2, '#8c6a3d');
  p.rect(3, 5, 2, 14, '#cfa059');
  p.rect(21, 5, 2, 14, '#cfa059');
  if (opened) {
    p.rect(5, 6, 16, 5, '#1c120d');
    p.rect(6, 8, 14, 3, '#f2ca4b');
    p.px(9, 8, '#fff3b0');
    p.px(15, 9, '#66d9e8');
  } else {
    p.rect(3, 10, 20, 2, '#cfa059');
    p.rect(11, 9, 4, 5, '#f2ca4b');
    p.px(13, 11, '#26180f');
  }
  p.addOutline('#0a070d');
  return p.canvas;
}

function buildGold(): HTMLCanvasElement {
  const p = new PixelPainter(14, 14);
  p.circle(7, 7, 4.5, '#d19d2e');
  p.circle(6.5, 6.5, 3.2, '#f2ca4b');
  p.px(5, 5, '#fff3b0');
  p.addOutline('#0a070d');
  return p.canvas;
}

function buildEssence(): HTMLCanvasElement {
  const p = new PixelPainter(16, 18);
  p.line(8, 2, 13, 9, '#22b8cf', 2);
  p.line(8, 2, 3, 9, '#3bc9db', 2);
  p.circle(8, 10, 4.2, '#22b8cf');
  p.rect(6, 6, 4, 8, '#66d9e8');
  p.px(7, 6, '#e3fafc');
  p.px(8, 5, '#b197fc');
  p.addOutline('#07131a');
  return p.canvas;
}

function buildPotion(): HTMLCanvasElement {
  const p = new PixelPainter(14, 18);
  p.rect(5, 2, 4, 3, '#7a5436');
  p.rect(4, 5, 6, 2, '#d8e0ed');
  p.circle(7, 11, 4.6, '#b52828');
  p.circle(6.5, 10.5, 3, '#e0463c');
  p.px(5, 9, '#ffadad');
  p.addOutline('#0a070d');
  return p.canvas;
}

let cachedSprites: SpriteSheet | null = null;

export function getSpriteSheet(): SpriteSheet {
  if (cachedSprites) return cachedSprites;

  const kIdle = buildKnightFrame(0, false);
  const aIdle = buildArcherFrame(0, false);

  const weaponSprites: Record<WeaponType, HTMLCanvasElement> = {
    sword: buildWeaponSprite('sword'),
    axe: buildWeaponSprite('axe'),
    daggers: buildWeaponSprite('daggers'),
    mace: buildWeaponSprite('mace'),
    bow: buildWeaponSprite('bow'),
    crossbow: buildWeaponSprite('crossbow'),
  };
  const offhandSprites: Record<OffhandType, HTMLCanvasElement> = {
    shield: buildOffhandSprite('shield'),
    quiver: buildOffhandSprite('quiver'),
  };

  cachedSprites = {
    hero: {
      knight: {
        idle: kIdle,
        walk1: buildKnightFrame(1, false),
        walk2: buildKnightFrame(2, false),
        attack: buildKnightFrame(0, true),
        flash: makeSolidFlash(kIdle),
      },
      archer: {
        idle: aIdle,
        walk1: buildArcherFrame(1, false),
        walk2: buildArcherFrame(2, false),
        attack: buildArcherFrame(0, true),
        flash: makeSolidFlash(aIdle),
      },
    },
    weapons: weaponSprites,
    offhands: offhandSprites,
    enemies: {
      skeleton: buildSkeleton(),
      ghoul: buildGhoul(),
      archer: buildEnemyArcher(),
      cultist: buildCultist(),
      wraith: buildWraith(),
      brute: buildBrute(),
      boss_cinder: buildBossCinder(),
      boss_swamp: buildBossSwamp(),
      boss_hell: buildBossHell(),
    },
    biomes: {
      catacombs: buildBiomeTiles('catacombs'),
      swamp: buildBiomeTiles('swamp'),
      sanctum: buildBiomeTiles('sanctum'),
    },
    decor: {
      bones: buildDecor('bones'),
      coffin: buildDecor('coffin'),
      roots: buildDecor('roots'),
      skull: buildDecor('skull'),
      chains: buildDecor('chains'),
    },
    altar: [buildAltar(0), buildAltar(1)],
    chestClosed: buildChest(false),
    chestOpen: buildChest(true),
    gold: buildGold(),
    essence: buildEssence(),
    potion: buildPotion(),
    icons: {
      weapon: weaponSprites,
      offhand: offhandSprites,
      armor: buildArmorIcon(),
      ring: buildRingIcon(),
    },
  };

  return cachedSprites;
}
