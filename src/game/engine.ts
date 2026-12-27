import { findNearestEnemy, isTargetInArc } from './combat';
import {
  applyEnchantmentToItem,
  canAffordOffer,
  canApplyEnchantment,
  formatEnchantment,
  generateEnchantOffers,
  getEnchantLevel,
} from './enchantments';
import {
  createStarterOffhand,
  createStarterWeapon,
  rollChestDrop,
  rollEnemyDrop,
} from './loot';
import { createCryptMap, isHazardAt, isPointSolid, resolveCircleTileCollision, revealFog } from './map';
import { calculateDamage, computeHeroStats, WEAPON_PROFILES, xpForNextLevel } from './stats';
import {
  ELITE_AFFIX_LABELS,
  RARITY_COLORS,
  type EliteAffix,
  type Enemy,
  type EnemyKind,
  type GameEvent,
  type GameState,
  type GroundDrop,
  type HeroClass,
  type InputState,
  type Item,
  type NearbyInteractable,
  type SaveData,
  type WorldId,
} from './types';
import { getNextWorldId, WORLD_CONFIGS } from './worlds';

export const MAX_INVENTORY_SIZE = 16;
export const REROLL_ENCHANT_COST = 20;

let entitySeq = 1;
function nextEntityId(prefix: string): string {
  entitySeq += 1;
  return `${prefix}_${entitySeq}`;
}

export function isBossKind(kind: EnemyKind): boolean {
  return kind === 'boss_cinder' || kind === 'boss_swamp' || kind === 'boss_hell';
}

export function createDefaultSaveData(heroClass: HeroClass = 'knight'): SaveData {
  return {
    version: 2,
    heroClass,
    selectedWorld: 'catacombs',
    level: 1,
    xp: 0,
    gold: 35,
    essences: 3, // Enough for an immediate first Tier-I enchant taste!
    runsCompleted: 0,
    bossesDefeated: 0,
    totalKills: 0,
    worldsCleared: [],
    enchantSeed: 1,
    equipment: {
      weapon: createStarterWeapon(heroClass),
      offhand: createStarterOffhand(heroClass),
      armor: null,
      ring: null,
    },
    inventory: [],
    settings: {
      muted: false,
      touchControlsMode: 'auto',
    },
  };
}

function createHeroFromSave(save: SaveData, mapSpawn: { x: number; y: number }) {
  const stats = computeHeroStats(save.level, save.equipment, save.heroClass);
  return {
    heroClass: save.heroClass,
    x: mapSpawn.x,
    y: mapSpawn.y,
    vx: 0,
    vy: 0,
    radius: 11,
    facingX: 1,
    aimAngle: 0,
    hp: stats.maxHp,
    resource: 65,
    maxResource: 100,
    potions: 3,
    maxPotions: 5,
    attackCooldown: 0,
    attackAnimTimer: 0,
    skillCooldown: 0,
    skillMaxCooldown: save.heroClass === 'archer' ? 3.5 : 4.0,
    skillName: save.heroClass === 'archer' ? 'Salve' : 'Onde',
    dashCooldown: 0,
    dashMaxCooldown: save.heroClass === 'archer' ? 1.5 : 1.85,
    dashTimer: 0,
    dashDirX: 1,
    dashDirY: 0,
    invulnTimer: 0,
    hurtFlashTimer: 0,
    blockFlashTimer: 0,
    burnTimer: 0,
    poisonTimer: 0,
    walkTime: 0,
    stats,
  };
}

function cloneItem(item: Item | null): Item | null {
  if (!item) return null;
  return {
    ...item,
    bonuses: { ...item.bonuses },
    enchantments: item.enchantments.map((e) => ({ ...e })),
  };
}

export function createGameState(save: SaveData): GameState {
  const map = createCryptMap(save.selectedWorld, 1);
  revealFog(map, map.heroSpawn.x, map.heroSpawn.y, 7);

  return {
    mode: 'title',
    inventoryTab: 'gear',
    heroClass: save.heroClass,
    worldId: save.selectedWorld,
    floor: 1,
    time: 0,
    hitstopTimer: 0,
    shakeTimer: 0,
    shakeMagnitude: 0,
    map,
    hero: createHeroFromSave(save, map.heroSpawn),
    enemies: [],
    projectiles: [],
    telegraphs: [],
    hazardZones: [],
    drops: [],
    chests: map.chestSpawns.map((pos, idx) => ({
      id: `chest_${idx}`,
      x: pos.x,
      y: pos.y,
      opened: false,
    })),
    particles: [],
    floatingTexts: [],
    slashes: [],
    dashGhosts: [],
    level: save.level,
    xp: save.xp,
    xpToNext: xpForNextLevel(save.level),
    gold: save.gold,
    essences: save.essences,
    enchantSeed: save.enchantSeed,
    worldsCleared: [...save.worldsCleared],
    equipment: {
      weapon: cloneItem(save.equipment.weapon),
      offhand: cloneItem(save.equipment.offhand),
      armor: cloneItem(save.equipment.armor),
      ring: cloneItem(save.equipment.ring),
    },
    inventory: save.inventory.map((i) => cloneItem(i)!),
    maxInventorySize: MAX_INVENTORY_SIZE,
    settings: { ...save.settings },
    runsCompleted: save.runsCompleted,
    bossesDefeated: save.bossesDefeated,
    totalKills: save.totalKills,
    wave: 0,
    totalWaves: 2,
    waveBannerTimer: 0,
    waveBannerText: '',
    waveClearDelay: 0,
    portalActive: false,
    runSummary: {
      kills: 0,
      elitesKilled: 0,
      goldEarned: 0,
      essencesEarned: 0,
      itemsFound: 0,
      durationSec: 0,
      floorReached: 1,
      worldId: save.selectedWorld,
    },
    events: [],
    toastText: '',
    toastTimer: 0,
  };
}

export function extractSaveData(state: GameState): SaveData {
  return {
    version: 2,
    heroClass: state.heroClass,
    selectedWorld: state.worldId,
    level: state.level,
    xp: state.xp,
    gold: state.gold,
    essences: state.essences,
    runsCompleted: state.runsCompleted,
    bossesDefeated: state.bossesDefeated,
    totalKills: state.totalKills,
    worldsCleared: [...state.worldsCleared],
    enchantSeed: state.enchantSeed,
    equipment: state.equipment,
    inventory: state.inventory,
    settings: { ...state.settings },
  };
}

export function selectHeroClass(state: GameState, heroClass: HeroClass): void {
  if (state.heroClass === heroClass) return;
  state.heroClass = heroClass;
  state.hero.heroClass = heroClass;
  state.hero.skillName = heroClass === 'archer' ? 'Salve' : 'Onde';
  state.hero.skillMaxCooldown = heroClass === 'archer' ? 3.5 : 4.0;
  state.hero.dashMaxCooldown = heroClass === 'archer' ? 1.5 : 1.85;

  // Swap untouched starter gear to match chosen class
  if (
    state.equipment.weapon?.id === 'starter_sword' ||
    state.equipment.weapon?.id === 'starter_bow'
  ) {
    state.equipment.weapon = createStarterWeapon(heroClass);
  }
  if (
    state.equipment.offhand?.id === 'starter_shield' ||
    state.equipment.offhand?.id === 'starter_quiver'
  ) {
    state.equipment.offhand = createStarterOffhand(heroClass);
  }

  state.hero.stats = computeHeroStats(state.level, state.equipment, state.heroClass);
  state.hero.hp = state.hero.stats.maxHp;
  emit(state, 'save_needed');
}

export function selectWorld(state: GameState, worldId: WorldId): void {
  state.worldId = worldId;
  state.floor = 1;
  state.map = createCryptMap(worldId, 1);
  revealFog(state.map, state.map.heroSpawn.x, state.map.heroSpawn.y, 7);
  state.hero.x = state.map.heroSpawn.x;
  state.hero.y = state.map.heroSpawn.y;
  emit(state, 'save_needed');
}

function emit(state: GameState, type: GameEvent['type'], label?: string) {
  state.events.push({ type, label });
}

function addFloatingText(
  state: GameState,
  x: number,
  y: number,
  text: string,
  color: string,
  isCrit = false
) {
  state.floatingTexts.push({
    x: x + (Math.random() - 0.5) * 12,
    y,
    vy: isCrit ? -68 : -48,
    text,
    color,
    life: isCrit ? 0.85 : 0.65,
    maxLife: isCrit ? 0.85 : 0.65,
    isCrit,
  });
}

function spawnParticles(
  state: GameState,
  x: number,
  y: number,
  count: number,
  color: string,
  speedMin: number,
  speedMax: number,
  lifeMin: number,
  lifeMax: number,
  size = 3,
  gravity = 90
) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = speedMin + Math.random() * (speedMax - speedMin);
    const maxLife = lifeMin + Math.random() * (lifeMax - lifeMin);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 22,
      size: Math.random() < 0.35 ? size + 1 : size,
      color,
      life: maxLife,
      maxLife,
      gravity,
    });
  }
}

function triggerShake(state: GameState, magnitude: number, duration: number) {
  state.shakeMagnitude = Math.max(state.shakeMagnitude, magnitude);
  state.shakeTimer = Math.max(state.shakeTimer, duration);
}

