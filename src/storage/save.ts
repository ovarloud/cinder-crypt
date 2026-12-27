import { createDefaultSaveData, extractSaveData } from '../game/engine';
import type {
  EnchantmentId,
  EnchantmentInstance,
  EquipSlot,
  GameState,
  HeroClass,
  Item,
  OffhandType,
  Rarity,
  SaveData,
  TouchControlsMode,
  WeaponType,
  WorldId,
} from '../game/types';

export const SAVE_STORAGE_KEY = 'cinder_crypt_save_v2';
export const LEGACY_V1_KEY = 'cinder_crypt_save_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const VALID_RARITIES = new Set<Rarity>(['common', 'magic', 'rare', 'legendary']);
const VALID_SLOTS = new Set<EquipSlot>(['weapon', 'offhand', 'armor', 'ring']);
const VALID_WEAPON_TYPES = new Set<WeaponType>(['sword', 'axe', 'daggers', 'mace', 'bow', 'crossbow']);
const VALID_OFFHAND_TYPES = new Set<OffhandType>(['shield', 'quiver']);
const VALID_TOUCH_MODES = new Set<TouchControlsMode>(['auto', 'always', 'hidden']);
const VALID_CLASSES = new Set<HeroClass>(['knight', 'archer']);
const VALID_WORLDS = new Set<WorldId>(['catacombs', 'swamp', 'sanctum']);
const VALID_ENCHANTS = new Set<EnchantmentId>([
  'sharpness', 'fire_aspect', 'knockback',
  'power', 'flame', 'multishot', 'piercing',
  'looting', 'vampirism', 'protection', 'thorns', 'aegis', 'swiftness', 'fortune',
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function validateEnchantments(raw: unknown): EnchantmentInstance[] {
  if (!Array.isArray(raw)) return [];
  const out: EnchantmentInstance[] = [];
  for (const e of raw) {
    if (!e || typeof e !== 'object') continue;
    const o = e as Record<string, unknown>;
    if (typeof o.id !== 'string' || !VALID_ENCHANTS.has(o.id as EnchantmentId)) continue;
    const lvl = isFiniteNumber(o.level) ? Math.min(3, Math.max(1, Math.floor(o.level))) : 1;
    out.push({ id: o.id as EnchantmentId, level: lvl as 1 | 2 | 3 });
  }
  return out;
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
  const slot = o.slot as EquipSlot;
  let weaponType: WeaponType | undefined;
  let offhandType: OffhandType | undefined;

  if (slot === 'weapon') {
    weaponType =
      typeof o.weaponType === 'string' && VALID_WEAPON_TYPES.has(o.weaponType as WeaponType)
        ? (o.weaponType as WeaponType)
        : 'sword';
  }
  if (slot === 'offhand') {
    offhandType =
      typeof o.offhandType === 'string' && VALID_OFFHAND_TYPES.has(o.offhandType as OffhandType)
        ? (o.offhandType as OffhandType)
        : 'shield';
  }

  return {
    id: o.id,
    name: o.name,
    slot,
    weaponType,
    offhandType,
    rarity: o.rarity as Rarity,
    level: Math.max(1, Math.floor(o.level)),
    sellValue: Math.max(0, Math.round(o.sellValue)),
    enchantments: validateEnchantments(o.enchantments),
    bonuses: {
      attack: isFiniteNumber(b.attack) ? b.attack : 0,
      defense: isFiniteNumber(b.defense) ? b.defense : 0,
      maxHp: isFiniteNumber(b.maxHp) ? b.maxHp : 0,
      critChance: isFiniteNumber(b.critChance) ? b.critChance : 0,
      blockChance: isFiniteNumber(b.blockChance) ? b.blockChance : undefined,
      attackSpeed: isFiniteNumber(b.attackSpeed) ? b.attackSpeed : undefined,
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
    let raw = store.getItem(SAVE_STORAGE_KEY);
    let migratingV1 = false;
    if (!raw) {
      raw = store.getItem(LEGACY_V1_KEY);
      migratingV1 = !!raw;
    }
    if (!raw) return createDefaultSaveData();

    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return createDefaultSaveData();

    const d = parsed as Record<string, unknown>;
    if (d.version !== 2 && d.version !== 1) return createDefaultSaveData();

    const heroClass: HeroClass =
      typeof d.heroClass === 'string' && VALID_CLASSES.has(d.heroClass as HeroClass)
        ? (d.heroClass as HeroClass)
        : 'knight';

    const defaults = createDefaultSaveData(heroClass);
    const eqRaw =
      d.equipment && typeof d.equipment === 'object'
        ? (d.equipment as Record<string, unknown>)
        : {};

    const weapon = validateItem(eqRaw.weapon);
    const offhand = validateItem(eqRaw.offhand);
    const armor = validateItem(eqRaw.armor);
    const ring = validateItem(eqRaw.ring);

    const inventoryRaw = Array.isArray(d.inventory) ? d.inventory : [];
    const inventory: Item[] = [];
    for (const entry of inventoryRaw) {
      const valid = validateItem(entry);
      if (valid) inventory.push(valid);
    }

    const worldsRaw = Array.isArray(d.worldsCleared) ? d.worldsCleared : [];
    const worldsCleared: WorldId[] = [];
    for (const w of worldsRaw) {
      if (typeof w === 'string' && VALID_WORLDS.has(w as WorldId) && !worldsCleared.includes(w as WorldId)) {
        worldsCleared.push(w as WorldId);
      }
    }

    const selectedWorld: WorldId =
      typeof d.selectedWorld === 'string' && VALID_WORLDS.has(d.selectedWorld as WorldId)
        ? (d.selectedWorld as WorldId)
        : 'catacombs';

    const settingsRaw =
      d.settings && typeof d.settings === 'object'
        ? (d.settings as Record<string, unknown>)
        : {};

    const touchMode =
      typeof settingsRaw.touchControlsMode === 'string' &&
      VALID_TOUCH_MODES.has(settingsRaw.touchControlsMode as TouchControlsMode)
        ? (settingsRaw.touchControlsMode as TouchControlsMode)
        : 'auto';

    const data: SaveData = {
      version: 2,
      heroClass,
      selectedWorld,
      level: isFiniteNumber(d.level) ? Math.max(1, Math.floor(d.level)) : defaults.level,
      xp: isFiniteNumber(d.xp) ? Math.max(0, Math.floor(d.xp)) : defaults.xp,
      gold: isFiniteNumber(d.gold) ? Math.max(0, Math.floor(d.gold)) : defaults.gold,
      essences: isFiniteNumber(d.essences) ? Math.max(0, Math.floor(d.essences)) : defaults.essences,
      runsCompleted: isFiniteNumber(d.runsCompleted) ? Math.max(0, Math.floor(d.runsCompleted)) : 0,
      bossesDefeated: isFiniteNumber(d.bossesDefeated) ? Math.max(0, Math.floor(d.bossesDefeated)) : 0,
      totalKills: isFiniteNumber(d.totalKills) ? Math.max(0, Math.floor(d.totalKills)) : 0,
      worldsCleared,
      enchantSeed: isFiniteNumber(d.enchantSeed) ? Math.max(1, Math.floor(d.enchantSeed)) : 1,
      equipment: {
        weapon: weapon && weapon.slot === 'weapon' ? weapon : defaults.equipment.weapon,
        offhand: offhand && offhand.slot === 'offhand' ? offhand : defaults.equipment.offhand,
        armor: armor && armor.slot === 'armor' ? armor : null,
        ring: ring && ring.slot === 'ring' ? ring : null,
      },
      inventory: inventory.slice(0, 16),
      settings: {
        muted: typeof settingsRaw.muted === 'boolean' ? settingsRaw.muted : false,
        touchControlsMode: touchMode,
      },
    };

    if (migratingV1) {
      writeSave(data, store);
    }
    return data;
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
    store.removeItem(LEGACY_V1_KEY);
  } catch {
    // ignore storage errors
  }
}
