export type Rarity = 'common' | 'magic' | 'rare' | 'legendary';

export type HeroClass = 'knight' | 'archer';

export type WorldId = 'catacombs' | 'swamp' | 'sanctum';

export type WeaponType = 'sword' | 'axe' | 'daggers' | 'mace' | 'bow' | 'crossbow';

export type OffhandType = 'shield' | 'quiver';

export type EquipSlot = 'weapon' | 'offhand' | 'armor' | 'ring';

export type EnchantmentId =
  | 'sharpness'
  | 'fire_aspect'
  | 'knockback'
  | 'power'
  | 'flame'
  | 'multishot'
  | 'piercing'
  | 'looting'
  | 'vampirism'
  | 'protection'
  | 'thorns'
  | 'aegis'
  | 'swiftness'
  | 'fortune';

export interface EnchantmentInstance {
  id: EnchantmentId;
  level: 1 | 2 | 3;
}

export interface EnchantOffer {
  tier: 1 | 2 | 3;
  label: string;
  enchantId: EnchantmentId;
  level: 1 | 2 | 3;
  essenceCost: number;
  goldCost: number;
}

export type EnemyKind =
  | 'skeleton'
  | 'ghoul'
  | 'archer'
  | 'cultist'
  | 'wraith'
  | 'brute'
  | 'boss_cinder'
  | 'boss_swamp'
  | 'boss_hell';

export type EliteAffix = 'swift' | 'vampiric' | 'fiery' | 'armored';

export type GameMode =
  | 'title'
  | 'playing'
  | 'paused'
  | 'inventory'
  | 'floor_clear'
  | 'victory'
  | 'defeat';

export type InventoryTab = 'gear' | 'enchant';

export type TouchControlsMode = 'auto' | 'always' | 'hidden';

export interface ItemBonuses {
  attack: number;
  defense: number;
  maxHp: number;
  critChance: number; // e.g. 0.05 = +5%
  blockChance?: number; // e.g. 0.14 = +14%
  attackSpeed?: number; // e.g. 0.10 = +10%
}

export interface Item {
  id: string;
  name: string;
  slot: EquipSlot;
  rarity: Rarity;
  level: number;
  weaponType?: WeaponType;
  offhandType?: OffhandType;
  bonuses: ItemBonuses;
  enchantments: EnchantmentInstance[];
  sellValue: number;
}

export interface Equipment {
  weapon: Item | null;
  offhand: Item | null;
  armor: Item | null;
  ring: Item | null;
}

export interface HeroStats {
  maxHp: number;
  attack: number;
  defense: number;
  critChance: number;
  critMultiplier: number;
  blockChance: number;
  damageReduction: number; // 0..0.45 from Protection
  attackSpeedMult: number; // higher = faster attacks
  lifesteal: number; // 0..0.18 from Vampirism
  lootingBonus: number; // bonus multiplier for gold/drops
  thornsReflect: number; // flat damage + % reflected
  moveSpeed: number;
  dashCooldownMult: number;
}

export interface Hero {
  heroClass: HeroClass;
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
  skillName: string;
  dashCooldown: number;
  dashMaxCooldown: number;
  dashTimer: number;
  dashDirX: number;
  dashDirY: number;
  invulnTimer: number;
  hurtFlashTimer: number;
  blockFlashTimer: number;
  burnTimer: number;
  poisonTimer: number;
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
  isElite: boolean;
  eliteAffix: EliteAffix | null;
  state: 'chase' | 'windup' | 'recover' | 'charge';
  stateTimer: number;
  attackCooldown: number;
  specialCooldown: number;
  hurtFlashTimer: number;
  knockVx: number;
  knockVy: number;
  walkTime: number;
  targetX: number;
  targetY: number;
  phase: 1 | 2 | 3;
  burnTimer: number;
  burnDps: number;
  poisonTimer: number;
  poisonDps: number;
  stunTimer: number;
  chargeTimer: number;
  chargeVx: number;
  chargeVy: number;
}

export type ProjectileKind =
  | 'arrow'
  | 'bolt'
  | 'spectral_arrow'
  | 'fireball'
  | 'venom'
  | 'wraith_orb';