function showToast(state: GameState, text: string, duration = 2.4) {
  state.toastText = text;
  state.toastTimer = duration;
}

function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 0.001) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
}

function spawnEnemy(
  state: GameState,
  kind: EnemyKind,
  x: number,
  y: number,
  eliteAffix: EliteAffix | null = null
): Enemy {
  const world = WORLD_CONFIGS[state.worldId];
  const floorMult = 1 + (state.floor - 1) * 0.22;
  const lvlScale = (1 + (state.level - 1) * 0.14) * world.difficultyScale * floorMult;
  const isBoss = isBossKind(kind);
  const isElite = !isBoss && eliteAffix !== null;
  const eliteHpMult = isElite ? (eliteAffix === 'armored' ? 2.4 : 1.95) : 1;
  const radius = isBoss ? 20 : kind === 'brute' ? 14 : 11;
  const resolved = resolveCircleTileCollision(state.map, x, y, radius);

  const baseDefs: Record<
    EnemyKind,
    { name: string; hp: number; atk: number; def: number; speed: number; xp: number }
  > = {
    skeleton: { name: 'Squelette', hp: 56, atk: 11, def: 4, speed: 78, xp: 22 },
    ghoul: { name: 'Goule', hp: 46, atk: 12, def: 2, speed: 108, xp: 25 },
    archer: { name: 'Archer Squelette', hp: 44, atk: 11, def: 3, speed: 70, xp: 27 },
    cultist: { name: 'Cultiste', hp: 48, atk: 13, def: 3, speed: 72, xp: 30 },
    wraith: { name: 'Spectre', hp: 52, atk: 14, def: 5, speed: 92, xp: 34 },
    brute: { name: 'Colosse', hp: 118, atk: 18, def: 9, speed: 58, xp: 48 },
    boss_cinder: { name: 'Malakor, Seigneur des Cendres', hp: 440, atk: 20, def: 10, speed: 78, xp: 180 },
    boss_swamp: { name: 'Vespera, Mère des Marais', hp: 500, atk: 22, def: 9, speed: 84, xp: 220 },
    boss_hell: { name: "Azrael, Archidémon d'Obsidienne", hp: 620, atk: 25, def: 12, speed: 88, xp: 280 },
  };

  const d = baseDefs[kind];
  const speedMod = eliteAffix === 'swift' ? 1.32 : 1;
  const defMod = eliteAffix === 'armored' ? 1.7 : 1;
  const maxHp = Math.round(d.hp * lvlScale * eliteHpMult);

  const enemy: Enemy = {
    id: nextEntityId(isBoss ? 'boss' : kind),
    kind,
    name: isElite ? `${d.name} ${ELITE_AFFIX_LABELS[eliteAffix!]}` : d.name,
    x: resolved.x,
    y: resolved.y,
    vx: 0,
    vy: 0,
    radius,
    facingX: -1,
    hp: maxHp,
    maxHp,
    attack: Math.round(d.atk * lvlScale * (isElite ? 1.2 : 1)),
    defense: Math.round(d.def * defMod + (state.level - 1) * 0.9),
    moveSpeed: d.speed * speedMod,
    xpReward: Math.round(d.xp * (isElite ? 2.1 : 1)),
    isElite,
    eliteAffix,
    state: 'chase',
    stateTimer: 0,
    attackCooldown: 0.7 + Math.random() * 0.6,
    specialCooldown: isBoss ? 3.2 : 0,
    hurtFlashTimer: 0,
    knockVx: 0,
    knockVy: 0,
    walkTime: Math.random() * 6,
    targetX: state.hero.x,
    targetY: state.hero.y,
    phase: 1,
    burnTimer: 0,
    burnDps: 0,
    poisonTimer: 0,
    poisonDps: 0,
    stunTimer: 0,
    chargeTimer: 0,
    chargeVx: 0,
    chargeVy: 0,
  };

  state.enemies.push(enemy);
  return enemy;
}

function pickFromPool(pool: EnemyKind[]): EnemyKind {
  return pool[Math.floor(Math.random() * pool.length)];
}

function randomEliteAffix(): EliteAffix {
  const list: EliteAffix[] = ['swift', 'vampiric', 'fiery', 'armored'];
  return list[Math.floor(Math.random() * list.length)];
}

function spawnWave(state: GameState, waveNum: number) {
  const world = WORLD_CONFIGS[state.worldId];
  state.wave = waveNum;
  const spawns = [...state.map.enemySpawns].sort((a, b) => {
    const da = Math.hypot(a.x - state.hero.x, a.y - state.hero.y);
    const db = Math.hypot(b.x - state.hero.x, b.y - state.hero.y);
    return db - da;
  });

  if (state.floor === 3) {
    state.waveBannerText = `${world.bossName} — ${world.bossTitle}`;
    spawnEnemy(state, world.bossKind, state.map.enemySpawns[0].x, state.map.enemySpawns[0].y);
    spawnEnemy(state, world.enemyPool[0], spawns[1].x, spawns[1].y);
    spawnEnemy(state, world.enemyPool[2] ?? world.enemyPool[0], spawns[2].x, spawns[2].y);
    emit(state, 'boss_roar');
  } else {
    const count = state.floor === 1 ? (waveNum === 1 ? 5 : 7) : waveNum === 1 ? 6 : 8;
    state.waveBannerText = `Étage ${state.floor}/3 • Vague ${waveNum}/${state.totalWaves}`;
    for (let i = 0; i < count; i++) {
      const sp = spawns[i % spawns.length];
      const kind = pickFromPool(world.enemyPool);
      const makeElite = (waveNum === 2 && i === 0) || (state.floor === 2 && waveNum === 2 && i === 1);
      spawnEnemy(state, kind, sp.x, sp.y, makeElite ? randomEliteAffix() : null);
    }
  }

  state.waveBannerTimer = 2.6;
  emit(state, 'wave_start', state.waveBannerText);
}

function loadFloor(state: GameState, floor: 1 | 2 | 3, resetHeroVitals: boolean) {
  state.floor = floor;
  state.runSummary.floorReached = Math.max(state.runSummary.floorReached, floor) as 1 | 2 | 3;
  state.map = createCryptMap(state.worldId, floor);
  revealFog(state.map, state.map.heroSpawn.x, state.map.heroSpawn.y, 7);

  state.hero.stats = computeHeroStats(state.level, state.equipment, state.heroClass);
  state.hero.x = state.map.heroSpawn.x;
  state.hero.y = state.map.heroSpawn.y;
  state.hero.vx = 0;
  state.hero.vy = 0;
  state.hero.invulnTimer = 0.8;
  state.hero.burnTimer = 0;
  state.hero.poisonTimer = 0;
  if (resetHeroVitals) {
    state.hero.hp = state.hero.stats.maxHp;
    state.hero.resource = 65;
    state.hero.potions = 3;
  } else {
    state.hero.hp = Math.min(state.hero.stats.maxHp, state.hero.hp + Math.round(state.hero.stats.maxHp * 0.35));
    state.hero.potions = Math.min(state.hero.maxPotions, state.hero.potions + 1);
  }

  state.enemies = [];
  state.projectiles = [];
  state.telegraphs = [];
  state.hazardZones = [];
  state.drops = [];
  state.particles = [];
  state.floatingTexts = [];
  state.slashes = [];
  state.dashGhosts = [];
  state.portalActive = false;
  state.waveClearDelay = 0;
  state.totalWaves = floor === 3 ? 1 : 2;
  state.chests = state.map.chestSpawns.map((pos, idx) => ({
    id: `chest_${floor}_${idx}`,
    x: pos.x,
    y: pos.y,
    opened: false,
  }));

  state.mode = 'playing';
  spawnWave(state, 1);
}

export function startNewRun(state: GameState, targetWorld?: WorldId) {
  if (targetWorld) state.worldId = targetWorld;
  state.runSummary = {
    kills: 0,
    elitesKilled: 0,
    goldEarned: 0,
    essencesEarned: 0,
    itemsFound: 0,
    durationSec: 0,
    floorReached: 1,
    worldId: state.worldId,
  };
  loadFloor(state, 1, true);
  emit(state, 'save_needed');
}

export function advanceFloor(state: GameState) {
  if (state.floor < 3) {
    const next = (state.floor + 1) as 1 | 2 | 3;
    emit(state, 'floor_descend');
    loadFloor(state, next, false);
    showToast(state, `${state.map.layoutName} — Étage ${next}/3`, 2.5);
  } else {
    const nextWorld = getNextWorldId(state.worldId);
    if (nextWorld) {
      state.worldId = nextWorld;
      startNewRun(state, nextWorld);
    } else {
      startNewRun(state, state.worldId);
    }
  }
  emit(state, 'save_needed');
}

function gainXp(state: GameState, amount: number) {
  state.xp += amount;
  let leveledUp = false;
  while (state.xp >= state.xpToNext) {
    state.xp -= state.xpToNext;
    state.level += 1;
    state.xpToNext = xpForNextLevel(state.level);
    leveledUp = true;
  }

  if (leveledUp) {
    const newStats = computeHeroStats(state.level, state.equipment, state.heroClass);
    state.hero.stats = newStats;
    state.hero.hp = newStats.maxHp;
    state.hero.resource = state.hero.maxResource;
    spawnParticles(state, state.hero.x, state.hero.y, 26, '#ffd25a', 45, 165, 0.35, 0.85, 3, -18);
    addFloatingText(state, state.hero.x, state.hero.y - 28, `NIVEAU ${state.level} !`, '#ffd25a', true);
    showToast(state, `Niveau ${state.level} atteint ! PV restaurés.`);
    emit(state, 'level_up');
    emit(state, 'save_needed');
  }
}

