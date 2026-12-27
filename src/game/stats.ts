import { getTotalEnchantLevel } from './enchantments';
import type { Equipment, HeroClass, HeroStats, Item, ItemBonuses, WeaponType } from './types';

export interface WeaponProfile {
  type: WeaponType;
  ranged: boolean;
  cooldown: number; // base seconds between attacks
  range: number; // world px (melee cleave range or projectile life distance)
  halfArc: number; // radians for melee
  damageMult: number;
  knockback: number;
  bonusCrit: number;
  projSpeed: number;
  innatePierce: number;
  stunChance: number;
  label: string;
}

export const WEAPON_PROFILES: Record<WeaponType, WeaponProfile> = {
  sword: {
    type: 'sword',
    ranged: false,
    cooldown: 0.36,
    range: 64,
    halfArc: 1.05,
    damageMult: 1.0,
    knockback: 185,
    bonusCrit: 0,
    projSpeed: 0,
    innatePierce: 0,
    stunChance: 0,
    label: 'Équilibrée',
  },
  axe: {
    type: 'axe',
    ranged: false,
    cooldown: 0.5,
    range: 68,
    halfArc: 1.28,
    damageMult: 1.38,
    knockback: 235,
    bonusCrit: 0.04,
    projSpeed: 0,
    innatePierce: 0,
    stunChance: 0,
    label: 'Lourde & large',
  },
  daggers: {
    type: 'daggers',
    ranged: false,
    cooldown: 0.22,
    range: 52,
    halfArc: 0.9,
    damageMult: 0.72,
    knockback: 110,
    bonusCrit: 0.14,
    projSpeed: 0,
    innatePierce: 0,
    stunChance: 0,
    label: 'Rapide & critique',
  },
  mace: {
    type: 'mace',
    ranged: false,
    cooldown: 0.48,
    range: 62,
    halfArc: 1.08,
    damageMult: 1.22,
    knockback: 250,
    bonusCrit: 0.02,
    projSpeed: 0,
    innatePierce: 0,
    stunChance: 0.22,
    label: 'Étourdit',
  },
  bow: {
    type: 'bow',
    ranged: true,
    cooldown: 0.34,
    range: 360,
    halfArc: 0,
    damageMult: 0.96,
    knockback: 95,
    bonusCrit: 0.06,
    projSpeed: 390,
    innatePierce: 0,
    stunChance: 0,
    label: 'Flèches rapides',
  },
  crossbow: {
    type: 'crossbow',
    ranged: true,
    cooldown: 0.56,
    range: 420,
    halfArc: 0,
    damageMult: 1.52,
    knockback: 165,
    bonusCrit: 0.08,
    projSpeed: 480,
    innatePierce: 1,
    stunChance: 0,
    label: 'Perce-armure',
  },
};

export function xpForNextLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.round(65 * Math.pow(1.36, safeLevel - 1));
}

export function sumEquipmentBonuses(equipment: Equipment): Required<ItemBonuses> {
  const total: Required<ItemBonuses> = {
    attack: 0,
    defense: 0,
    maxHp: 0,
    critChance: 0,
    blockChance: 0,
    attackSpeed: 0,
  };

  for (const slot of ['weapon', 'offhand', 'armor', 'ring'] as const) {
    const item = equipment[slot];
    if (!item) continue;
    total.attack += item.bonuses.attack;
    total.defense += item.bonuses.defense;
    total.maxHp += item.bonuses.maxHp;
    total.critChance += item.bonuses.critChance;
    total.blockChance += item.bonuses.blockChance ?? 0;
    total.attackSpeed += item.bonuses.attackSpeed ?? 0;
  }

  return total;
}

