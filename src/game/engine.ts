import { findNearestEnemy, isTargetInArc } from './combat';
import { createStarterWeapon, rollChestDrop, rollEnemyDrop } from './loot';
import { createCryptMap, isPointSolid, resolveCircleTileCollision } from './map';
import { calculateDamage, computeHeroStats, xpForNextLevel } from './stats';
import {
  RARITY_COLORS,
  type Enemy,
  type EnemyKind,
  type GameEvent,
  type GameState,
  type GroundDrop,
  type InputState,
  type Item,
  type NearbyInteractable,
  type SaveData,
} from './types';

export const MAX_INVENTORY_SIZE = 12;
export const TOTAL_WAVES = 3;

let entitySeq = 1;
function nextEntityId(prefix: string): string {
  entitySeq += 1;
  return `${prefix}_${entitySeq}`;
}

export function createDefaultSaveData(): SaveData {
  return {
    version: 1,
    level: 1,
    xp: 0,
    gold: 20,
    runsCompleted: 0,
    bossesDefeated: 0,
    totalKills: 0,
    equipment: {
      weapon: createStarterWeapon(),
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
  const stats = computeHeroStats(save.level, save.equipment);
  return {
    x: mapSpawn.x,
    y: mapSpawn.y,
    vx: 0,
    vy: 0,
    radius: 6.5,
    facingX: 1,
    aimAngle: 0,
    hp: stats.maxHp,
    resource: 60,
    maxResource: 100,
    potions: 3,
    maxPotions: 5,
    attackCooldown: 0,
    attackAnimTimer: 0,
    skillCooldown: 0,
    skillMaxCooldown: 4.0,
    dashCooldown: 0,
    dashMaxCooldown: 1.8,
    dashTimer: 0,
    dashDirX: 1,
    dashDirY: 0,
    invulnTimer: 0,
    hurtFlashTimer: 0,
    walkTime: 0,
    stats,
  };
}

export function createGameState(save: SaveData): GameState {
  const map = createCryptMap();
  return {
    mode: 'title',
    time: 0,
    hitstopTimer: 0,
    shakeTimer: 0,
    shakeMagnitude: 0,
    map,
    hero: createHeroFromSave(save, map.heroSpawn),
    enemies: [],
    projectiles: [],
    telegraphs: [],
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
    equipment: {
      weapon: save.equipment.weapon ? { ...save.equipment.weapon, bonuses: { ...save.equipment.weapon.bonuses } } : null,
      armor: save.equipment.armor ? { ...save.equipment.armor, bonuses: { ...save.equipment.armor.bonuses } } : null,
      ring: save.equipment.ring ? { ...save.equipment.ring, bonuses: { ...save.equipment.ring.bonuses } } : null,
    },
    inventory: save.inventory.map((i) => ({ ...i, bonuses: { ...i.bonuses } })),
    maxInventorySize: MAX_INVENTORY_SIZE,
    settings: { ...save.settings },
    runsCompleted: save.runsCompleted,
    bossesDefeated: save.bossesDefeated,
    totalKills: save.totalKills,
    wave: 0,
    totalWaves: TOTAL_WAVES,
    waveBannerTimer: 0,
    waveBannerText: '',
    waveClearDelay: 0,
    portalActive: false,
    runSummary: {
      kills: 0,
      goldEarned: 0,
      itemsFound: 0,
      durationSec: 0,
      waveReached: 1,
    },
    events: [],
    toastText: '',
    toastTimer: 0,
  };
}

export function extractSaveData(state: GameState): SaveData {
  return {
    version: 1,
    level: state.level,
    xp: state.xp,
    gold: state.gold,
    runsCompleted: state.runsCompleted,
    bossesDefeated: state.bossesDefeated,
    totalKills: state.totalKills,
    equipment: state.equipment,
    inventory: state.inventory,
    settings: { ...state.settings },
  };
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
    x: x + (Math.random() - 0.5) * 6,
    y,
    vy: isCrit ? -38 : -26,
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
  size = 2,
  gravity = 45
) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = speedMin + Math.random() * (speedMax - speedMin);
    const maxLife = lifeMin + Math.random() * (lifeMax - lifeMin);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 12,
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

function spawnEnemy(state: GameState, kind: EnemyKind, x: number, y: number): Enemy {
  const lvlScale = 1 + (state.level - 1) * 0.16;
  const resolved = resolveCircleTileCollision(state.map, x, y, kind === 'boss' ? 11 : 6.5);

  if (kind === 'boss') {
    const maxHp = Math.round(280 * lvlScale);
    const enemy: Enemy = {
      id: nextEntityId('boss'),
      kind: 'boss',
      name: 'Seigneur des Cendres',
      x: resolved.x,
      y: resolved.y,
      vx: 0,
      vy: 0,
      radius: 11,
      facingX: -1,
      hp: maxHp,
      maxHp,
      attack: Math.round(18 * lvlScale),
      defense: Math.round(9 + (state.level - 1) * 1.4),
      moveSpeed: 38,
      xpReward: Math.round(115 * lvlScale),
      state: 'chase',
      stateTimer: 0,
      attackCooldown: 1.2,
      specialCooldown: 3.5,
      hurtFlashTimer: 0,
      knockVx: 0,
      knockVy: 0,
      walkTime: Math.random() * 5,
      targetX: state.hero.x,
      targetY: state.hero.y,
      phase: 1,
    };
    state.enemies.push(enemy);
    return enemy;
  }

  if (kind === 'cultist') {
    const maxHp = Math.round(42 * lvlScale);
    const enemy: Enemy = {
      id: nextEntityId('cult'),
      kind: 'cultist',
      name: 'Cultiste',
      x: resolved.x,
      y: resolved.y,
      vx: 0,
      vy: 0,
      radius: 6.5,
      facingX: -1,
      hp: maxHp,
      maxHp,
      attack: Math.round(11 * lvlScale),
      defense: Math.round(3 + (state.level - 1) * 0.8),
      moveSpeed: 36,
      xpReward: Math.round(26 * lvlScale),
      state: 'chase',
      stateTimer: 0,
      attackCooldown: 1.1 + Math.random() * 0.8,
      specialCooldown: 0,
      hurtFlashTimer: 0,
      knockVx: 0,
      knockVy: 0,
      walkTime: Math.random() * 5,
      targetX: resolved.x,
      targetY: resolved.y,
      phase: 1,
    };
    state.enemies.push(enemy);
    return enemy;
  }

  const maxHp = Math.round(52 * lvlScale);
  const enemy: Enemy = {
    id: nextEntityId('skel'),
    kind: 'skeleton',
    name: 'Squelette',
    x: resolved.x,
    y: resolved.y,
    vx: 0,
    vy: 0,
    radius: 6.5,
    facingX: -1,
    hp: maxHp,
    maxHp,
    attack: Math.round(10 * lvlScale),
    defense: Math.round(4 + (state.level - 1) * 0.9),
    moveSpeed: 42 + Math.random() * 6,
    xpReward: Math.round(20 * lvlScale),
    state: 'chase',
    stateTimer: 0,
    attackCooldown: 0.5 + Math.random() * 0.4,
    specialCooldown: 0,
    hurtFlashTimer: 0,
    knockVx: 0,
    knockVy: 0,
    walkTime: Math.random() * 5,
    targetX: resolved.x,
    targetY: resolved.y,
    phase: 1,
  };
  state.enemies.push(enemy);
  return enemy;
}

function spawnWave(state: GameState, waveNum: number) {
  state.wave = waveNum;
  state.runSummary.waveReached = Math.max(state.runSummary.waveReached, waveNum);
  const spawns = state.map.enemySpawns;

  // Prefer spawn points at least a bit away from the hero
  const sortedSpawns = [...spawns].sort((a, b) => {
    const da = Math.hypot(a.x - state.hero.x, a.y - state.hero.y);
    const db = Math.hypot(b.x - state.hero.x, b.y - state.hero.y);
    return db - da;
  });

  if (waveNum === 1) {
    state.waveBannerText = 'Vague 1 / 3 — Les Éveillés';
    for (let i = 0; i < 4; i++) {
      spawnEnemy(state, 'skeleton', sortedSpawns[i].x, sortedSpawns[i].y);
    }
    spawnEnemy(state, 'cultist', sortedSpawns[4].x, sortedSpawns[4].y);
  } else if (waveNum === 2) {
    state.waveBannerText = 'Vague 2 / 3 — Culte des Braises';
    for (let i = 0; i < 5; i++) {
      spawnEnemy(state, 'skeleton', sortedSpawns[i].x, sortedSpawns[i].y);
    }
    for (let i = 5; i < 8; i++) {
      spawnEnemy(state, 'cultist', sortedSpawns[i].x, sortedSpawns[i].y);
    }
  } else {
    state.waveBannerText = 'Vague 3 / 3 — Seigneur des Cendres';
    spawnEnemy(state, 'boss', sortedSpawns[0].x, sortedSpawns[0].y);
    spawnEnemy(state, 'skeleton', sortedSpawns[1].x, sortedSpawns[1].y);
    spawnEnemy(state, 'skeleton', sortedSpawns[2].x, sortedSpawns[2].y);
  }

  state.waveBannerTimer = 2.4;
  emit(state, 'wave_start', state.waveBannerText);
}

export function startNewRun(state: GameState) {
  const stats = computeHeroStats(state.level, state.equipment);
  state.hero.stats = stats;
  state.hero.x = state.map.heroSpawn.x;
  state.hero.y = state.map.heroSpawn.y;
  state.hero.vx = 0;
  state.hero.vy = 0;
  state.hero.hp = stats.maxHp;
  state.hero.resource = 60;
  state.hero.potions = 3;
  state.hero.attackCooldown = 0;
  state.hero.attackAnimTimer = 0;
  state.hero.skillCooldown = 0;
  state.hero.dashCooldown = 0;
  state.hero.dashTimer = 0;
  state.hero.invulnTimer = 0.6;
  state.hero.hurtFlashTimer = 0;

  state.enemies = [];
  state.projectiles = [];
  state.telegraphs = [];
  state.drops = [];
  state.particles = [];
  state.floatingTexts = [];
  state.slashes = [];
  state.dashGhosts = [];
  state.portalActive = false;
  state.waveClearDelay = 0;
  state.hitstopTimer = 0;
  state.shakeTimer = 0;
  state.shakeMagnitude = 0;
  state.chests = state.map.chestSpawns.map((pos, idx) => ({
    id: `chest_${idx}`,
    x: pos.x,
    y: pos.y,
    opened: false,
  }));

  state.runSummary = {
    kills: 0,
    goldEarned: 0,
    itemsFound: 0,
    durationSec: 0,
    waveReached: 1,
  };

  state.mode = 'playing';
  spawnWave(state, 1);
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
    const newStats = computeHeroStats(state.level, state.equipment);
    state.hero.stats = newStats;
    state.hero.hp = newStats.maxHp;
    state.hero.resource = state.hero.maxResource;
    spawnParticles(state, state.hero.x, state.hero.y, 24, '#ffd25a', 25, 95, 0.35, 0.85, 2, -10);
    addFloatingText(state, state.hero.x, state.hero.y - 16, `NIVEAU ${state.level} !`, '#ffd25a', true);
    showToast(state, `Niveau ${state.level} atteint ! PV restaurés.`);
    emit(state, 'level_up');
    emit(state, 'save_needed');
  }
}

function spawnDrop(state: GameState, drop: GroundDrop) {
  const safe = resolveCircleTileCollision(state.map, drop.x, drop.y, 4);
  drop.x = safe.x;
  drop.y = safe.y;
  state.drops.push(drop);
}

function killEnemy(state: GameState, enemy: Enemy) {
  const idx = state.enemies.findIndex((e) => e.id === enemy.id);
  if (idx !== -1) state.enemies.splice(idx, 1);

  state.totalKills += 1;
  state.runSummary.kills += 1;
  spawnParticles(
    state,
    enemy.x,
    enemy.y,
    enemy.kind === 'boss' ? 38 : 14,
    enemy.kind === 'cultist' ? '#ff7d3b' : '#b83232',
    22,
    enemy.kind === 'boss' ? 110 : 75,
    0.25,
    0.75,
    enemy.kind === 'boss' ? 3 : 2,
    55
  );
  emit(state, 'enemy_death');
  gainXp(state, enemy.xpReward);

  const dropRoll = rollEnemyDrop(enemy.kind, state.level);
  spawnDrop(state, {
    id: nextEntityId('gold'),
    kind: 'gold',
    x: enemy.x + (Math.random() - 0.5) * 14,
    y: enemy.y + (Math.random() - 0.5) * 10,
    amount: dropRoll.gold,
    bobOffset: Math.random() * Math.PI * 2,
  });

  if (dropRoll.dropPotion) {
    spawnDrop(state, {
      id: nextEntityId('pot'),
      kind: 'potion',
      x: enemy.x + (Math.random() - 0.5) * 18,
      y: enemy.y + (Math.random() - 0.5) * 12,
      bobOffset: Math.random() * Math.PI * 2,
    });
  }

  if (dropRoll.item) {
    spawnDrop(state, {
      id: nextEntityId('drop'),
      kind: 'item',
      x: enemy.x + (Math.random() - 0.5) * 18,
      y: enemy.y + 4 + (Math.random() - 0.5) * 10,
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

  if (enemy.kind === 'boss') {
    state.bossesDefeated += 1;
    state.runsCompleted += 1;
    state.portalActive = true;
    state.telegraphs = [];
    triggerShake(state, 5, 0.35);
    state.hitstopTimer = 0.08;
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
  isSkill = false
) {
  const result = calculateDamage({
    attackerAttack: state.hero.stats.attack,
    defenderDefense: enemy.defense,
    critChance: state.hero.stats.critChance,
    critMultiplier: state.hero.stats.critMultiplier,
    damageMultiplier,
  });

  enemy.hp -= result.amount;
  enemy.hurtFlashTimer = 0.11;

  const dx = enemy.x - sourceX;
  const dy = enemy.y - sourceY;
  const dist = Math.hypot(dx, dy) || 1;
  const knockResistance = enemy.kind === 'boss' ? 0.25 : 1;
  enemy.knockVx += (dx / dist) * knockForce * knockResistance;
  enemy.knockVy += (dy / dist) * knockForce * knockResistance;

  const textColor = result.isCrit ? '#ffd24c' : isSkill ? '#ff9f43' : '#f4eee0';
  addFloatingText(
    state,
    enemy.x,
    enemy.y - enemy.radius - 4,
    result.isCrit ? `${result.amount}!` : `${result.amount}`,
    textColor,
    result.isCrit
  );
  spawnParticles(
    state,
    enemy.x,
    enemy.y,
    result.isCrit ? 11 : 6,
    result.isCrit ? '#ffd24c' : '#e0533c',
    18,
    70,
    0.16,
    0.36,
    2,
    40
  );

  // Restore Cendre on basic attack hits
  if (!isSkill) {
    state.hero.resource = Math.min(state.hero.maxResource, state.hero.resource + 10);
  }

  if (result.isCrit) {
    state.hitstopTimer = Math.max(state.hitstopTimer, 0.042);
    triggerShake(state, 3.0, 0.14);
    emit(state, 'crit');
  } else {
    state.hitstopTimer = Math.max(state.hitstopTimer, isSkill ? 0.032 : 0.02);
    triggerShake(state, isSkill ? 2.8 : 1.4, 0.09);
    emit(state, 'hit');
  }

  if (enemy.hp <= 0) {
    killEnemy(state, enemy);
  }
}

function damageHero(state: GameState, rawAttack: number, sourceX: number, sourceY: number) {
  const hero = state.hero;
  if (hero.invulnTimer > 0 || state.mode !== 'playing') return;

  const result = calculateDamage({
    attackerAttack: rawAttack,
    defenderDefense: hero.stats.defense,
    critChance: 0,
  });

  hero.hp = Math.max(0, hero.hp - result.amount);
  hero.invulnTimer = 0.48;
  hero.hurtFlashTimer = 0.16;
  triggerShake(state, 3.8, 0.18);

  const dx = hero.x - sourceX;
  const dy = hero.y - sourceY;
  const dist = Math.hypot(dx, dy) || 1;
  const push = resolveCircleTileCollision(
    state.map,
    hero.x + (dx / dist) * 6,
    hero.y + (dy / dist) * 6,
    hero.radius
  );
  hero.x = push.x;
  hero.y = push.y;

  addFloatingText(state, hero.x, hero.y - 12, `-${result.amount}`, '#ff5252', false);
  spawnParticles(state, hero.x, hero.y, 10, '#c92a2a', 20, 68, 0.18, 0.42, 2, 50);
  emit(state, 'player_hurt');

  if (hero.hp <= 0) {
    state.mode = 'defeat';
    emit(state, 'defeat');
    emit(state, 'save_needed');
  }
}

function performBasicAttack(state: GameState) {
  const hero = state.hero;
  hero.attackCooldown = 0.36;
  hero.attackAnimTimer = 0.18;
  emit(state, 'swing');

  const range = 34;
  const halfArc = 1.05; // ~120° sweeping cleave
  state.slashes.push({
    x: hero.x + Math.cos(hero.aimAngle) * 6,
    y: hero.y + Math.sin(hero.aimAngle) * 6,
    angle: hero.aimAngle,
    radius: range - 3,
    arc: halfArc * 2,
    life: 0.15,
    maxLife: 0.15,
    color: '#ffe3b3',
    kind: 'cleave',
  });

  // Snapshot targets so killing one mid-loop doesn't skip others
  const targets = [...state.enemies];
  for (const enemy of targets) {
    if (isTargetInArc(hero.x, hero.y, hero.aimAngle, enemy.x, enemy.y, range + enemy.radius, halfArc)) {
      damageEnemy(state, enemy, 1.0, 95, hero.x, hero.y, false);
    }
  }
}

function performSkillNova(state: GameState) {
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
  triggerShake(state, 4.2, 0.22);
  emit(state, 'skill');

  const radius = 62;
  state.slashes.push({
    x: hero.x,
    y: hero.y,
    angle: 0,
    radius,
    arc: Math.PI * 2,
    life: 0.32,
    maxLife: 0.32,
    color: '#ff9033',
    kind: 'nova',
  });
  spawnParticles(state, hero.x, hero.y, 26, '#ff9033', 45, 130, 0.22, 0.55, 2, -12);

  const targets = [...state.enemies];
  for (const enemy of targets) {
    const dist = Math.hypot(enemy.x - hero.x, enemy.y - hero.y);
    if (dist <= radius + enemy.radius) {
      damageEnemy(state, enemy, 2.25, 170, hero.x, hero.y, true);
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

  hero.dashTimer = 0.17;
  hero.dashCooldown = hero.dashMaxCooldown;
  hero.invulnTimer = Math.max(hero.invulnTimer, 0.24);
  spawnParticles(state, hero.x, hero.y, 10, '#cbbba0', 16, 48, 0.15, 0.32, 2, 10);
  emit(state, 'dash');
}

function usePotion(state: GameState) {
  const hero = state.hero;
  if (hero.potions <= 0 || hero.hp >= hero.stats.maxHp) return;
  hero.potions -= 1;
  const heal = Math.round(hero.stats.maxHp * 0.45);
  hero.hp = Math.min(hero.stats.maxHp, hero.hp + heal);
  addFloatingText(state, hero.x, hero.y - 14, `+${heal} PV`, '#6ee787', false);
  spawnParticles(state, hero.x, hero.y, 14, '#e03e3e', 16, 54, 0.25, 0.6, 2, -25);
  emit(state, 'potion');
}

export function getNearestInteractable(
  state: GameState,
  maxRange = 36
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

  if (state.portalActive) {
    const d = Math.hypot(state.map.portalPos.x - hero.x, state.map.portalPos.y - hero.y);
    if (d < maxRange) {
      best = {
        kind: 'portal',
        id: 'portal',
        x: state.map.portalPos.x,
        y: state.map.portalPos.y,
        label: 'Nouvelle descente',
      };
    }
  }

  return best;
}

export function triggerInteract(state: GameState, targetWorld?: { x: number; y: number } | null): boolean {
  let target: NearbyInteractable | null = null;

  if (targetWorld) {
    // Allow direct click on a chest or dropped item if reasonably close to the hero
    for (const drop of state.drops) {
      if (drop.kind !== 'item') continue;
      if (
        Math.hypot(drop.x - targetWorld.x, drop.y - targetWorld.y) <= 18 &&
        Math.hypot(drop.x - state.hero.x, drop.y - state.hero.y) <= 58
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
          Math.hypot(chest.x - targetWorld.x, chest.y - targetWorld.y) <= 18 &&
          Math.hypot(chest.x - state.hero.x, chest.y - state.hero.y) <= 56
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
  }

  if (!target) {
    target = getNearestInteractable(state);
  }
  if (!target) return false;

  if (target.kind === 'portal') {
    startNewRun(state);
    return true;
  }

  if (target.kind === 'chest') {
    const chest = state.chests.find((c) => c.id === target!.id);
    if (!chest || chest.opened) return false;
    chest.opened = true;
    emit(state, 'chest_open');
    spawnParticles(state, chest.x, chest.y, 18, '#f2ca4b', 20, 72, 0.25, 0.65, 2, 30);

    const roll = rollChestDrop(state.level);
    spawnDrop(state, {
      id: nextEntityId('gold'),
      kind: 'gold',
      x: chest.x + (Math.random() - 0.5) * 20,
      y: chest.y + 12,
      amount: roll.gold,
      bobOffset: 0,
    });
    if (roll.dropPotion) {
      spawnDrop(state, {
        id: nextEntityId('pot'),
        kind: 'potion',
        x: chest.x - 10,
        y: chest.y + 14,
        bobOffset: 1.5,
      });
    }
    spawnDrop(state, {
      id: nextEntityId('drop'),
      kind: 'item',
      x: chest.x + 10,
      y: chest.y + 14,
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
    state.hero.y - 16,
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
  if (prev) {
    state.inventory.push(prev);
  }

  const prevMaxHp = state.hero.stats.maxHp;
  const newStats = computeHeroStats(state.level, state.equipment);
  state.hero.stats = newStats;
  const hpDelta = newStats.maxHp - prevMaxHp;
  if (hpDelta > 0) {
    state.hero.hp = Math.min(newStats.maxHp, state.hero.hp + hpDelta);
  } else {
    state.hero.hp = Math.min(newStats.maxHp, state.hero.hp);
  }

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

function updateEnemies(state: GameState, dt: number) {
  const hero = state.hero;

  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    if (e.hurtFlashTimer > 0) e.hurtFlashTimer = Math.max(0, e.hurtFlashTimer - dt);
    if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
    if (e.specialCooldown > 0) e.specialCooldown = Math.max(0, e.specialCooldown - dt);

    // Apply decaying knockback
    if (Math.abs(e.knockVx) > 1 || Math.abs(e.knockVy) > 1) {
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
    if (Math.abs(dx) > 1) e.facingX = dx >= 0 ? 1 : -1;

    if (e.kind === 'boss') {
      if (e.hp < e.maxHp * 0.5 && e.phase === 1) {
        e.phase = 2;
        addFloatingText(state, e.x, e.y - 20, 'ENRAGE !', '#ff6b35', true);
        spawnParticles(state, e.x, e.y, 24, '#ff6b35', 30, 100, 0.3, 0.7, 3, 0);
      }

      if (e.state === 'windup') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          // Execute boss melee lunge hit
          if (Math.hypot(hero.x - e.x, hero.y - e.y) <= 34 + hero.radius) {
            damageHero(state, e.attack * 1.15, e.x, e.y);
          }
          state.slashes.push({
            x: e.x,
            y: e.y,
            angle: Math.atan2(hero.y - e.y, hero.x - e.x),
            radius: 30,
            arc: 1.9,
            life: 0.2,
            maxLife: 0.2,
            color: '#ff5252',
            kind: 'cleave',
          });
          e.state = 'recover';
          e.stateTimer = 0.5;
          e.attackCooldown = e.phase === 2 ? 1.1 : 1.5;
        }
        continue;
      }

      if (e.state === 'recover') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'chase';
        continue;
      }

      // Boss special telegraphed AoE slam
      if (e.specialCooldown <= 0 && dist < 170) {
        e.specialCooldown = e.phase === 2 ? 3.2 : 4.4;
        state.telegraphs.push({
          id: nextEntityId('tel'),
          x: hero.x,
          y: hero.y,
          radius: e.phase === 2 ? 44 : 38,
          elapsed: 0,
          duration: e.phase === 2 ? 0.85 : 1.0,
          damage: e.attack * 1.45,
          kind: 'boss_slam',
        });
        // In phase 2, also drop a shockwave centered on boss
        if (e.phase === 2) {
          state.telegraphs.push({
            id: nextEntityId('tel'),
            x: e.x,
            y: e.y,
            radius: 52,
            elapsed: 0,
            duration: 1.1,
            damage: e.attack * 1.25,
            kind: 'boss_ring',
          });
        }
      }

      if (dist <= 28 && e.attackCooldown <= 0) {
        e.state = 'windup';
        e.stateTimer = 0.42;
      } else {
        const speed = e.phase === 2 ? e.moveSpeed * 1.28 : e.moveSpeed;
        const pos = resolveCircleTileCollision(
          state.map,
          e.x + dirX * speed * dt,
          e.y + dirY * speed * dt,
          e.radius
        );
        e.x = pos.x;
        e.y = pos.y;
        e.walkTime += dt * 7;
      }
      continue;
    }

    if (e.kind === 'cultist') {
      let mx = 0;
      let my = 0;
      if (dist < 62) {
        mx = -dirX;
        my = -dirY;
      } else if (dist > 118) {
        mx = dirX;
        my = dirY;
      } else {
        // Gentle strafe
        mx = -dirY * 0.4;
        my = dirX * 0.4;
      }
      const pos = resolveCircleTileCollision(
        state.map,
        e.x + mx * e.moveSpeed * dt,
        e.y + my * e.moveSpeed * dt,
        e.radius
      );
      e.x = pos.x;
      e.y = pos.y;
      e.walkTime += dt * 6;

      if (e.attackCooldown <= 0 && dist < 175) {
        e.attackCooldown = 2.0 + Math.random() * 0.8;
        const projSpeed = 108;
        state.projectiles.push({
          id: nextEntityId('proj'),
          from: 'enemy',
          x: e.x + dirX * 7,
          y: e.y + dirY * 7,
          vx: dirX * projSpeed,
          vy: dirY * projSpeed,
          radius: 3.5,
          damage: e.attack,
          life: 2.2,
          color: '#ff7d3b',
        });
      }
      continue;
    }

    // Skeleton melee AI
    if (e.state === 'windup') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        if (Math.hypot(hero.x - e.x, hero.y - e.y) <= 22 + hero.radius) {
          damageHero(state, e.attack, e.x, e.y);
        }
        e.state = 'recover';
        e.stateTimer = 0.35;
        e.attackCooldown = 0.95;
      }
      continue;
    }

    if (e.state === 'recover') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'chase';
      continue;
    }

    if (dist <= 18 && e.attackCooldown <= 0) {
      e.state = 'windup';
      e.stateTimer = 0.3;
    } else {
      const pos = resolveCircleTileCollision(
        state.map,
        e.x + dirX * e.moveSpeed * dt,
        e.y + dirY * e.moveSpeed * dt,
        e.radius
      );
      e.x = pos.x;
      e.y = pos.y;
      e.walkTime += dt * 8;
    }
  }

  // Soft separation so enemies don't stack identically
  for (let i = 0; i < state.enemies.length; i++) {
    for (let j = i + 1; j < state.enemies.length; j++) {
      const a = state.enemies[i];
      const b = state.enemies[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = a.radius + b.radius + 1;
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

  // Ambient visual updates always tick gently on title / victory too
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

  // Subtle floating torch ember particles
  if (Math.random() < dt * 9) {
    const torch = state.map.torches[Math.floor(Math.random() * state.map.torches.length)];
    state.particles.push({
      x: torch.x + (Math.random() - 0.5) * 4,
      y: torch.y - 3,
      vx: (Math.random() - 0.5) * 10,
      vy: -14 - Math.random() * 14,
      size: 1.5,
      color: Math.random() < 0.5 ? '#ff9b38' : '#ffd25a',
      life: 0.55 + Math.random() * 0.4,
      maxLife: 0.95,
      gravity: -8,
    });
  }

  // Allow free roaming & looting after victory!
  if (state.mode !== 'playing' && state.mode !== 'victory') {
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

  // Hero timers
  if (hero.attackCooldown > 0) hero.attackCooldown = Math.max(0, hero.attackCooldown - dt);
  if (hero.attackAnimTimer > 0) hero.attackAnimTimer = Math.max(0, hero.attackAnimTimer - dt);
  if (hero.skillCooldown > 0) hero.skillCooldown = Math.max(0, hero.skillCooldown - dt);
  if (hero.dashCooldown > 0) hero.dashCooldown = Math.max(0, hero.dashCooldown - dt);
  if (hero.invulnTimer > 0) hero.invulnTimer = Math.max(0, hero.invulnTimer - dt);
  if (hero.hurtFlashTimer > 0) hero.hurtFlashTimer = Math.max(0, hero.hurtFlashTimer - dt);

  // Passive slow Cendre regen
  hero.resource = Math.min(hero.maxResource, hero.resource + dt * 5);

  // Hero movement or dash
  if (hero.dashTimer > 0) {
    hero.dashTimer = Math.max(0, hero.dashTimer - dt);
    const dashSpeed = 240;
    const next = resolveCircleTileCollision(
      state.map,
      hero.x + hero.dashDirX * dashSpeed * dt,
      hero.y + hero.dashDirY * dashSpeed * dt,
      hero.radius
    );
    hero.x = next.x;
    hero.y = next.y;
    if (Math.random() < 0.75) {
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
      hero.walkTime += dt * 9 * Math.min(1, moveMag);
      if (!input.aimActive && Math.abs(mx) > 0.15) {
        hero.facingX = mx >= 0 ? 1 : -1;
      }
    }
  }

  // Aim direction: mouse cursor if active, else auto-aim nearest enemy, else movement direction
  if (input.aimActive) {
    const dx = input.aimWorldX - hero.x;
    const dy = input.aimWorldY - hero.y;
    if (Math.hypot(dx, dy) > 2) {
      hero.aimAngle = Math.atan2(dy, dx);
      hero.facingX = dx >= 0 ? 1 : -1;
    }
  } else {
    const nearest = findNearestEnemy(state.enemies, hero.x, hero.y, 110);
    if (nearest && (input.attackHeld || Math.hypot(input.moveX, input.moveY) < 0.15)) {
      hero.aimAngle = Math.atan2(nearest.y - hero.y, nearest.x - hero.x);
      hero.facingX = nearest.x >= hero.x ? 1 : -1;
    } else if (Math.hypot(input.moveX, input.moveY) > 0.15) {
      hero.aimAngle = Math.atan2(input.moveY, input.moveX);
    }
  }

  // Hero actions
  if (input.dashPressed) performDash(state, input.moveX, input.moveY);
  if (input.potionPressed) usePotion(state);
  if (input.skillPressed) performSkillNova(state);
  if (input.attackHeld && hero.attackCooldown <= 0 && hero.dashTimer <= 0) {
    performBasicAttack(state);
  }
  if (input.interactPressed || input.interactTargetWorld) {
    triggerInteract(state, input.interactTargetWorld);
  }

  // Auto-pickup gold and potions
  for (let i = state.drops.length - 1; i >= 0; i--) {
    const d = state.drops[i];
    const dist = Math.hypot(d.x - hero.x, d.y - hero.y);
    if (d.kind === 'gold' && dist <= 20) {
      state.gold += d.amount;
      state.runSummary.goldEarned += d.amount;
      addFloatingText(state, d.x, d.y - 8, `+${d.amount} or`, '#f2ca4b', false);
      state.drops.splice(i, 1);
      emit(state, 'gold');
      emit(state, 'save_needed');
    } else if (d.kind === 'potion' && dist <= 20 && hero.potions < hero.maxPotions) {
      hero.potions += 1;
      addFloatingText(state, d.x, d.y - 8, '+1 Fiole', '#ff6b6b', false);
      state.drops.splice(i, 1);
      emit(state, 'pickup');
    }
  }

  // Update telegraphs
  for (let i = state.telegraphs.length - 1; i >= 0; i--) {
    const tel = state.telegraphs[i];
    tel.elapsed += dt;
    if (tel.elapsed >= tel.duration) {
      // Trigger slam explosion
      spawnParticles(state, tel.x, tel.y, 28, '#ff6b35', 35, 115, 0.25, 0.55, 3, 25);
      triggerShake(state, 4.5, 0.22);
      emit(state, 'boss_slam');
      if (Math.hypot(hero.x - tel.x, hero.y - tel.y) <= tel.radius + hero.radius * 0.4) {
        damageHero(state, tel.damage, tel.x, tel.y);
      }
      state.telegraphs.splice(i, 1);
    }
  }

  // Update projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const proj = state.projectiles[i];
    proj.life -= dt;
    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;

    if (proj.life <= 0 || isPointSolid(state.map, proj.x, proj.y)) {
      spawnParticles(state, proj.x, proj.y, 5, proj.color, 12, 42, 0.12, 0.28, 1.5, 10);
      state.projectiles.splice(i, 1);
      continue;
    }

    if (proj.from === 'enemy') {
      if (Math.hypot(proj.x - hero.x, proj.y - hero.y) <= proj.radius + hero.radius) {
        damageHero(state, proj.damage, proj.x, proj.y);
        state.projectiles.splice(i, 1);
      }
    }
  }

  // Update enemies & wave progression
  if (state.mode === 'playing') {
    updateEnemies(state, dt);

    if (state.enemies.length === 0 && state.wave < state.totalWaves) {
      if (state.waveClearDelay <= 0) {
        state.waveClearDelay = 1.6;
        showToast(state, `Vague ${state.wave} repoussée !`, 1.5);
      } else {
        state.waveClearDelay -= dt;
        if (state.waveClearDelay <= 0) {
          spawnWave(state, state.wave + 1);
        }
      }
    }
  }
}