function spawnDrop(state: GameState, drop: GroundDrop) {
  const safe = resolveCircleTileCollision(state.map, drop.x, drop.y, 8);
  drop.x = safe.x;
  drop.y = safe.y;
  state.drops.push(drop);
}

function killEnemy(state: GameState, enemy: Enemy) {
  const idx = state.enemies.findIndex((e) => e.id === enemy.id);
  if (idx !== -1) state.enemies.splice(idx, 1);

  const isBoss = isBossKind(enemy.kind);
  state.totalKills += 1;
  state.runSummary.kills += 1;
  if (enemy.isElite) state.runSummary.elitesKilled += 1;

  spawnParticles(
    state,
    enemy.x,
    enemy.y,
    isBoss ? 48 : enemy.isElite ? 26 : 16,
    enemy.kind === 'wraith' ? '#63e6be' : enemy.kind === 'cultist' ? '#ff7d3b' : '#b83232',
    40,
    isBoss ? 210 : 140,
    0.25,
    0.8,
    isBoss ? 4 : 3,
    95
  );
  emit(state, enemy.isElite ? 'elite_death' : 'enemy_death');
  gainXp(state, enemy.xpReward);

  const dropRoll = rollEnemyDrop(
    enemy.kind,
    state.level,
    enemy.isElite,
    state.hero.stats.lootingBonus,
    state.heroClass
  );

  spawnDrop(state, {
    id: nextEntityId('gold'),
    kind: 'gold',
    x: enemy.x + (Math.random() - 0.5) * 26,
    y: enemy.y + (Math.random() - 0.5) * 18,
    amount: dropRoll.gold,
    bobOffset: Math.random() * Math.PI * 2,
  });

  if (dropRoll.essences > 0) {
    spawnDrop(state, {
      id: nextEntityId('ess'),
      kind: 'essence',
      x: enemy.x + (Math.random() - 0.5) * 32,
      y: enemy.y - 8 + (Math.random() - 0.5) * 18,
      amount: dropRoll.essences,
      bobOffset: Math.random() * Math.PI * 2,
    });
  }

  if (dropRoll.dropPotion) {
    spawnDrop(state, {
      id: nextEntityId('pot'),
      kind: 'potion',
      x: enemy.x + (Math.random() - 0.5) * 30,
      y: enemy.y + (Math.random() - 0.5) * 18,
      bobOffset: Math.random() * Math.PI * 2,
    });
  }

  if (dropRoll.item) {
    spawnDrop(state, {
      id: nextEntityId('drop'),
      kind: 'item',
      x: enemy.x + (Math.random() - 0.5) * 30,
      y: enemy.y + 6 + (Math.random() - 0.5) * 16,
      item: dropRoll.item,
      bobOffset: Math.random() * Math.PI * 2,
    });
    if (dropRoll.item.rarity === 'legendary') {
      emit(state, 'legendary_drop');
      showToast(state, `Butin légendaire : ${dropRoll.item.name} !`, 3.4);
    } else {
      emit(state, 'loot_drop');
    }
  }

  if (isBoss) {
    state.bossesDefeated += 1;
    state.runsCompleted += 1;
    if (!state.worldsCleared.includes(state.worldId)) {
      state.worldsCleared.push(state.worldId);
    }
    state.portalActive = true;
    state.telegraphs = [];
    state.hazardZones = [];
    // Clear remaining minions on boss death for clean looting moment
    state.enemies = [];
    triggerShake(state, 8, 0.45);
    state.hitstopTimer = 0.09;
    state.mode = 'victory';
    emit(state, 'victory');
    emit(state, 'save_needed');
  }
}

function damageEnemy(
  state: GameState,
  enemy: Enemy,
  damageMultiplier: number,
  knockForce: number,
  sourceX: number,
  sourceY: number,
  opts: { isSkill?: boolean; stunChance?: number; burnDps?: number; bonusCrit?: number; directDamage?: number } = {}
) {
  const isBoss = isBossKind(enemy.kind);
  let amount: number;
  let isCrit = false;

  if (opts.directDamage !== undefined) {
    amount = Math.max(1, Math.round(opts.directDamage));
  } else {
    const result = calculateDamage({
      attackerAttack: state.hero.stats.attack,
      defenderDefense: enemy.defense,
      critChance: Math.min(0.85, state.hero.stats.critChance + (opts.bonusCrit ?? 0)),
      critMultiplier: state.hero.stats.critMultiplier,
      damageMultiplier,
    });
    amount = result.amount;
    isCrit = result.isCrit;
  }

  enemy.hp -= amount;
  enemy.hurtFlashTimer = 0.11;

  // Apply Knockback enchant multiplier for melee hits
  const kbLvl = getEnchantLevel(state.equipment.weapon, 'knockback');
  const finalKnock = knockForce * (1 + kbLvl * 0.4);
  if (finalKnock > 0) {
    const dx = enemy.x - sourceX;
    const dy = enemy.y - sourceY;
    const dist = Math.hypot(dx, dy) || 1;
    const knockRes = isBoss ? 0.18 : enemy.kind === 'brute' ? 0.45 : 1;
    enemy.knockVx += (dx / dist) * finalKnock * knockRes;
    enemy.knockVy += (dy / dist) * finalKnock * knockRes;
  }

  // Apply Fire Aspect / Flame burn
  if (opts.burnDps && opts.burnDps > 0) {
    enemy.burnTimer = 3.0;
    enemy.burnDps = Math.max(enemy.burnDps, opts.burnDps);
  }

  // Apply Mace stun chance
  if (opts.stunChance && !isBoss && Math.random() < opts.stunChance) {
    enemy.stunTimer = Math.max(enemy.stunTimer, 0.75);
    addFloatingText(state, enemy.x, enemy.y - enemy.radius - 16, 'ÉTOURDI', '#ffe066', false);
  }

  // Apply Vampirism lifesteal
  if (state.hero.stats.lifesteal > 0 && opts.directDamage === undefined) {
    const heal = Math.max(1, Math.round(amount * state.hero.stats.lifesteal));
    state.hero.hp = Math.min(state.hero.stats.maxHp, state.hero.hp + heal);
  }

  const textColor =
    opts.directDamage !== undefined
      ? '#ff922b'
      : isCrit
        ? '#ffd24c'
        : opts.isSkill
          ? '#ff9f43'
          : '#f4eee0';

  addFloatingText(
    state,
    enemy.x,
    enemy.y - enemy.radius - 8,
    isCrit ? `${amount}!` : `${amount}`,
    textColor,
    isCrit
  );
  spawnParticles(
    state,
    enemy.x,
    enemy.y,
    isCrit ? 12 : 6,
    isCrit ? '#ffd24c' : '#e0533c',
    35,
    130,
    0.16,
    0.36,
    3,
    80
  );

  if (!opts.isSkill && opts.directDamage === undefined) {
    state.hero.resource = Math.min(state.hero.maxResource, state.hero.resource + 9);
  }

  if (opts.directDamage === undefined) {
    if (isCrit) {
      state.hitstopTimer = Math.max(state.hitstopTimer, 0.04);
      triggerShake(state, 5.2, 0.14);
      emit(state, 'crit');
    } else {
      state.hitstopTimer = Math.max(state.hitstopTimer, opts.isSkill ? 0.03 : 0.016);
      triggerShake(state, opts.isSkill ? 4.4 : 2.2, 0.09);
      emit(state, 'hit');
    }
  }

  if (enemy.hp <= 0) {
    killEnemy(state, enemy);
  }
}