export function computeHeroStats(
  level: number,
  equipment: Equipment,
  heroClass: HeroClass = 'knight'
): HeroStats {
  const safeLevel = Math.max(1, Math.floor(level));
  const gear = sumEquipmentBonuses(equipment);

  const isArcher = heroClass === 'archer';
  const weaponType = equipment.weapon?.weaponType ?? (isArcher ? 'bow' : 'sword');
  const profile = WEAPON_PROFILES[weaponType];

  // Enchantment levels aggregated across all 4 slots
  const sharpnessLvl = getTotalEnchantLevel(equipment, 'sharpness');
  const powerLvl = getTotalEnchantLevel(equipment, 'power');
  const protectionLvl = getTotalEnchantLevel(equipment, 'protection');
  const aegisLvl = getTotalEnchantLevel(equipment, 'aegis');
  const swiftnessLvl = getTotalEnchantLevel(equipment, 'swiftness');
  const vampirismLvl = getTotalEnchantLevel(equipment, 'vampirism');
  const lootingLvl = getTotalEnchantLevel(equipment, 'looting');
  const fortuneLvl = getTotalEnchantLevel(equipment, 'fortune');
  const thornsLvl = getTotalEnchantLevel(equipment, 'thorns');

  const baseMaxHp = isArcher ? 98 + (safeLevel - 1) * 16 : 128 + (safeLevel - 1) * 20;
  const baseAtk = isArcher ? 13 + (safeLevel - 1) * 3.4 : 13 + (safeLevel - 1) * 3.1;
  const baseDef = isArcher ? 3 + (safeLevel - 1) * 1.3 : 5 + (safeLevel - 1) * 1.7;
  const baseCrit = isArcher ? 0.16 : 0.1;
  const baseSpeed = isArcher ? 182 : 162;

  const damageMultEnchant = profile.ranged
    ? 1 + powerLvl * 0.16
    : 1 + sharpnessLvl * 0.15;

  const rawCrit = baseCrit + (safeLevel - 1) * 0.008 + gear.critChance + profile.bonusCrit;
  const critChance = Math.min(0.75, Math.max(0.05, Number(rawCrit.toFixed(4))));

  const hasShield = equipment.offhand?.offhandType === 'shield';
  const blockChance = Math.min(
    0.6,
    Number(((hasShield ? gear.blockChance : 0) + aegisLvl * 0.08).toFixed(4))
  );

  const damageReduction = Math.min(0.45, Number((protectionLvl * 0.06).toFixed(4)));
  const attackSpeedMult = Math.max(0.7, Math.min(2.0, Number((1 + gear.attackSpeed).toFixed(3))));
  const lifesteal = Math.min(0.18, Number((vampirismLvl * 0.04).toFixed(3)));
  const lootingBonus = Number((lootingLvl * 0.25 + fortuneLvl * 0.3).toFixed(3));
  const moveSpeed = Math.round(baseSpeed * (1 + swiftnessLvl * 0.09));
  const dashCooldownMult = Math.max(0.55, Number((1 - swiftnessLvl * 0.12).toFixed(3)));

  return {
    maxHp: Math.max(40, Math.round(baseMaxHp + gear.maxHp)),
    attack: Math.max(4, Math.round((baseAtk + gear.attack) * damageMultEnchant)),
    defense: Math.max(0, Math.round(baseDef + gear.defense)),
    critChance,
    critMultiplier: isArcher ? 1.85 : 1.75,
    blockChance,
    damageReduction,
    attackSpeedMult,
    lifesteal,
    lootingBonus,
    thornsReflect: thornsLvl,
    moveSpeed,
    dashCooldownMult,
  };
}

export interface DamageInput {
  attackerAttack: number;
  defenderDefense: number;
  critChance?: number;
  critMultiplier?: number;
  damageMultiplier?: number;
  damageReduction?: number;
  blockChance?: number;
  rng?: () => number;
}

export interface DamageResult {
  amount: number;
  isCrit: boolean;
  blocked: boolean;
}

export function calculateDamage({
  attackerAttack,
  defenderDefense,
  critChance = 0,
  critMultiplier = 1.75,
  damageMultiplier = 1,
  damageReduction = 0,
  blockChance = 0,
  rng = Math.random,
}: DamageInput): DamageResult {
  const clampedDef = Math.max(0, defenderDefense);
  const mitigation = 25 / (25 + clampedDef);
  const variance = 0.9 + rng() * 0.2;
  const isCrit = critChance > 0 && rng() < critChance;
  const critFactor = isCrit ? critMultiplier : 1;
  const blocked = blockChance > 0 && rng() < blockChance;
  const blockFactor = blocked ? 0.35 : 1;
  const drFactor = Math.max(0.3, 1 - damageReduction);

  const raw =
    attackerAttack *
    damageMultiplier *
    mitigation *
    variance *
    critFactor *
    drFactor *
    blockFactor;

  return {
    amount: Math.max(1, Math.round(raw)),
    isCrit,
    blocked,
  };
}

export function compareItems(candidate: Item, current: Item | null): Required<ItemBonuses> {
  const base: Required<ItemBonuses> = current
    ? {
        attack: current.bonuses.attack,
        defense: current.bonuses.defense,
        maxHp: current.bonuses.maxHp,
        critChance: current.bonuses.critChance,
        blockChance: current.bonuses.blockChance ?? 0,
        attackSpeed: current.bonuses.attackSpeed ?? 0,
      }
    : {
        attack: 0,
        defense: 0,
        maxHp: 0,
        critChance: 0,
        blockChance: 0,
        attackSpeed: 0,
      };

  return {
    attack: candidate.bonuses.attack - base.attack,
    defense: candidate.bonuses.defense - base.defense,
    maxHp: candidate.bonuses.maxHp - base.maxHp,
    critChance: Number((candidate.bonuses.critChance - base.critChance).toFixed(4)),
    blockChance: Number(((candidate.bonuses.blockChance ?? 0) - base.blockChance).toFixed(4)),
    attackSpeed: Number(((candidate.bonuses.attackSpeed ?? 0) - base.attackSpeed).toFixed(4)),
  };
}

export function formatCritPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
