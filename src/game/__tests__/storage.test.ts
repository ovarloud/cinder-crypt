import { describe, expect, it } from 'vitest';
import { createDefaultSaveData } from '../engine';
import {
  clearSave,
  loadSave,
  SAVE_STORAGE_KEY,
  writeSave,
  type StorageLike,
} from '../../storage/save';

function createMemoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
    removeItem: (k) => {
      data.delete(k);
    },
  };
}

describe('localStorage persistence', () => {
  it('returns default save when storage is empty', () => {
    const store = createMemoryStorage();
    const save = loadSave(store);
    expect(save.version).toBe(1);
    expect(save.level).toBe(1);
    expect(save.equipment.weapon?.name).toBe('Épée rouillée');
    expect(save.inventory).toHaveLength(0);
  });

  it('round-trips valid save data including inventory and settings', () => {
    const store = createMemoryStorage();
    const data = createDefaultSaveData();
    data.level = 4;
    data.xp = 42;
    data.gold = 350;
    data.bossesDefeated = 2;
    data.runsCompleted = 2;
    data.settings.muted = true;
    data.settings.touchControlsMode = 'always';
    data.inventory.push({
      id: 'ring_1',
      name: 'Anneau de Braise',
      slot: 'ring',
      rarity: 'rare',
      level: 3,
      bonuses: { attack: 4, defense: 2, maxHp: 15, critChance: 0.06 },
      sellValue: 55,
    });

    expect(writeSave(data, store)).toBe(true);
    const loaded = loadSave(store);
    expect(loaded.level).toBe(4);
    expect(loaded.gold).toBe(350);
    expect(loaded.bossesDefeated).toBe(2);
    expect(loaded.settings.muted).toBe(true);
    expect(loaded.settings.touchControlsMode).toBe('always');
    expect(loaded.inventory).toHaveLength(1);
    expect(loaded.inventory[0].name).toBe('Anneau de Braise');
  });

  it('recovers cleanly from corrupted JSON without throwing', () => {
    const store = createMemoryStorage();
    store.setItem(SAVE_STORAGE_KEY, '{not valid json!!!');
    const loaded = loadSave(store);
    expect(loaded.version).toBe(1);
    expect(loaded.level).toBe(1);
    expect(loaded.equipment.weapon).not.toBeNull();
  });

  it('falls back to defaults on unknown schema version', () => {
    const store = createMemoryStorage();
    store.setItem(SAVE_STORAGE_KEY, JSON.stringify({ version: 99, level: 50 }));
    const loaded = loadSave(store);
    expect(loaded.version).toBe(1);
    expect(loaded.level).toBe(1);
  });

  it('drops invalid inventory entries while preserving valid ones', () => {
    const store = createMemoryStorage();
    const raw = {
      ...createDefaultSaveData(),
      inventory: [
        { bad: true },
        {
          id: 'good_1',
          name: 'Hachette de Sang',
          slot: 'weapon',
          rarity: 'magic',
          level: 2,
          bonuses: { attack: 8, defense: 0, maxHp: 0, critChance: 0.03 },
          sellValue: 25,
        },
      ],
    };
    store.setItem(SAVE_STORAGE_KEY, JSON.stringify(raw));
    const loaded = loadSave(store);
    expect(loaded.inventory).toHaveLength(1);
    expect(loaded.inventory[0].id).toBe('good_1');
  });

  it('clears saved data cleanly', () => {
    const store = createMemoryStorage();
    const data = createDefaultSaveData();
    data.gold = 999;
    writeSave(data, store);
    clearSave(store);
    expect(loadSave(store).gold).toBe(20);
  });
});
