import { describe, expect, it } from 'vitest';
import {
  createStarterWeapon,
  generateItem,
  rollChestDrop,
  rollEnemyDrop,
} from '../loot';
import type { Rarity } from '../types';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('loot generation', () => {
  it('creates a valid starter weapon', () => {
    const w = createStarterWeapon();
    expect(w.slot).toBe('weapon');
    expect(w.rarity).toBe('common');
    expect(w.bonuses.attack).toBeGreaterThan(0);
    expect(w.sellValue).toBeGreaterThan(0);
  });

  it('produces all four rarities across seeded rolls', () => {
    const rng = makeSeededRng(42);
    const seen = new Set<Rarity>();
    for (let i = 0; i < 200; i++) {
      const item = generateItem(2, { rng });
      seen.add(item.rarity);
      expect(['weapon', 'armor', 'ring']).toContain(item.slot);
      expect(item.name.length).toBeGreaterThan(0);
      expect(item.sellValue).toBeGreaterThan(0);
      const totalBonus =
        item.bonuses.attack +
        item.bonuses.defense +
        item.bonuses.maxHp +
        item.bonuses.critChance;
      expect(totalBonus).toBeGreaterThan(0);
    }
    expect(seen.has('common')).toBe(true);
    expect(seen.has('magic')).toBe(true);
    expect(seen.has('rare')).toBe(true);
    expect(seen.has('legendary')).toBe(true);
  });

  it('guarantees rare or legendary loot and potion from the boss', () => {
    const rng = makeSeededRng(99);
    for (let i = 0; i < 25; i++) {
      const drop = rollEnemyDrop('boss', 3, rng);
      expect(drop.gold).toBeGreaterThan(0);
      expect(drop.dropPotion).toBe(true);
      expect(drop.item).not.toBeNull();
      expect(['rare', 'legendary']).toContain(drop.item!.rarity);
    }
  });

  it('guarantees at least magic rarity item from chests', () => {
    const rng = makeSeededRng(7);
    for (let i = 0; i < 20; i++) {
      const drop = rollChestDrop(2, rng);
      expect(drop.gold).toBeGreaterThan(0);
      expect(['magic', 'rare', 'legendary']).toContain(drop.item.rarity);
    }
  });
});