export interface Projectile {
  id: string;
  kind: ProjectileKind;
  from: 'enemy' | 'hero';
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  damage: number;
  life: number;
  color: string;
  pierceLeft: number;
  hitIds: string[];
  appliesBurn?: number;
  appliesPoison?: number;
  isCrit?: boolean;
}

export interface Telegraph {
  id: string;
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  width?: number;
  radius: number;
  elapsed: number;
  duration: number;
  damage: number;
  kind: 'boss_slam' | 'boss_ring' | 'boss_charge' | 'poison_pool' | 'meteor';
}

export interface HazardZone {
  id: string;
  x: number;
  y: number;
  radius: number;
  kind: 'poison' | 'lava';
  life: number;
  maxLife: number;
  dps: number;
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
      kind: 'essence';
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

export type TileKind = 'floor' | 'wall' | 'pillar' | 'hazard';

export type DecorKind = 'bones' | 'coffin' | 'roots' | 'skull' | 'chains';

export interface MapDecor {
  x: number;
  y: number;
  kind: DecorKind;
  variant: number;
}

export interface CryptMap {
  worldId: WorldId;
  floor: 1 | 2 | 3;
  layoutName: string;
  cols: number;
  rows: number;
  tileSize: number;
  width: number;
  height: number;
  tiles: TileKind[]; // length = cols * rows
  variants: number[]; // deterministic visual variation 0..3
  explored: Uint8Array; // 0 = fog, 1 = explored (minimap)
  decor: MapDecor[];
  torches: Torch[];
  heroSpawn: { x: number; y: number };
  portalPos: { x: number; y: number };
  altarPos: { x: number; y: number } | null;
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
  | 'bow_shoot'
  | 'hit'
  | 'crit'
  | 'block'
  | 'skill'
  | 'dash'
  | 'potion'
  | 'loot_drop'
  | 'legendary_drop'
  | 'pickup'
  | 'gold'
  | 'essence'
  | 'chest_open'
  | 'enchant'
  | 'level_up'
  | 'enemy_death'
  | 'elite_death'
  | 'player_hurt'
  | 'boss_slam'
  | 'boss_roar'
  | 'floor_descend'
  | 'wave_start'
  | 'open_enchant'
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
  version: 2;
  heroClass: HeroClass;
  selectedWorld: WorldId;
  level: number;
  xp: number;
  gold: number;
  essences: number;
  runsCompleted: number;
  bossesDefeated: number;
  totalKills: number;
  worldsCleared: WorldId[];
  enchantSeed: number;
  equipment: Equipment;
  inventory: Item[];
  settings: SettingsData;
}

export interface RunSummary {
  kills: number;
  elitesKilled: number;
  goldEarned: number;
  essencesEarned: number;
  itemsFound: number;
  durationSec: number;
  floorReached: 1 | 2 | 3;
  worldId: WorldId;
}

export interface GameState {
  mode: GameMode;
  inventoryTab: InventoryTab;
  heroClass: HeroClass;
  worldId: WorldId;
  floor: 1 | 2 | 3;
  time: number;
  hitstopTimer: number;
  shakeTimer: number;
  shakeMagnitude: number;
  map: CryptMap;
  hero: Hero;
  enemies: Enemy[];
  projectiles: Projectile[];
  telegraphs: Telegraph[];
  hazardZones: HazardZone[];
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
  essences: number;
  enchantSeed: number;
  worldsCleared: WorldId[];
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
  kind: 'item' | 'chest' | 'portal' | 'altar';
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
  offhand: 'Main G.',
  armor: 'Armure',
  ring: 'Anneau',
};

export const WEAPON_TYPE_LABELS: Record<WeaponType, string> = {
  sword: 'Épée',
  axe: 'Hache',
  daggers: 'Dagues',
  mace: 'Masse',
  bow: 'Arc',
  crossbow: 'Arbalète',
};

export const OFFHAND_TYPE_LABELS: Record<OffhandType, string> = {
  shield: 'Bouclier',
  quiver: 'Carquois',
};

export const CLASS_LABELS: Record<HeroClass, string> = {
  knight: 'Chevalier des Cendres',
  archer: "Chasseur de l'Ombre",
};

export const ELITE_AFFIX_LABELS: Record<EliteAffix, string> = {
  swift: 'Rapide',
  vampiric: 'Vampirique',
  fiery: 'Enflammé',
  armored: 'Cuirassé',
};
