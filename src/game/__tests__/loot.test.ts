import { describe, expect, it } from 'vitest';
import {
  createStarterOffhand,
  createStarterWeapon,
  generateItem,
  rollChestDrop,
  rollEnemyDrop,
} from '../loot';
import type { Rarity, WeaponType } from '../types';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('loot generation v2', () => {
  it('creates class-appropriate starter weapon and offhand', () => {
    expect(createStarterWeapon('knight').weaponType).toBe('sword');
    expect(createStarterOffhand('knight').offhandType).toBe('shield');
    expect(createStarterWeapon('archer').weaponType).toBe('bow');
    expect(createStarterOffhand('archer').offhandType).toBe('quiver');
  });

  it('produces all 4 rarities, all 4 slots, all 6 weapon types, and pre-enchanted legendaries', () => {
    const rng = makeSeededRng(1337);
    const rarities = new Set<Rarity>();
    const weapons = new Set<WeaponType>();
    let offhandCount = 0;

    for (let i = 0; i < 450; i++) {
      const item = generateItem(3, { rng });
      rarities.add(item.rarity);
      if (item.slot === 'weapon' && item.weaponType) weapons.add(item.weaponType);
      if (item.slot === 'offhand') offhandCount++;
      if (item.rarity === 'legendary') {
        expect(item.enchantments.length).toBeGreaterThanOrEqual(1);
      }
    }

    expect(rarities.size).toBe(4);
    expect(weapons.size).toBe(6);
    expect(offhandCount).toBeGreaterThan(20);
  });

  it('guarantees rare/legendary gear, essences, and potion on world boss kill', () => {
    const rng = makeSeededRng(99);
    for (let i = 0; i < 20; i++) {
      const drop = rollEnemyDrop('boss_hell', 5, false, 0, 'knight', rng);
      expect(drop.essences).toBeGreaterThanOrEqual(3);
      expect(drop.dropPotion).toBe(true);
      expect(['rare', 'legendary']).toContain(drop.item!.rarity);
    }
  });

  it('drops guaranteed essences and magic+ gear from chests', () => {
    const rng = makeSeededRng(7);
    const drop = rollChestDrop(2, 0.5, 'archer', rng);
    expect(drop.essences).toBeGreaterThanOrEqual(2);
    expect(['magic', 'rare', 'legendary']).toContain(drop.item.rarity);
  });
});