function damageHero(
  state: GameState,
  rawAttack: number,
  sourceX: number,
  sourceY: number,
  attacker?: Enemy,
  opts: { poison?: boolean; bypassBlock?: boolean } = {}
) {
  const hero = state.hero;
  if (hero.invulnTimer > 0 || state.mode !== 'playing') return;

  const result = calculateDamage({
    attackerAttack: rawAttack,
    defenderDefense: hero.stats.defense,
    critChance: 0,
    damageReduction: hero.stats.damageReduction,
    blockChance: opts.bypassBlock ? 0 : hero.stats.blockChance,
  });

  hero.hp = Math.max(0, hero.hp - result.amount);
  hero.invulnTimer = result.blocked ? 0.42 : 0.5;

  if (result.blocked) {
    hero.blockFlashTimer = 0.25;
    addFloatingText(state, hero.x, hero.y - 24, `BLOQUÉ (-${result.amount})`, '#74c0fc', false);
    spawnParticles(state, hero.x, hero.y, 10, '#74c0fc', 40, 120, 0.18, 0.35, 3, 20);
    emit(state, 'block');
  } else {
    hero.hurtFlashTimer = 0.16;
    triggerShake(state, 6.2, 0.18);
    addFloatingText(state, hero.x, hero.y - 22, `-${result.amount}`, '#ff5252', false);
    spawnParticles(state, hero.x, hero.y, 12, '#c92a2a', 38, 125, 0.18, 0.42, 3, 95);
    emit(state, 'player_hurt');
  }

  if (opts.poison && !result.blocked) {
    hero.poisonTimer = 3.0;
  }

  // Elite Vampiric / Fiery affixes
  if (attacker && attacker.isElite) {
    if (attacker.eliteAffix === 'vampiric') {
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.round(result.amount * 1.1));
    } else if (attacker.eliteAffix === 'fiery' && !result.blocked) {
      hero.burnTimer = 2.5;
    }
  }

  // Thorns reflection enchantment
  if (attacker && hero.stats.thornsReflect > 0 && attacker.hp > 0) {
    const refl = Math.round(
      hero.stats.thornsReflect * 5 + result.amount * (hero.stats.thornsReflect * 0.15)
    );
    damageEnemy(state, attacker, 1, 0, hero.x, hero.y, { directDamage: refl });
  }

  const dx = hero.x - sourceX;
  const dy = hero.y - sourceY;
  const dist = Math.hypot(dx, dy) || 1;
  const push = resolveCircleTileCollision(
    state.map,
    hero.x + (dx / dist) * 10,
    hero.y + (dy / dist) * 10,
    hero.radius
  );
  hero.x = push.x;
  hero.y = push.y;

  if (hero.hp <= 0) {
    state.mode = 'defeat';
    emit(state, 'defeat');
    emit(state, 'save_needed');
  }
}

function fireHeroArrows(
  state: GameState,
  count: number,
  spreadRad: number,
  damageMult: number,
  speed: number,
  pierce: number,
  kind: 'arrow' | 'bolt' | 'spectral_arrow',
  burnDps: number
) {
  const hero = state.hero;
  const baseAngle = hero.aimAngle;
  for (let i = 0; i < count; i++) {
    const offset = count === 1 ? 0 : -spreadRad / 2 + (spreadRad * i) / (count - 1);
    const angle = baseAngle + offset;
    const critRoll = Math.random() < hero.stats.critChance;
    state.projectiles.push({
      id: nextEntityId('hproj'),
      kind,
      from: 'hero',
      x: hero.x + Math.cos(angle) * 14,
      y: hero.y + Math.sin(angle) * 14,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      angle,
      radius: kind === 'spectral_arrow' ? 6 : 5,
      damage: hero.stats.attack * damageMult,
      life: 1.05,
      color: kind === 'spectral_arrow' ? '#63e6be' : burnDps > 0 ? '#ff922b' : '#f1e3c6',
      pierceLeft: pierce,
      hitIds: [],
      appliesBurn: burnDps > 0 ? burnDps : undefined,
      isCrit: critRoll,
    });
  }
}

function performBasicAttack(state: GameState) {
  const hero = state.hero;
  const weaponType = state.equipment.weapon?.weaponType ?? (hero.heroClass === 'archer' ? 'bow' : 'sword');
  const profile = WEAPON_PROFILES[weaponType];

  hero.attackCooldown = profile.cooldown / hero.stats.attackSpeedMult;
  hero.attackAnimTimer = Math.min(0.2, hero.attackCooldown * 0.65);

  const fireAspectLvl = getEnchantLevel(state.equipment.weapon, 'fire_aspect');
  const flameLvl = getEnchantLevel(state.equipment.weapon, 'flame');

  if (profile.ranged) {
    emit(state, 'bow_shoot');
    const multishotLvl = getEnchantLevel(state.equipment.weapon, 'multishot');
    const piercingLvl = getEnchantLevel(state.equipment.weapon, 'piercing');
    const arrowCount = multishotLvl >= 2 ? 5 : multishotLvl === 1 ? 3 : 1;
    const spread = multishotLvl >= 2 ? 0.56 : multishotLvl === 1 ? 0.34 : 0;
    const projKind = weaponType === 'crossbow' ? 'bolt' : 'arrow';
    fireHeroArrows(
      state,
      arrowCount,
      spread,
      profile.damageMult,
      profile.projSpeed,
      profile.innatePierce + piercingLvl,
      projKind,
      flameLvl * 4
    );
    return;
  }

  emit(state, 'swing');
  state.slashes.push({
    x: hero.x + Math.cos(hero.aimAngle) * 10,
    y: hero.y + Math.sin(hero.aimAngle) * 10,
    angle: hero.aimAngle,
    radius: profile.range - 6,
    arc: profile.halfArc * 2,
    life: weaponType === 'daggers' ? 0.11 : 0.16,
    maxLife: weaponType === 'daggers' ? 0.11 : 0.16,
    color: fireAspectLvl > 0 ? '#ff9f43' : weaponType === 'daggers' ? '#a5d8ff' : '#ffe3b3',
    kind: 'cleave',
  });

  const targets = [...state.enemies];
  for (const enemy of targets) {
    if (
      isTargetInArc(
        hero.x,
        hero.y,
        hero.aimAngle,
        enemy.x,
        enemy.y,
        profile.range + enemy.radius,
        profile.halfArc
      )
    ) {
      damageEnemy(state, enemy, profile.damageMult, profile.knockback, hero.x, hero.y, {
        stunChance: profile.stunChance,
        burnDps: fireAspectLvl * 4,
      });
    }
  }
}

function performSkill(state: GameState) {
  const hero = state.hero;
  const cost = 30;
  if (hero.skillCooldown > 0) return;
  if (hero.resource < cost) {
    showToast(state, 'Cendre insuffisante (30 requis)', 1.2);
    return;
  }

  hero.resource -= cost;
  hero.skillCooldown = hero.skillMaxCooldown;
  hero.attackAnimTimer = 0.24;

  if (hero.heroClass === 'archer') {
    // Salve Fantôme: piercing fan volley + backward tactical hop
    emit(state, 'bow_shoot');
    const flameLvl = getEnchantLevel(state.equipment.weapon, 'flame');
    const pierceLvl = getEnchantLevel(state.equipment.weapon, 'piercing');
    fireHeroArrows(state, 7, 0.72, 1.35, 440, 2 + pierceLvl, 'spectral_arrow', Math.max(flameLvl * 4, 0));
    const backX = -Math.cos(hero.aimAngle) * 28;
    const backY = -Math.sin(hero.aimAngle) * 28;
    const hopped = resolveCircleTileCollision(state.map, hero.x + backX, hero.y + backY, hero.radius);
    hero.x = hopped.x;
    hero.y = hopped.y;
    hero.invulnTimer = Math.max(hero.invulnTimer, 0.22);
    spawnParticles(state, hero.x, hero.y, 18, '#63e6be', 40, 145, 0.2, 0.5, 3, 0);
    triggerShake(state, 4.5, 0.14);
    return;
  }

  // Knight: Onde de Cendre 360° fiery shockwave
  triggerShake(state, 7.2, 0.24);
  emit(state, 'skill');

  const radius = 112;
  state.slashes.push({
    x: hero.x,
    y: hero.y,
    angle: 0,
    radius,
    arc: Math.PI * 2,
    life: 0.34,
    maxLife: 0.34,
    color: '#ff9033',
    kind: 'nova',
  });
  spawnParticles(state, hero.x, hero.y, 32, '#ff9033', 75, 220, 0.24, 0.6, 3, -22);

  const fireAspectLvl = getEnchantLevel(state.equipment.weapon, 'fire_aspect');
  const targets = [...state.enemies];
  for (const enemy of targets) {
    if (Math.hypot(enemy.x - hero.x, enemy.y - hero.y) <= radius + enemy.radius) {
      damageEnemy(state, enemy, 2.25, 290, hero.x, hero.y, {
        isSkill: true,
        burnDps: fireAspectLvl > 0 ? fireAspectLvl * 5 : 3,
      });
    }
  }
}

function performDash(state: GameState, moveX: number, moveY: number) {
  const hero = state.hero;
  if (hero.dashCooldown > 0 || hero.dashTimer > 0) return;

  const mag = Math.hypot(moveX, moveY);
  if (mag > 0.1) {
    hero.dashDirX = moveX / mag;
    hero.dashDirY = moveY / mag;
  } else {
    hero.dashDirX = Math.cos(hero.aimAngle);
    hero.dashDirY = Math.sin(hero.aimAngle);
  }

  hero.dashTimer = 0.18;
  hero.dashCooldown = hero.dashMaxCooldown * hero.stats.dashCooldownMult;
  hero.invulnTimer = Math.max(hero.invulnTimer, 0.26);
  spawnParticles(state, hero.x, hero.y, 12, '#cbbba0', 26, 85, 0.16, 0.34, 3, 20);
  emit(state, 'dash');
}

function usePotion(state: GameState) {
  const hero = state.hero;
  if (hero.potions <= 0 || hero.hp >= hero.stats.maxHp) return;
  hero.potions -= 1;
  hero.poisonTimer = 0;
  hero.burnTimer = 0;
  const heal = Math.round(hero.stats.maxHp * 0.45);
  hero.hp = Math.min(hero.stats.maxHp, hero.hp + heal);
  addFloatingText(state, hero.x, hero.y - 24, `+${heal} PV`, '#6ee787', false);
  spawnParticles(state, hero.x, hero.y, 16, '#e03e3e', 30, 95, 0.25, 0.6, 3, -45);
  emit(state, 'potion');
}

