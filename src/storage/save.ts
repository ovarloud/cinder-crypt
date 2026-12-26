import { createDefaultSaveData, extractSaveData } from '../game/engine';
import type {
  EquipSlot,
  GameState,
  Item,
  Rarity,
  SaveData,
  TouchControlsMode,
} from '../game/types';

export const SAVE_STORAGE_KEY = 'cinder_crypt_save_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const VALID_RARITIES = new Set<Rarity>(['common', 'magic', 'rare', 'legendary']);
const VALID_SLOTS = new Set<EquipSlot>(['weapon', 'armor', 'ring']);
const VALID_TOUCH_MODES = new Set<TouchControlsMode>(['auto', 'always', 'hidden']);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function validateItem(raw: unknown): Item | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== 'string' || !o.id.trim()) return null;
  if (typeof o.name !== 'string' || !o.name.trim()) return null;
  if (typeof o.slot !== 'string' || !VALID_SLOTS.has(o.slot as EquipSlot)) return null;
  if (typeof o.rarity !== 'string' || !VALID_RARITIES.has(o.rarity as Rarity)) return null;
  if (!isFiniteNumber(o.level) || o.level < 1) return null;
  if (!isFiniteNumber(o.sellValue) || o.sellValue < 0) return null;
  if (!o.bonuses || typeof o.bonuses !== 'object') return null;

  const b = o.bonuses as Record<string, unknown>;
  return {
    id: o.id,
    name: o.name,
    slot: o.slot as EquipSlot,
    rarity: o.rarity as Rarity,
    level: Math.max(1, Math.floor(o.level)),
    sellValue: Math.max(0, Math.round(o.sellValue)),
    bonuses: {
      attack: isFiniteNumber(b.attack) ? b.attack : 0,
      defense: isFiniteNumber(b.defense) ? b.defense : 0,
      maxHp: isFiniteNumber(b.maxHp) ? b.maxHp : 0,
      critChance: isFiniteNumber(b.critChance) ? b.critChance : 0,
    },
  };
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadSave(storage?: StorageLike | null): SaveData {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return createDefaultSaveData();

  try {
    const raw = store.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createDefaultSaveData();
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') {
      return createDefaultSaveData();
    }

    const d = parsed as Record<string, unknown>;
    if (d.version !== 1) {
      return createDefaultSaveData();
    }

    const defaults = createDefaultSaveData();
    const eqRaw = d.equipment && typeof d.equipment === 'object'
      ? (d.equipment as Record<string, unknown>)
      : {};

    const weapon = validateItem(eqRaw.weapon);
    const armor = validateItem(eqRaw.armor);
    const ring = validateItem(eqRaw.ring);

    const inventoryRaw = Array.isArray(d.inventory) ? d.inventory : [];
    const inventory: Item[] = [];
    for (const entry of inventoryRaw) {
      const valid = validateItem(entry);
      if (valid) inventory.push(valid);
    }

    const settingsRaw = d.settings && typeof d.settings === 'object'
      ? (d.settings as Record<string, unknown>)
      : {};

    const touchMode =
      typeof settingsRaw.touchControlsMode === 'string' &&
      VALID_TOUCH_MODES.has(settingsRaw.touchControlsMode as TouchControlsMode)
        ? (settingsRaw.touchControlsMode as TouchControlsMode)
        : 'auto';

    return {
      version: 1,
      level: isFiniteNumber(d.level) ? Math.max(1, Math.floor(d.level)) : defaults.level,
      xp: isFiniteNumber(d.xp) ? Math.max(0, Math.floor(d.xp)) : defaults.xp,
      gold: isFiniteNumber(d.gold) ? Math.max(0, Math.floor(d.gold)) : defaults.gold,
      runsCompleted: isFiniteNumber(d.runsCompleted) ? Math.max(0, Math.floor(d.runsCompleted)) : 0,
      bossesDefeated: isFiniteNumber(d.bossesDefeated) ? Math.max(0, Math.floor(d.bossesDefeated)) : 0,
      totalKills: isFiniteNumber(d.totalKills) ? Math.max(0, Math.floor(d.totalKills)) : 0,
      equipment: {
        weapon: weapon && weapon.slot === 'weapon' ? weapon : defaults.equipment.weapon,
        armor: armor && armor.slot === 'armor' ? armor : null,
        ring: ring && ring.slot === 'ring' ? ring : null,
      },
      inventory: inventory.slice(0, 12),
      settings: {
        muted: typeof settingsRaw.muted === 'boolean' ? settingsRaw.muted : false,
        touchControlsMode: touchMode,
      },
    };
  } catch {
    return createDefaultSaveData();
  }
}

export function writeSave(stateOrData: GameState | SaveData, storage?: StorageLike | null): boolean {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return false;

  const data: SaveData = 'version' in stateOrData ? stateOrData : extractSaveData(stateOrData);
  try {
    store.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearSave(storage?: StorageLike | null): void {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return;
  try {
    store.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
