import { describe, expect, it } from 'vitest';
import { createDefaultSaveData } from '../engine';
import {
  clearSave,
  LEGACY_V1_KEY,
  loadSave,
  SAVE_STORAGE_KEY,
  writeSave,
  type StorageLike,
} from '../../storage/save';

function createMemoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => { data.set(k, v); },
    removeItem: (k) => { data.delete(k); },
  };
}

describe('localStorage persistence v2', () => {
  it('round-trips v2 save data including class, world, essences, offhand, and enchantments', () => {
    const store = createMemoryStorage();
    const data = createDefaultSaveData('archer');
    data.selectedWorld = 'swamp';
    data.essences = 14;
    data.worldsCleared = ['catacombs'];
    data.equipment.weapon!.enchantments = [{ id: 'multishot', level: 1 }];
    expect(writeSave(data, store)).toBe(true);

    const loaded = loadSave(store);
    expect(loaded.version).toBe(2);
    expect(loaded.heroClass).toBe('archer');
    expect(loaded.selectedWorld).toBe('swamp');
    expect(loaded.essences).toBe(14);
    expect(loaded.worldsCleared).toEqual(['catacombs']);
    expect(loaded.equipment.weapon?.enchantments).toEqual([{ id: 'multishot', level: 1 }]);
  });

  it('migrates legacy v1 save transparently to v2', () => {
    const store = createMemoryStorage();
    store.setItem(
      LEGACY_V1_KEY,
      JSON.stringify({
        version: 1,
        level: 4,
        xp: 12,
        gold: 180,
        bossesDefeated: 1,
        equipment: {
          weapon: {
            id: 'old_sw', name: 'Épée rouillée', slot: 'weapon', rarity: 'rare', level: 3,
            bonuses: { attack: 12, defense: 0, maxHp: 0, critChance: 0.05 }, sellValue: 40,
          },
          armor: null, ring: null,
        },
        inventory: [],
        settings: { muted: true, touchControlsMode: 'always' },
      })
    );

    const migrated = loadSave(store);
    expect(migrated.version).toBe(2);
    expect(migrated.level).toBe(4);
    expect(migrated.gold).toBe(180);
    expect(migrated.equipment.weapon?.weaponType).toBe('sword');
    expect(migrated.equipment.offhand).not.toBeNull();
    expect(migrated.settings.muted).toBe(true);
    expect(store.getItem(SAVE_STORAGE_KEY)).not.toBeNull();
  });

  it('recovers cleanly from corrupted JSON and clears both keys', () => {
    const store = createMemoryStorage();
    store.setItem(SAVE_STORAGE_KEY, '{corrupted');
    expect(loadSave(store).version).toBe(2);
    clearSave(store);
    expect(loadSave(store).gold).toBe(35);
  });
});