export function getNearestInteractable(
  state: GameState,
  maxRange = 64
): NearbyInteractable | null {
  const hero = state.hero;
  let best: NearbyInteractable | null = null;
  let bestDist = maxRange;

  for (const drop of state.drops) {
    if (drop.kind !== 'item') continue;
    const d = Math.hypot(drop.x - hero.x, drop.y - hero.y);
    if (d < bestDist) {
      bestDist = d;
      best = {
        kind: 'item',
        id: drop.id,
        x: drop.x,
        y: drop.y,
        label: `Ramasser : ${drop.item.name}`,
        rarity: drop.item.rarity,
      };
    }
  }

  for (const chest of state.chests) {
    if (chest.opened) continue;
    const d = Math.hypot(chest.x - hero.x, chest.y - hero.y);
    if (d < bestDist) {
      bestDist = d;
      best = {
        kind: 'chest',
        id: chest.id,
        x: chest.x,
        y: chest.y,
        label: 'Ouvrir le coffre',
      };
    }
  }

  if (state.map.altarPos) {
    const d = Math.hypot(state.map.altarPos.x - hero.x, state.map.altarPos.y - hero.y);
    if (d < bestDist) {
      bestDist = d;
      best = {
        kind: 'altar',
        id: 'altar',
        x: state.map.altarPos.x,
        y: state.map.altarPos.y,
        label: "Table d'Enchantement",
      };
    }
  }

  if (state.portalActive) {
    const d = Math.hypot(state.map.portalPos.x - hero.x, state.map.portalPos.y - hero.y);
    if (d < bestDist) {
      const nextWorld = getNextWorldId(state.worldId);
      best = {
        kind: 'portal',
        id: 'portal',
        x: state.map.portalPos.x,
        y: state.map.portalPos.y,
        label:
          state.floor < 3
            ? `Descendre (Étage ${state.floor + 1}/3)`
            : nextWorld
              ? `Vers ${WORLD_CONFIGS[nextWorld].name}`
              : 'Nouvelle descente',
      };
    }
  }

  return best;
}

export function triggerInteract(state: GameState, targetWorld?: { x: number; y: number } | null): boolean {
  let target: NearbyInteractable | null = null;

  if (targetWorld) {
    for (const drop of state.drops) {
      if (drop.kind !== 'item') continue;
      if (
        Math.hypot(drop.x - targetWorld.x, drop.y - targetWorld.y) <= 28 &&
        Math.hypot(drop.x - state.hero.x, drop.y - state.hero.y) <= 95
      ) {
        target = {
          kind: 'item',
          id: drop.id,
          x: drop.x,
          y: drop.y,
          label: drop.item.name,
          rarity: drop.item.rarity,
        };
        break;
      }
    }
    if (!target) {
      for (const chest of state.chests) {
        if (chest.opened) continue;
        if (
          Math.hypot(chest.x - targetWorld.x, chest.y - targetWorld.y) <= 28 &&
          Math.hypot(chest.x - state.hero.x, chest.y - state.hero.y) <= 92
        ) {
          target = {
            kind: 'chest',
            id: chest.id,
            x: chest.x,
            y: chest.y,
            label: 'Ouvrir le coffre',
          };
          break;
        }
      }
    }
    if (!target && state.map.altarPos) {
      if (
        Math.hypot(state.map.altarPos.x - targetWorld.x, state.map.altarPos.y - targetWorld.y) <= 30 &&
        Math.hypot(state.map.altarPos.x - state.hero.x, state.map.altarPos.y - state.hero.y) <= 96
      ) {
        target = {
          kind: 'altar',
          id: 'altar',
          x: state.map.altarPos.x,
          y: state.map.altarPos.y,
          label: "Table d'Enchantement",
        };
      }
    }
  }

  if (!target) target = getNearestInteractable(state);
  if (!target) return false;

  if (target.kind === 'altar') {
    emit(state, 'open_enchant');
    return true;
  }

  if (target.kind === 'portal') {
    advanceFloor(state);
    return true;
  }

  if (target.kind === 'chest') {
    const chest = state.chests.find((c) => c.id === target!.id);
    if (!chest || chest.opened) return false;
    chest.opened = true;
    emit(state, 'chest_open');
    spawnParticles(state, chest.x, chest.y, 20, '#f2ca4b', 35, 130, 0.25, 0.65, 3, 55);

    const roll = rollChestDrop(state.level, state.hero.stats.lootingBonus, state.heroClass);
    spawnDrop(state, {
      id: nextEntityId('gold'),
      kind: 'gold',
      x: chest.x + (Math.random() - 0.5) * 30,
      y: chest.y + 22,
      amount: roll.gold,
      bobOffset: 0,
    });
    spawnDrop(state, {
      id: nextEntityId('ess'),
      kind: 'essence',
      x: chest.x - 18,
      y: chest.y + 24,
      amount: roll.essences,
      bobOffset: 0.9,
    });
    if (roll.dropPotion) {
      spawnDrop(state, {
        id: nextEntityId('pot'),
        kind: 'potion',
        x: chest.x - 6,
        y: chest.y + 28,
        bobOffset: 1.5,
      });
    }
    spawnDrop(state, {
      id: nextEntityId('drop'),
      kind: 'item',
      x: chest.x + 18,
      y: chest.y + 26,
      item: roll.item,
      bobOffset: 2.2,
    });
    if (roll.item.rarity === 'legendary') {
      emit(state, 'legendary_drop');
      showToast(state, `Coffre légendaire : ${roll.item.name} !`, 3.4);
    } else {
      showToast(state, 'Coffre ouvert !', 1.6);
    }
    return true;
  }

  // item pickup
  const idx = state.drops.findIndex((d) => d.id === target!.id && d.kind === 'item');
  if (idx === -1) return false;
  const drop = state.drops[idx];
  if (drop.kind !== 'item') return false;

  if (state.inventory.length >= state.maxInventorySize) {
    showToast(state, 'Sac plein ! Vendez ou équipez un objet.', 2.2);
    return false;
  }

  state.drops.splice(idx, 1);
  state.inventory.push(drop.item);
  state.runSummary.itemsFound += 1;
  addFloatingText(
    state,
    state.hero.x,
    state.hero.y - 26,
    drop.item.name,
    RARITY_COLORS[drop.item.rarity],
    drop.item.rarity === 'legendary'
  );
  showToast(state, `Ramassé : ${drop.item.name}`, 2.0);
  emit(state, 'pickup');
  emit(state, 'save_needed');
  return true;
}

export function equipItem(state: GameState, itemId: string): boolean {
  const idx = state.inventory.findIndex((i) => i.id === itemId);
  if (idx === -1) return false;

  const item = state.inventory[idx];
  const prev = state.equipment[item.slot];
  state.equipment[item.slot] = item;
  state.inventory.splice(idx, 1);
  if (prev) state.inventory.push(prev);

  const prevMaxHp = state.hero.stats.maxHp;
  const newStats = computeHeroStats(state.level, state.equipment, state.heroClass);
  state.hero.stats = newStats;
  const hpDelta = newStats.maxHp - prevMaxHp;
  state.hero.hp = Math.min(newStats.maxHp, hpDelta > 0 ? state.hero.hp + hpDelta : state.hero.hp);

  emit(state, 'pickup');
  emit(state, 'save_needed');
  return true;
}

export function sellItem(state: GameState, itemId: string): Item | null {
  const idx = state.inventory.findIndex((i) => i.id === itemId);
  if (idx === -1) return null;
  const [removed] = state.inventory.splice(idx, 1);
  state.gold += removed.sellValue;
  emit(state, 'gold');
  emit(state, 'save_needed');
  return removed;
}

function findItemRef(
  state: GameState,
  itemId: string
): { location: 'bag'; index: number; item: Item } | { location: 'equip'; slot: keyof GameState['equipment']; item: Item } | null {
  const bagIdx = state.inventory.findIndex((i) => i.id === itemId);
  if (bagIdx !== -1) return { location: 'bag', index: bagIdx, item: state.inventory[bagIdx] };
  for (const slot of ['weapon', 'offhand', 'armor', 'ring'] as const) {
    const eq = state.equipment[slot];
    if (eq && eq.id === itemId) return { location: 'equip', slot, item: eq };
  }
  return null;
}

export function enchantItemInState(
  state: GameState,
  itemId: string,
  tierIndex: 0 | 1 | 2
): { ok: boolean; reason?: string } {
  const ref = findItemRef(state, itemId);
  if (!ref) return { ok: false, reason: 'Objet introuvable.' };

  const offers = generateEnchantOffers(ref.item, state.enchantSeed);
  const offer = offers[tierIndex];
  if (!offer) return { ok: false, reason: 'Enchantement indisponible.' };

  const check = canApplyEnchantment(ref.item, offer.enchantId, offer.level);
  if (!check.ok) return check;
  if (!canAffordOffer(offer, state.gold, state.essences)) {
    return { ok: false, reason: 'Or ou Essences insuffisants.' };
  }

  state.gold -= offer.goldCost;
  state.essences -= offer.essenceCost;
  const enchanted = applyEnchantmentToItem(ref.item, offer.enchantId, offer.level);

  if (ref.location === 'bag') {
    state.inventory[ref.index] = enchanted;
  } else {
    state.equipment[ref.slot] = enchanted;
    state.hero.stats = computeHeroStats(state.level, state.equipment, state.heroClass);
    state.hero.hp = Math.min(state.hero.stats.maxHp, state.hero.hp);
  }

  state.enchantSeed += 1;
  spawnParticles(state, state.hero.x, state.hero.y, 24, '#b197fc', 35, 130, 0.3, 0.7, 3, -25);
  showToast(state, `✦ ${formatEnchantment({ id: offer.enchantId, level: offer.level })} appliqué !`, 2.6);
  emit(state, 'enchant');
  emit(state, 'save_needed');
  return { ok: true };
}

