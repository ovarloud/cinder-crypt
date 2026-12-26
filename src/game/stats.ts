import type { Equipment, HeroStats, Item, ItemBonuses } from './types';

export function xpForNextLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.round(60 * Math.pow(1.38, safeLevel - 1));
}

export function sumEquipmentBonuses(equipment: Equipment): ItemBonuses {
  const total: ItemBonuses = {
    attack: 0,
    defense: 0,
    maxHp: 0,
    critChance: 0,
  };

  for (const slot of ['weapon', 'armor', 'ring'] as const) {
    const item = equipment[slot];
    if (!item) continue;
    total.attack += item.bonuses.attack;
    total.defense += item.bonuses.defense;
    total.maxHp += item.bonuses.maxHp;
    total.critChance += item.bonuses.critChance;
  }

  return total;
}

export function computeHeroStats(level: number, equipment: Equipment): HeroStats {
  const safeLevel = Math.max(1, Math.floor(level));
  const gear = sumEquipmentBonuses(equipment);

  const rawCrit = 0.1 + (safeLevel - 1) * 0.008 + gear.critChance;
  const critChance = Math.min(0.7, Math.max(0.05, Number(rawCrit.toFixed(4))));

  return {
    maxHp: Math.max(40, Math.round(110 + (safeLevel - 1) * 18 + gear.maxHp)),
    attack: Math.max(4, Math.round(12 + (safeLevel - 1) * 3 + gear.attack)),
    defense: Math.max(0, Math.round(4 + (safeLevel - 1) * 1.5 + gear.defense)),
    critChance,
    critMultiplier: 1.75,
    moveSpeed: 84,
  };
}

export interface DamageInput {
  attackerAttack: number;
  defenderDefense: number;
  critChance?: number;
  critMultiplier?: number;
  damageMultiplier?: number;
  rng?: () => number;
}

export interface DamageResult {
  amount: number;
  isCrit: boolean;
}

export function calculateDamage({
  attackerAttack,
  defenderDefense,
  critChance = 0,
  critMultiplier = 1.75,
  damageMultiplier = 1,
  rng = Math.random,
}: DamageInput): DamageResult {
  const clampedDef = Math.max(0, defenderDefense);
  const mitigation = 25 / (25 + clampedDef);
  const variance = 0.9 + rng() * 0.2;
  const isCrit = critChance > 0 && rng() < critChance;
  const critFactor = isCrit ? critMultiplier : 1;

  const raw = attackerAttack * damageMultiplier * mitigation * variance * critFactor;
  return {
    amount: Math.max(1, Math.round(raw)),
    isCrit,
  };
}

export function compareItems(candidate: Item, current: Item | null): ItemBonuses {
  const base: ItemBonuses = current
    ? current.bonuses
    : { attack: 0, defense: 0, maxHp: 0, critChance: 0 };

  return {
    attack: candidate.bonuses.attack - base.attack,
    defense: candidate.bonuses.defense - base.defense,
    maxHp: candidate.bonuses.maxHp - base.maxHp,
    critChance: Number((candidate.bonuses.critChance - base.critChance).toFixed(4)),
  };
}

export function formatCritPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
