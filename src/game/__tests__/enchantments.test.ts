import { describe, expect, it } from 'vitest';
import {
  applyEnchantmentToItem,
  canApplyEnchantment,
  generateEnchantOffers,
  getEligibleEnchantments,
} from '../enchantments';
import { createDefaultSaveData, createGameState, enchantItemInState } from '../engine';
import type { Item } from '../types';

const sword: Item = {
  id: 'sw_1', name: 'Épée test', slot: 'weapon', weaponType: 'sword', rarity: 'rare', level: 2,
  bonuses: { attack: 8, defense: 0, maxHp: 0, critChance: 0 }, enchantments: [], sellValue: 20,
};
const bow: Item = {
  id: 'bw_1', name: 'Arc test', slot: 'weapon', weaponType: 'bow', rarity: 'rare', level: 2,
  bonuses: { attack: 8, defense: 0, maxHp: 0, critChance: 0 }, enchantments: [], sellValue: 20,
};
const shield: Item = {
  id: 'sh_1', name: 'Écu test', slot: 'offhand', offhandType: 'shield', rarity: 'common', level: 1,
  bonuses: { attack: 0, defense: 2, maxHp: 10, critChance: 0, blockChance: 0.14 }, enchantments: [], sellValue: 10,
};

describe('Minecraft-style enchantments', () => {
  it('filters eligibility properly for melee, ranged, and shields', () => {
    const sw = getEligibleEnchantments(sword);
    expect(sw).toContain('sharpness');
    expect(sw).toContain('fire_aspect');
    expect(sw).not.toContain('multishot');
    expect(sw).not.toContain('aegis');

    const bw = getEligibleEnchantments(bow);
    expect(bw).toContain('power');
    expect(bw).toContain('multishot');
    expect(bw).toContain('piercing');
    expect(bw).not.toContain('sharpness');

    const sh = getEligibleEnchantments(shield);
    expect(sh).toContain('aegis');
    expect(sh).toContain('protection');
    expect(sh).toContain('thorns');
  });

  it('generates 3 deterministic rune tiers for the same item and seed', () => {
    const o1 = generateEnchantOffers(sword, 42);
    const o2 = generateEnchantOffers(sword, 42);
    expect(o1).toHaveLength(3);
    expect(o1).toEqual(o2);
    expect(o1[0].tier).toBe(1);
    expect(o1[2].tier).toBe(3);
    expect(o1[2].essenceCost).toBeGreaterThan(o1[0].essenceCost);
  });

  it('enforces max enchant slots and supports upgrading existing levels', () => {
    expect(canApplyEnchantment(shield, 'aegis', 1).ok).toBe(true);
    const ench1 = applyEnchantmentToItem(shield, 'aegis', 1);
    expect(ench1.enchantments).toEqual([{ id: 'aegis', level: 1 }]);
    // Common item cap is 1 distinct enchant, so a DIFFERENT enchant is rejected
    expect(canApplyEnchantment(ench1, 'thorns', 1).ok).toBe(false);
    // Upgrading the EXISTING enchant is allowed
    expect(canApplyEnchantment(ench1, 'aegis', 2).ok).toBe(true);
    const ench2 = applyEnchantmentToItem(ench1, 'aegis', 2);
    expect(ench2.enchantments).toEqual([{ id: 'aegis', level: 2 }]);
  });

  it('deducts gold and essences and updates hero stats when enchanting equipped gear', () => {
    const state = createGameState(createDefaultSaveData('knight'));
    state.gold = 200;
    state.essences = 10;
    const weaponId = state.equipment.weapon!.id;
    const res = enchantItemInState(state, weaponId, 0);
    expect(res.ok).toBe(true);
    expect(state.equipment.weapon!.enchantments.length).toBe(1);
    expect(state.gold).toBeLessThan(200);
    expect(state.essences).toBeLessThan(10);
  });
});