export function rerollEnchants(state: GameState): boolean {
  if (state.gold < REROLL_ENCHANT_COST) {
    showToast(state, `${REROLL_ENCHANT_COST} or requis pour relancer les runes.`, 1.8);
    return false;
  }
  state.gold -= REROLL_ENCHANT_COST;
  state.enchantSeed += 1;
  emit(state, 'gold');
  emit(state, 'save_needed');
  return true;
}

function updateBossAI(state: GameState, e: Enemy, dt: number, dx: number, dy: number, dist: number) {
  const hero = state.hero;
  const dirX = dx / (dist || 1);
  const dirY = dy / (dist || 1);

  // 3-phase transitions
  if (e.hp < e.maxHp * 0.65 && e.phase === 1) {
    e.phase = 2;
    addFloatingText(state, e.x, e.y - 34, 'PHASE II !', '#ff8b2e', true);
    spawnParticles(state, e.x, e.y, 32, '#ff8b2e', 60, 190, 0.35, 0.75, 4, 0);
    emit(state, 'boss_roar');
    triggerShake(state, 7, 0.3);
    // Radial nova burst
    const count = e.kind === 'boss_swamp' ? 8 : 10;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      state.projectiles.push({
        id: nextEntityId('bproj'),
        kind: e.kind === 'boss_swamp' ? 'venom' : 'fireball',
        from: 'enemy',
        x: e.x + Math.cos(a) * 18,
        y: e.y + Math.sin(a) * 18,
        vx: Math.cos(a) * 180,
        vy: Math.sin(a) * 180,
        angle: a,
        radius: 6,
        damage: e.attack * 0.85,
        life: 2.5,
        color: e.kind === 'boss_swamp' ? '#51cf66' : '#ff6b35',
        pierceLeft: 0,
        hitIds: [],
        appliesPoison: e.kind === 'boss_swamp' ? 1 : undefined,
      });
    }
  } else if (e.hp < e.maxHp * 0.3 && e.phase === 2) {
    e.phase = 3;
    addFloatingText(state, e.x, e.y - 34, 'ENRAGE !', '#ff4444', true);
    spawnParticles(state, e.x, e.y, 40, '#ff4444', 70, 220, 0.35, 0.85, 4, 0);
    emit(state, 'boss_roar');
    triggerShake(state, 9, 0.35);
    // Summon 2 minions
    const minionKind: EnemyKind =
      e.kind === 'boss_swamp' ? 'ghoul' : e.kind === 'boss_hell' ? 'wraith' : 'skeleton';
    spawnEnemy(state, minionKind, e.x - 56, e.y + 30);
    spawnEnemy(state, minionKind, e.x + 56, e.y + 30);
  }

  if (e.state === 'charge') {
    e.chargeTimer -= dt;
    const pos = resolveCircleTileCollision(
      state.map,
      e.x + e.chargeVx * dt,
      e.y + e.chargeVy * dt,
      e.radius
    );
    e.x = pos.x;
    e.y = pos.y;
    spawnParticles(state, e.x, e.y, 2, '#ff7038', 15, 50, 0.12, 0.25, 3, 0);
    if (Math.hypot(hero.x - e.x, hero.y - e.y) <= e.radius + hero.radius + 6) {
      damageHero(state, e.attack * 1.25, e.x, e.y, e);
    }
    if (e.chargeTimer <= 0) {
      e.state = 'recover';
      e.stateTimer = 0.55;
    }
    return;
  }

  if (e.state === 'windup') {
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      if (Math.hypot(hero.x - e.x, hero.y - e.y) <= 58 + hero.radius) {
        damageHero(state, e.attack * 1.2, e.x, e.y, e, { poison: e.kind === 'boss_swamp' });
      }
      state.slashes.push({
        x: e.x,
        y: e.y,
        angle: Math.atan2(hero.y - e.y, hero.x - e.x),
        radius: 54,
        arc: 2.1,
        life: 0.22,
        maxLife: 0.22,
        color: e.kind === 'boss_swamp' ? '#51cf66' : '#ff5252',
        kind: 'cleave',
      });
      e.state = 'recover';
      e.stateTimer = 0.48;
      e.attackCooldown = e.phase === 3 ? 0.95 : 1.35;
    }
    return;
  }

  if (e.state === 'recover') {
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) e.state = 'chase';
    return;
  }

  // Special boss attacks (slam / poison pool / directional charge lane)
  if (e.specialCooldown <= 0 && dist < 340) {
    e.specialCooldown = e.phase === 3 ? 2.8 : e.phase === 2 ? 3.4 : 4.2;
    const roll = Math.random();
    if (roll < 0.4 && dist > 95) {
      // Telegraphed directional charge!
      const len = Math.min(240, dist + 70);
      const tx = e.x + dirX * len;
      const ty = e.y + dirY * len;
      state.telegraphs.push({
        id: nextEntityId('tel'),
        x: e.x,
        y: e.y,
        x2: tx,
        y2: ty,
        width: 34,
        radius: 20,
        elapsed: 0,
        duration: 0.85,
        damage: e.attack * 1.3,
        kind: 'boss_charge',
      });
      e.targetX = dirX;
      e.targetY = dirY;
      e.state = 'recover';
      e.stateTimer = 0.9;
    } else if (e.kind === 'boss_swamp') {
      // Poison pool telegraph leaving lingering toxic zone
      state.telegraphs.push({
        id: nextEntityId('tel'),
        x: hero.x,
        y: hero.y,
        radius: 62,
        elapsed: 0,
        duration: 0.95,
        damage: e.attack * 1.25,
        kind: 'poison_pool',
      });
    } else {
      // Heavy AoE slam / meteor
      state.telegraphs.push({
        id: nextEntityId('tel'),
        x: hero.x,
        y: hero.y,
        radius: e.phase === 3 ? 74 : 62,
        elapsed: 0,
        duration: e.phase === 3 ? 0.82 : 1.0,
        damage: e.attack * 1.4,
        kind: e.kind === 'boss_hell' ? 'meteor' : 'boss_slam',
      });
      if (e.phase >= 2) {
        state.telegraphs.push({
          id: nextEntityId('tel'),
          x: e.x,
          y: e.y,
          radius: 82,
          elapsed: 0,
          duration: 1.12,
          damage: e.attack * 1.18,
          kind: 'boss_ring',
        });
      }
    }
  }

  if (dist <= 52 && e.attackCooldown <= 0) {
    e.state = 'windup';
    e.stateTimer = 0.42;
  } else {
    const speed = e.moveSpeed * (e.phase === 3 ? 1.28 : e.phase === 2 ? 1.12 : 1);
    const pos = resolveCircleTileCollision(
      state.map,
      e.x + dirX * speed * dt,
      e.y + dirY * speed * dt,
      e.radius
    );
    e.x = pos.x;
    e.y = pos.y;
    e.walkTime += dt * 6.5;
  }
}

