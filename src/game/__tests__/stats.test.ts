import { describe, expect, it } from 'vitest';
import { createDefaultSaveData, createGameState, equipItem } from '../engine';
import {
  calculateDamage,
  compareItems,
  computeHeroStats,
  xpForNextLevel,
} from '../stats';
import type { Equipment, Item } from '../types';

describe('stats & combat math', () => {
  it('scales XP requirement monotonically with level', () => {
    expect(xpForNextLevel(1)).toBe(60);
    expect(xpForNextLevel(2)).toBeGreaterThan(xpForNextLevel(1));
    expect(xpForNextLevel(5)).toBeGreaterThan(xpForNextLevel(4));
  });

  it('reduces damage smoothly with higher defense and never drops below 1', () => {
    const lowDef = calculateDamage({
      attackerAttack: 20,
      defenderDefense: 0,
      critChance: 0,
      rng: () => 0.5, // neutral variance = 1.0
    });
    const highDef = calculateDamage({
      attackerAttack: 20,
      defenderDefense: 25, // 50% mitigation
      critChance: 0,
      rng: () => 0.5,
    });
    const tiny = calculateDamage({
      attackerAttack: 1,
      defenderDefense: 500,
      critChance: 0,
      rng: () => 0,
    });

    expect(lowDef.amount).toBe(20);
    expect(highDef.amount).toBe(10);
    expect(tiny.amount).toBeGreaterThanOrEqual(1);
    expect(highDef.isCrit).toBe(false);
  });

  it('applies critical hit multiplier when roll succeeds', () => {
    const hit = calculateDamage({
      attackerAttack: 20,
      defenderDefense: 0,
      critChance: 0.5,
      critMultiplier: 1.75,
      rng: () => 0.25, // variance 0.95 and crit roll 0.25 < 0.5
    });
    expect(hit.isCrit).toBe(true);
    expect(hit.amount).toBe(Math.round(20 * 0.95 * 1.75));
  });

  it('aggregates equipment bonuses and clamps crit chance to [5%, 70%]', () => {
    const eq: Equipment = {
      weapon: {
        id: 'w1',
        name: 'Lame de test',
        slot: 'weapon',
        rarity: 'legendary',
        level: 3,
        bonuses: { attack: 15, defense: 0, maxHp: 20, critChance: 0.9 },
        sellValue: 100,
      },
      armor: {
        id: 'a1',
        name: 'Cuirasse de test',
        slot: 'armor',
        rarity: 'rare',
        level: 3,
        bonuses: { attack: 0, defense: 10, maxHp: 40, critChance: 0 },
        sellValue: 80,
      },
      ring: null,
    };

    const stats = computeHeroStats(1, eq);
    expect(stats.attack).toBe(12 + 15);
    expect(stats.defense).toBe(4 + 10);
    expect(stats.maxHp).toBe(110 + 60);
    expect(stats.critChance).toBe(0.7);
  });

  it('computes accurate deltas between candidate and equipped items', () => {
    const current: Item = {
      id: 'cur',
      name: 'Épée rouillée',
      slot: 'weapon',
      rarity: 'common',
      level: 1,
      bonuses: { attack: 4, defense: 0, maxHp: 0, critChance: 0 },
      sellValue: 8,
    };
    const next: Item = {
      id: 'next',
      name: 'Lame de Braise',
      slot: 'weapon',
      rarity: 'rare',
      level: 2,
      bonuses: { attack: 11, defense: 0, maxHp: 12, critChance: 0.05 },
      sellValue: 40,
    };

    const delta = compareItems(next, current);
    expect(delta).toEqual({ attack: 7, defense: 0, maxHp: 12, critChance: 0.05 });
  });

  it('recalculates hero stats and swaps old item into bag on equipItem', () => {
    const state = createGameState(createDefaultSaveData());
    const oldWeapon = state.equipment.weapon!;
    const upgraded: Item = {
      id: 'upg_1',
      name: 'Cendrelame',
      slot: 'weapon',
      rarity: 'legendary',
      level: 2,
      bonuses: { attack: 18, defense: 2, maxHp: 30, critChance: 0.08 },
      sellValue: 120,
    };
    state.inventory.push(upgraded);
    const prevAtk = state.hero.stats.attack;
    const prevMaxHp = state.hero.stats.maxHp;

    const ok = equipItem(state, upgraded.id);
    expect(ok).toBe(true);
    expect(state.equipment.weapon?.id).toBe('upg_1');
    expect(state.inventory.some((i) => i.id === oldWeapon.id)).toBe(true);
    expect(state.hero.stats.attack).toBe(prevAtk + (18 - oldWeapon.bonuses.attack));
    expect(state.hero.stats.maxHp).toBe(prevMaxHp + 30);
    expect(state.hero.hp).toBe(state.hero.stats.maxHp);
  });
});
