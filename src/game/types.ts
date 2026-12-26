export type Rarity = 'common' | 'magic' | 'rare' | 'legendary';

export type EquipSlot = 'weapon' | 'armor' | 'ring';

export type EnemyKind = 'skeleton' | 'cultist' | 'boss';

export type GameMode = 'title' | 'playing' | 'paused' | 'inventory' | 'victory' | 'defeat';

export type TouchControlsMode = 'auto' | 'always' | 'hidden';

export interface ItemBonuses {
  attack: number;
  defense: number;
  maxHp: number;
  critChance: number; // e.g. 0.05 = +5%
}

export interface Item {
  id: string;
  name: string;
  slot: EquipSlot;
  rarity: Rarity;
  level: number;
  bonuses: ItemBonuses;
  sellValue: number;
}

export interface Equipment {
  weapon: Item | null;
  armor: Item | null;
  ring: Item | null;
}

export interface HeroStats {
  maxHp: number;
  attack: number;
  defense: number;
  critChance: number;
  critMultiplier: number;
  moveSpeed: number;
}

export interface Hero {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  facingX: number; // 1 right, -1 left
  aimAngle: number;
  hp: number;
  resource: number; // "Cendre" (0..100)
  maxResource: number;
  potions: number;
  maxPotions: number;
  attackCooldown: number;
  attackAnimTimer: number;
  skillCooldown: number;
  skillMaxCooldown: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  dashTimer: number;
  dashDirX: number;
  dashDirY: number;
  invulnTimer: number;
  hurtFlashTimer: number;
  walkTime: number;
  stats: HeroStats;
}

export interface Enemy {
  id: string;
  kind: EnemyKind;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  facingX: number;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  moveSpeed: number;
  xpReward: number;
  state: 'chase' | 'windup' | 'recover';
  stateTimer: number;
  attackCooldown: number;
  specialCooldown: number;
  hurtFlashTimer: number;
  knockVx: number;
  knockVy: number;
  walkTime: number;
  targetX: number;
  targetY: number;
  phase: 1 | 2;
}

export interface Projectile {
  id: string;
  from: 'enemy' | 'hero';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  color: string;
}

export interface Telegraph {
  id: string;
  x: number;
  y: number;
  radius: number;
  elapsed: number;
  duration: number;
  damage: number;
  kind: 'boss_slam' | 'boss_ring';
}

export type GroundDrop =
  | {
      id: string;
      kind: 'gold';
      x: number;
      y: number;
      amount: number;
      bobOffset: number;
    }
  | {
      id: string;
      kind: 'potion';
      x: number;
      y: number;
      bobOffset: number;
    }
  | {
      id: string;
      kind: 'item';
      x: number;
      y: number;
      item: Item;
      bobOffset: number;
    };

export interface Chest {
  id: string;
  x: number;
  y: number;
  opened: boolean;
}

export interface Torch {
  x: number;
  y: number;
  phase: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  isCrit: boolean;
}

export interface SlashEffect {
  x: number;
  y: number;
  angle: number;
  radius: number;
  arc: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'cleave' | 'nova';
}

export interface DashGhost {
  x: number;
  y: number;
  facingX: number;
  life: number;
  maxLife: number;
}

export type TileKind = 'floor' | 'wall' | 'pillar';

export interface CryptMap {
  cols: number;
  rows: number;
  tileSize: number;
  width: number;
  height: number;
  tiles: TileKind[]; // length = cols * rows
  variants: number[]; // deterministic visual variation 0..3
  bones: Array<{ x: number; y: number; variant: number }>;
  torches: Torch[];
  heroSpawn: { x: number; y: number };
  portalPos: { x: number; y: number };
  chestSpawns: Array<{ x: number; y: number }>;
  enemySpawns: Array<{ x: number; y: number }>;
}

export interface InputState {
  moveX: number;
  moveY: number;
  aimWorldX: number;
  aimWorldY: number;
  aimActive: boolean;
  attackHeld: boolean;
  skillPressed: boolean;
  dashPressed: boolean;
  potionPressed: boolean;
  interactPressed: boolean;
  interactTargetWorld?: { x: number; y: number } | null;
}

export type GameEventType =
  | 'swing'
  | 'hit'
  | 'crit'
  | 'skill'
  | 'dash'
  | 'potion'
  | 'loot_drop'
  | 'legendary_drop'
  | 'pickup'
  | 'gold'
  | 'chest_open'
  | 'level_up'
  | 'enemy_death'
  | 'player_hurt'
  | 'boss_slam'
  | 'wave_start'
  | 'victory'
  | 'defeat'
  | 'save_needed';

export interface GameEvent {
  type: GameEventType;
  label?: string;
}

export interface SettingsData {
  muted: boolean;
  touchControlsMode: TouchControlsMode;
}

export interface SaveData {
  version: 1;
  level: number;
  xp: number;
  gold: number;
  runsCompleted: number;
  bossesDefeated: number;
  totalKills: number;
  equipment: Equipment;
  inventory: Item[];
  settings: SettingsData;
}

export interface RunSummary {
  kills: number;
  goldEarned: number;
  itemsFound: number;
  durationSec: number;
  waveReached: number;
}

export interface GameState {
  mode: GameMode;
  time: number;
  hitstopTimer: number;
  shakeTimer: number;
  shakeMagnitude: number;
  map: CryptMap;
  hero: Hero;
  enemies: Enemy[];
  projectiles: Projectile[];
  telegraphs: Telegraph[];
  drops: GroundDrop[];
  chests: Chest[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  slashes: SlashEffect[];
  dashGhosts: DashGhost[];
  level: number;
  xp: number;
  xpToNext: number;
  gold: number;
  equipment: Equipment;
  inventory: Item[];
  maxInventorySize: number;
  settings: SettingsData;
  runsCompleted: number;
  bossesDefeated: number;
  totalKills: number;
  wave: number;
  totalWaves: number;
  waveBannerTimer: number;
  waveBannerText: string;
  waveClearDelay: number;
  portalActive: boolean;
  runSummary: RunSummary;
  events: GameEvent[];
  toastText: string;
  toastTimer: number;
}

export interface NearbyInteractable {
  kind: 'item' | 'chest' | 'portal';
  id: string;
  x: number;
  y: number;
  label: string;
  rarity?: Rarity;
}

export const RARITY_COLORS: Record<Rarity, string> = {
  common: '#d8d2c5',
  magic: '#5ca4ff',
  rare: '#f2ca4b',
  legendary: '#ff8a2a',
};

export const RARITY_LABELS: Record<Rarity, string> = {
  common: 'Commun',
  magic: 'Magique',
  rare: 'Rare',
  legendary: 'Légendaire',
};

export const SLOT_LABELS: Record<EquipSlot, string> = {
  weapon: 'Arme',
  armor: 'Armure',
  ring: 'Anneau',
};