function updateEnemies(state: GameState, dt: number) {
  const hero = state.hero;

  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    if (e.hurtFlashTimer > 0) e.hurtFlashTimer = Math.max(0, e.hurtFlashTimer - dt);
    if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
    if (e.specialCooldown > 0) e.specialCooldown = Math.max(0, e.specialCooldown - dt);

    // Status DoT ticks (Fire Aspect / Flame / Poison)
    if (e.burnTimer > 0) {
      e.burnTimer -= dt;
      if (Math.random() < dt * 8) {
        spawnParticles(state, e.x, e.y - 6, 1, '#ff8b2e', 12, 36, 0.16, 0.32, 2.5, -24);
      }
      if (Math.floor((e.burnTimer + dt) * 2) !== Math.floor(e.burnTimer * 2)) {
        damageEnemy(state, e, 1, 0, e.x, e.y, { directDamage: e.burnDps * 0.5 });
        if (e.hp <= 0) continue;
      }
    }
    if (e.stunTimer > 0) {
      e.stunTimer -= dt;
      continue;
    }

    // Apply decaying knockback
    if (Math.abs(e.knockVx) > 2 || Math.abs(e.knockVy) > 2) {
      const next = resolveCircleTileCollision(
        state.map,
        e.x + e.knockVx * dt,
        e.y + e.knockVy * dt,
        e.radius
      );
      e.x = next.x;
      e.y = next.y;
      e.knockVx *= Math.pow(0.002, dt);
      e.knockVy *= Math.pow(0.002, dt);
    }

    const dx = hero.x - e.x;
    const dy = hero.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const dirX = dx / dist;
    const dirY = dy / dist;
    if (Math.abs(dx) > 2) e.facingX = dx >= 0 ? 1 : -1;

    if (isBossKind(e.kind)) {
      updateBossAI(state, e, dt, dx, dy, dist);
      continue;
    }

    // Ranged enemies: cultist, archer, wraith
    if (e.kind === 'cultist' || e.kind === 'archer' || e.kind === 'wraith') {
      const minD = e.kind === 'wraith' ? 90 : 120;
      const maxD = e.kind === 'wraith' ? 185 : 230;
      let mx = 0;
      let my = 0;
      if (dist < minD) {
        mx = -dirX;
        my = -dirY;
      } else if (dist > maxD) {
        mx = dirX;
        my = dirY;
      } else {
        mx = -dirY * 0.55;
        my = dirX * 0.55;
      }
      const nextX = e.x + mx * e.moveSpeed * dt;
      const nextY = e.y + my * e.moveSpeed * dt;
      if (e.kind === 'wraith') {
        // Wraiths glide smoothly ignoring pillars (clamped inside outer walls)
        e.x = Math.max(42, Math.min(state.map.width - 42, nextX));
        e.y = Math.max(76, Math.min(state.map.height - 42, nextY));
      } else {
        const pos = resolveCircleTileCollision(state.map, nextX, nextY, e.radius);
        e.x = pos.x;
        e.y = pos.y;
      }
      e.walkTime += dt * 6;

      if (e.attackCooldown <= 0 && dist < 330) {
        e.attackCooldown = e.kind === 'archer' ? 1.75 : e.kind === 'wraith' ? 2.0 : 2.2;
        const speed = e.kind === 'archer' ? 255 : e.kind === 'wraith' ? 190 : 205;
        const pKind = e.kind === 'archer' ? 'arrow' : e.kind === 'wraith' ? 'wraith_orb' : 'fireball';
        const color = e.kind === 'archer' ? '#d8cfb8' : e.kind === 'wraith' ? '#63e6be' : '#ff7d3b';
        state.projectiles.push({
          id: nextEntityId('eproj'),
          kind: pKind,
          from: 'enemy',
          x: e.x + dirX * 14,
          y: e.y + dirY * 14,
          vx: dirX * speed,
          vy: dirY * speed,
          angle: Math.atan2(dirY, dirX),
          radius: 5,
          damage: e.attack,
          life: 2.3,
          color,
          pierceLeft: 0,
          hitIds: [],
          appliesPoison: state.worldId === 'swamp' && e.kind === 'cultist' ? 1 : undefined,
        });
      }
      continue;
    }

    // Melee enemies: skeleton, ghoul, brute
    if (e.state === 'windup') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        const reach = e.kind === 'brute' ? 42 : 34;
        if (Math.hypot(hero.x - e.x, hero.y - e.y) <= reach + hero.radius) {
          damageHero(state, e.attack * (e.kind === 'brute' ? 1.15 : 1), e.x, e.y, e, {
            poison: e.kind === 'ghoul' && state.worldId === 'swamp',
          });
        }
        e.state = 'recover';
        e.stateTimer = e.kind === 'ghoul' ? 0.25 : 0.38;
        e.attackCooldown = e.kind === 'ghoul' ? 0.72 : e.kind === 'brute' ? 1.25 : 0.95;
      }
      continue;
    }

    if (e.state === 'recover') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'chase';
      continue;
    }

    const triggerDist = e.kind === 'brute' ? 36 : 28;
    if (dist <= triggerDist && e.attackCooldown <= 0) {
      e.state = 'windup';
      e.stateTimer = e.kind === 'brute' ? 0.44 : e.kind === 'ghoul' ? 0.22 : 0.3;
    } else {
      const pos = resolveCircleTileCollision(
        state.map,
        e.x + dirX * e.moveSpeed * dt,
        e.y + dirY * e.moveSpeed * dt,
        e.radius
      );
      e.x = pos.x;
      e.y = pos.y;
      e.walkTime += dt * (e.kind === 'ghoul' ? 10 : 7.5);
    }
  }

  // Soft separation between enemies
  for (let i = 0; i < state.enemies.length; i++) {
    for (let j = i + 1; j < state.enemies.length; j++) {
      const a = state.enemies[i];
      const b = state.enemies[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = a.radius + b.radius + 2;
      const d = Math.hypot(dx, dy);
      if (d > 0.001 && d < minDist) {
        const push = (minDist - d) * 0.5;
        const nx = dx / d;
        const ny = dy / d;
        const pa = resolveCircleTileCollision(state.map, a.x - nx * push, a.y - ny * push, a.radius);
        const pb = resolveCircleTileCollision(state.map, b.x + nx * push, b.y + ny * push, b.radius);
        a.x = pa.x;
        a.y = pa.y;
        b.x = pb.x;
        b.y = pb.y;
      }
    }
  }
}

