import { describe, expect, it } from 'vitest';
import { createDefaultSaveData, createGameState, equipItem } from '../engine';
import { calculateDamage, compareItems, computeHeroStats, WEAPON_PROFILES, xpForNextLevel } from '../stats';
import type { Equipment, Item } from '../types';

describe('stats, classes, weapons & enchantments math', () => {
  it('scales XP requirement monotonically with level', () => {
    expect(xpForNextLevel(2)).toBeGreaterThan(xpForNextLevel(1));
    expect(xpForNextLevel(5)).toBeGreaterThan(xpForNextLevel(4));
  });

  it('gives knight higher HP/DEF and archer higher crit/speed', () => {
    const empty: Equipment = { weapon: null, offhand: null, armor: null, ring: null };
    const knight = computeHeroStats(1, empty, 'knight');
    const archer = computeHeroStats(1, empty, 'archer');
    expect(knight.maxHp).toBeGreaterThan(archer.maxHp);
    expect(knight.defense).toBeGreaterThan(archer.defense);
    expect(archer.critChance).toBeGreaterThan(knight.critChance);
    expect(archer.moveSpeed).toBeGreaterThan(knight.moveSpeed);
  });

  it('defines all 6 weapon profiles with melee/ranged flags', () => {
    expect(WEAPON_PROFILES.sword.ranged).toBe(false);
    expect(WEAPON_PROFILES.axe.ranged).toBe(false);
    expect(WEAPON_PROFILES.daggers.ranged).toBe(false);
    expect(WEAPON_PROFILES.mace.ranged).toBe(false);
    expect(WEAPON_PROFILES.bow.ranged).toBe(true);
    expect(WEAPON_PROFILES.crossbow.ranged).toBe(true);
    expect(WEAPON_PROFILES.daggers.cooldown).toBeLessThan(WEAPON_PROFILES.axe.cooldown);
  });

  it('applies armor, Protection reduction, and Shield Block mitigation', () => {
    const base = calculateDamage({
      attackerAttack: 20,
      defenderDefense: 0,
      critChance: 0,
      rng: () => 0.5,
    });
    const prot = calculateDamage({
      attackerAttack: 20,
      defenderDefense: 0,
      damageReduction: 0.25,
      critChance: 0,
      rng: () => 0.5,
    });
    const blocked = calculateDamage({
      attackerAttack: 20,
      defenderDefense: 0,
      blockChance: 1.0,
      critChance: 0,
      rng: () => 0.5,
    });
    expect(base.amount).toBe(20);
    expect(prot.amount).toBe(15);
    expect(blocked.blocked).toBe(true);
    expect(blocked.amount).toBe(7);
  });

  it('applies Sharpness/Power/Aegis/Swiftness/Fortune enchantments to hero stats', () => {
    const eq: Equipment = {
      weapon: {
        id: 'w1',
        name: 'Épée test',
        slot: 'weapon',
        weaponType: 'sword',
        rarity: 'rare',
        level: 2,
        bonuses: { attack: 10, defense: 0, maxHp: 0, critChance: 0 },
        enchantments: [{ id: 'sharpness', level: 2 }, { id: 'looting', level: 1 }],
        sellValue: 50,
      },
      offhand: {
        id: 's1',
        name: 'Bouclier test',
        slot: 'offhand',
        offhandType: 'shield',
        rarity: 'magic',
        level: 2,
        bonuses: { attack: 0, defense: 4, maxHp: 20, critChance: 0, blockChance: 0.15 },
        enchantments: [{ id: 'aegis', level: 2 }],
        sellValue: 40,
      },
      armor: {
        id: 'a1',
        name: 'Armure test',
        slot: 'armor',
        rarity: 'magic',
        level: 2,
        bonuses: { attack: 0, defense: 5, maxHp: 30, critChance: 0 },
        enchantments: [{ id: 'protection', level: 2 }, { id: 'swiftness', level: 1 }],
        sellValue: 45,
      },
      ring: {
        id: 'r1',
        name: 'Anneau test',
        slot: 'ring',
        rarity: 'magic',
        level: 2,
        bonuses: { attack: 0, defense: 0, maxHp: 0, critChance: 0.05 },
        enchantments: [{ id: 'fortune', level: 2 }],
        sellValue: 30,
      },
    };

    const stats = computeHeroStats(1, eq, 'knight');
    expect(stats.attack).toBe(Math.round((13 + 10) * 1.3));
    expect(stats.blockChance).toBeCloseTo(0.31, 3);
    expect(stats.damageReduction).toBeCloseTo(0.12, 3);
    expect(stats.lootingBonus).toBeCloseTo(0.85, 3);
    expect(stats.moveSpeed).toBeGreaterThan(162);
  });

  it('computes comparison deltas including blockChance and attackSpeed', () => {
    const a: Item = {
      id: 'a', name: 'A', slot: 'offhand', offhandType: 'shield', rarity: 'common', level: 1,
      bonuses: { attack: 0, defense: 2, maxHp: 10, critChance: 0, blockChance: 0.14 },
      enchantments: [], sellValue: 10,
    };
    const b: Item = {
      id: 'b', name: 'B', slot: 'offhand', offhandType: 'shield', rarity: 'rare', level: 2,
      bonuses: { attack: 0, defense: 6, maxHp: 25, critChance: 0, blockChance: 0.24 },
      enchantments: [], sellValue: 30,
    };
    const d = compareItems(b, a);
    expect(d.defense).toBe(4);
    expect(d.maxHp).toBe(15);
    expect(d.blockChance).toBeCloseTo(0.1, 3);
  });

  it('recalculates stats and swaps old item into bag on equipItem', () => {
    const state = createGameState(createDefaultSaveData('knight'));
    const oldWeapon = state.equipment.weapon!;
    const axe: Item = {
      id: 'axe_1', name: 'Fendoir', slot: 'weapon', weaponType: 'axe', rarity: 'rare', level: 2,
      bonuses: { attack: 16, defense: 0, maxHp: 20, critChance: 0.05 },
      enchantments: [], sellValue: 50,
    };
    state.inventory.push(axe);
    expect(equipItem(state, axe.id)).toBe(true);
    expect(state.equipment.weapon?.id).toBe('axe_1');
    expect(state.inventory.some((i) => i.id === oldWeapon.id)).toBe(true);
  });
});