export function stepGame(state: GameState, input: InputState, rawDt: number): void {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  state.time += dt;

  if (state.toastTimer > 0) state.toastTimer = Math.max(0, state.toastTimer - dt);
  if (state.waveBannerTimer > 0) state.waveBannerTimer = Math.max(0, state.waveBannerTimer - dt);
  if (state.shakeTimer > 0) {
    state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    if (state.shakeTimer === 0) state.shakeMagnitude = 0;
  }

  // Update visual FX
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.life -= dt;
    if (ft.life <= 0) {
      state.floatingTexts.splice(i, 1);
      continue;
    }
    ft.y += ft.vy * dt;
    ft.vy *= Math.pow(0.18, dt);
  }
  for (let i = state.slashes.length - 1; i >= 0; i--) {
    state.slashes[i].life -= dt;
    if (state.slashes[i].life <= 0) state.slashes.splice(i, 1);
  }
  for (let i = state.dashGhosts.length - 1; i >= 0; i--) {
    state.dashGhosts[i].life -= dt;
    if (state.dashGhosts[i].life <= 0) state.dashGhosts.splice(i, 1);
  }

  // Ambient biome particles from torches
  if (state.map.torches.length > 0 && Math.random() < dt * 11) {
    const torch = state.map.torches[Math.floor(Math.random() * state.map.torches.length)];
    const pColor = WORLD_CONFIGS[state.worldId].palette.particleColor;
    state.particles.push({
      x: torch.x + (Math.random() - 0.5) * 8,
      y: torch.y - 6,
      vx: (Math.random() - 0.5) * 18,
      vy: -24 - Math.random() * 26,
      size: 2.5,
      color: pColor,
      life: 0.6 + Math.random() * 0.45,
      maxLife: 1.05,
      gravity: -14,
    });
  }

  if (state.mode !== 'playing' && state.mode !== 'floor_clear' && state.mode !== 'victory') {
    return;
  }

  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }

  const hero = state.hero;
  if (state.mode === 'playing') {
    state.runSummary.durationSec += dt;
  }

  if (hero.attackCooldown > 0) hero.attackCooldown = Math.max(0, hero.attackCooldown - dt);
  if (hero.attackAnimTimer > 0) hero.attackAnimTimer = Math.max(0, hero.attackAnimTimer - dt);
  if (hero.skillCooldown > 0) hero.skillCooldown = Math.max(0, hero.skillCooldown - dt);
  if (hero.dashCooldown > 0) hero.dashCooldown = Math.max(0, hero.dashCooldown - dt);
  if (hero.invulnTimer > 0) hero.invulnTimer = Math.max(0, hero.invulnTimer - dt);
  if (hero.hurtFlashTimer > 0) hero.hurtFlashTimer = Math.max(0, hero.hurtFlashTimer - dt);
  if (hero.blockFlashTimer > 0) hero.blockFlashTimer = Math.max(0, hero.blockFlashTimer - dt);

  // Hero status DoTs
  if (hero.burnTimer > 0) {
    hero.burnTimer -= dt;
    if (Math.random() < dt * 8) {
      spawnParticles(state, hero.x, hero.y - 6, 1, '#ff8b2e', 12, 32, 0.15, 0.3, 2, -20);
    }
    if (Math.floor((hero.burnTimer + dt) * 2) !== Math.floor(hero.burnTimer * 2)) {
      hero.hp = Math.max(1, hero.hp - 3);
    }
  }
  if (hero.poisonTimer > 0) {
    hero.poisonTimer -= dt;
    if (Math.random() < dt * 7) {
      spawnParticles(state, hero.x, hero.y - 4, 1, '#51cf66', 10, 28, 0.15, 0.35, 2, -16);
    }
    if (Math.floor((hero.poisonTimer + dt) * 2) !== Math.floor(hero.poisonTimer * 2)) {
      hero.hp = Math.max(1, hero.hp - 3);
    }
  }

  hero.resource = Math.min(hero.maxResource, hero.resource + dt * 5.5);

  // Hero movement or dash
  if (hero.dashTimer > 0) {
    hero.dashTimer = Math.max(0, hero.dashTimer - dt);
    const dashSpeed = 480;
    const next = resolveCircleTileCollision(
      state.map,
      hero.x + hero.dashDirX * dashSpeed * dt,
      hero.y + hero.dashDirY * dashSpeed * dt,
      hero.radius
    );
    hero.x = next.x;
    hero.y = next.y;
    if (Math.random() < 0.78) {
      state.dashGhosts.push({
        x: hero.x,
        y: hero.y,
        facingX: hero.facingX,
        life: 0.18,
        maxLife: 0.18,
      });
    }
  } else {
    const moveMag = Math.hypot(input.moveX, input.moveY);
    const mx = moveMag > 1 ? input.moveX / moveMag : input.moveX;
    const my = moveMag > 1 ? input.moveY / moveMag : input.moveY;
    hero.vx = mx * hero.stats.moveSpeed;
    hero.vy = my * hero.stats.moveSpeed;
    const next = resolveCircleTileCollision(
      state.map,
      hero.x + hero.vx * dt,
      hero.y + hero.vy * dt,
      hero.radius
    );
    hero.x = next.x;
    hero.y = next.y;
    if (moveMag > 0.1) {
      hero.walkTime += dt * 9.5 * Math.min(1, moveMag);
      if (!input.aimActive && Math.abs(mx) > 0.15) {
        hero.facingX = mx >= 0 ? 1 : -1;
      }
    }
  }

  revealFog(state.map, hero.x, hero.y, 7);

  // Static map hazard tiles (acid / lava)
  if (state.mode === 'playing' && isHazardAt(state.map, hero.x, hero.y)) {
    if (Math.floor((state.time) * 2) !== Math.floor((state.time - dt) * 2)) {
      damageHero(state, 9 + state.level, hero.x, hero.y, undefined, {
        poison: state.worldId === 'swamp',
        bypassBlock: true,
      });
    }
  }

  // Aim direction: mouse cursor if active, else smart auto-aim nearest enemy
  if (input.aimActive) {
    const dx = input.aimWorldX - hero.x;
    const dy = input.aimWorldY - hero.y;
    if (Math.hypot(dx, dy) > 4) {
      hero.aimAngle = Math.atan2(dy, dx);
      hero.facingX = dx >= 0 ? 1 : -1;
    }
  } else {
    const weaponType = state.equipment.weapon?.weaponType ?? (hero.heroClass === 'archer' ? 'bow' : 'sword');
    const aimRange = WEAPON_PROFILES[weaponType].ranged ? 320 : 190;
    const nearest = findNearestEnemy(state.enemies, hero.x, hero.y, aimRange);
    if (nearest && (input.attackHeld || Math.hypot(input.moveX, input.moveY) < 0.15)) {
      hero.aimAngle = Math.atan2(nearest.y - hero.y, nearest.x - hero.x);
      hero.facingX = nearest.x >= hero.x ? 1 : -1;
    } else if (Math.hypot(input.moveX, input.moveY) > 0.15) {
      hero.aimAngle = Math.atan2(input.moveY, input.moveX);
    }
  }

  if (input.dashPressed) performDash(state, input.moveX, input.moveY);
  if (input.potionPressed) usePotion(state);
  if (input.skillPressed) performSkill(state);
  if (input.attackHeld && hero.attackCooldown <= 0 && hero.dashTimer <= 0) {
    performBasicAttack(state);
  }
  if (input.interactPressed || input.interactTargetWorld) {
    triggerInteract(state, input.interactTargetWorld);
  }

  // Auto-pickup gold, essences & potions
  for (let i = state.drops.length - 1; i >= 0; i--) {
    const d = state.drops[i];
    const dist = Math.hypot(d.x - hero.x, d.y - hero.y);
    if (d.kind === 'gold' && dist <= 36) {
      state.gold += d.amount;
      state.runSummary.goldEarned += d.amount;
      addFloatingText(state, d.x, d.y - 12, `+${d.amount} or`, '#f2ca4b', false);
      state.drops.splice(i, 1);
      emit(state, 'gold');
      emit(state, 'save_needed');
    } else if (d.kind === 'essence' && dist <= 36) {
      state.essences += d.amount;
      state.runSummary.essencesEarned += d.amount;
      addFloatingText(state, d.x, d.y - 14, `+${d.amount} Essence`, '#66d9e8', false);
      state.drops.splice(i, 1);
      emit(state, 'essence');
      emit(state, 'save_needed');
    } else if (d.kind === 'potion' && dist <= 36 && hero.potions < hero.maxPotions) {
      hero.potions += 1;
      addFloatingText(state, d.x, d.y - 12, '+1 Fiole', '#ff6b6b', false);
      state.drops.splice(i, 1);
      emit(state, 'pickup');
    }
  }

  // Update telegraphs (boss AoE & directional charge lanes)
  for (let i = state.telegraphs.length - 1; i >= 0; i--) {
    const tel = state.telegraphs[i];
    tel.elapsed += dt;
    if (tel.elapsed >= tel.duration) {
      if (tel.kind === 'boss_charge' && tel.x2 !== undefined && tel.y2 !== undefined) {
        const boss = state.enemies.find((e) => isBossKind(e.kind));
        if (boss) {
          boss.state = 'charge';
          boss.chargeTimer = 0.42;
          boss.chargeVx = boss.targetX * 360;
          boss.chargeVy = boss.targetY * 360;
          emit(state, 'boss_roar');
        }
        const hitDist = distToSegment(hero.x, hero.y, tel.x, tel.y, tel.x2, tel.y2);
        if (hitDist <= (tel.width ?? 30) * 0.5 + hero.radius * 0.5) {
          damageHero(state, tel.damage, tel.x, tel.y, boss);
        }
      } else {
        const isPoison = tel.kind === 'poison_pool';
        spawnParticles(
          state,
          tel.x,
          tel.y,
          30,
          isPoison ? '#51cf66' : '#ff6b35',
          55,
          195,
          0.25,
          0.55,
          4,
          45
        );
        triggerShake(state, 7.5, 0.22);
        emit(state, 'boss_slam');
        if (Math.hypot(hero.x - tel.x, hero.y - tel.y) <= tel.radius + hero.radius * 0.4) {
          damageHero(state, tel.damage, tel.x, tel.y, undefined, { poison: isPoison });
        }
        if (isPoison || tel.kind === 'meteor') {
          state.hazardZones.push({
            id: nextEntityId('haz'),
            x: tel.x,
            y: tel.y,
            radius: tel.radius * 0.85,
            kind: isPoison ? 'poison' : 'lava',
            life: 4.5,
            maxLife: 4.5,
            dps: isPoison ? 8 : 11,
          });
        }
      }
      state.telegraphs.splice(i, 1);
    }
  }

  // Update lingering hazard zones
  for (let i = state.hazardZones.length - 1; i >= 0; i--) {
    const hz = state.hazardZones[i];
    hz.life -= dt;
    if (hz.life <= 0) {
      state.hazardZones.splice(i, 1);
      continue;
    }
    if (
      state.mode === 'playing' &&
      Math.hypot(hero.x - hz.x, hero.y - hz.y) <= hz.radius &&
      Math.floor((hz.life + dt) * 2) !== Math.floor(hz.life * 2)
    ) {
      damageHero(state, hz.dps, hz.x, hz.y, undefined, {
        poison: hz.kind === 'poison',
        bypassBlock: true,
      });
    }
  }

  // Update projectiles (both hero arrows/bolts & enemy shots)
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const proj = state.projectiles[i];
    proj.life -= dt;
    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;

    if (proj.life <= 0 || isPointSolid(state.map, proj.x, proj.y)) {
      spawnParticles(state, proj.x, proj.y, 5, proj.color, 20, 68, 0.12, 0.28, 2.5, 25);
      state.projectiles.splice(i, 1);
      continue;
    }

    if (proj.from === 'enemy') {
      if (Math.hypot(proj.x - hero.x, proj.y - hero.y) <= proj.radius + hero.radius) {
        damageHero(state, proj.damage, proj.x, proj.y, undefined, { poison: !!proj.appliesPoison });
        state.projectiles.splice(i, 1);
      }
    } else {
      // Hero arrow/bolt collision with piercing support
      for (const enemy of [...state.enemies]) {
        if (proj.hitIds.includes(enemy.id)) continue;
        if (Math.hypot(proj.x - enemy.x, proj.y - enemy.y) <= proj.radius + enemy.radius) {
          proj.hitIds.push(enemy.id);
          const mult = proj.damage / Math.max(1, hero.stats.attack);
          damageEnemy(state, enemy, mult, 90, proj.x - proj.vx * 0.05, proj.y - proj.vy * 0.05, {
            burnDps: proj.appliesBurn,
            isSkill: proj.kind === 'spectral_arrow',
          });
          if (proj.pierceLeft > 0) {
            proj.pierceLeft -= 1;
          } else {
            state.projectiles.splice(i, 1);
            break;
          }
        }
      }
    }
  }

  // Update enemies & wave/floor progression
  if (state.mode === 'playing') {
    updateEnemies(state, dt);

    if (state.enemies.length === 0) {
      if (state.wave < state.totalWaves) {
        if (state.waveClearDelay <= 0) {
          state.waveClearDelay = 1.6;
          showToast(state, `Vague ${state.wave} repoussée !`, 1.5);
        } else {
          state.waveClearDelay -= dt;
          if (state.waveClearDelay <= 0) {
            spawnWave(state, state.wave + 1);
          }
        }
      } else if (state.floor < 3) {
        state.portalActive = true;
        state.mode = 'floor_clear';
        showToast(state, 'Étage sécurisé ! Utilisez l’Autel puis descendez.', 3.0);
        emit(state, 'save_needed');
      }
    }
  }
}
