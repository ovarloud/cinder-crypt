import type {
  EnchantmentId,
  EnchantmentInstance,
  EnchantOffer,
  Equipment,
  Item,
  WeaponType,
} from './types';

export interface EnchantmentDef {
  id: EnchantmentId;
  name: string;
  maxLevel: 2 | 3;
  targetLabel: string;
  shortDesc: (level: number) => string;
  isEligible: (item: Item) => boolean;
}

const MELEE_TYPES = new Set<WeaponType>(['sword', 'axe', 'daggers', 'mace']);
const RANGED_TYPES = new Set<WeaponType>(['bow', 'crossbow']);

export const ROMAN_NUMERALS: Record<number, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
};

export function isMeleeWeapon(item: Item | null | undefined): boolean {
  if (!item || item.slot !== 'weapon') return false;
  return !item.weaponType || MELEE_TYPES.has(item.weaponType);
}

export function isRangedWeapon(item: Item | null | undefined): boolean {
  if (!item || item.slot !== 'weapon') return false;
  return !!item.weaponType && RANGED_TYPES.has(item.weaponType);
}

export const ENCHANTMENTS: Record<EnchantmentId, EnchantmentDef> = {
  sharpness: {
    id: 'sharpness',
    name: 'Tranchant',
    maxLevel: 3,
    targetLabel: 'Mêlée',
    shortDesc: (lvl) => `+${lvl * 15}% dégâts de mêlée`,
    isEligible: (item) => isMeleeWeapon(item),
  },
  fire_aspect: {
    id: 'fire_aspect',
    name: 'Aura de Feu',
    maxLevel: 2,
    targetLabel: 'Mêlée',
    shortDesc: (lvl) => `Brûle (${lvl * 4} DPS pendant 3s)`,
    isEligible: (item) => isMeleeWeapon(item),
  },
  knockback: {
    id: 'knockback',
    name: 'Recul',
    maxLevel: 2,
    targetLabel: 'Mêlée',
    shortDesc: (lvl) => `+${lvl * 40}% projection`,
    isEligible: (item) => isMeleeWeapon(item),
  },
  power: {
    id: 'power',
    name: 'Puissance',
    maxLevel: 3,
    targetLabel: 'Arc/Arbalète',
    shortDesc: (lvl) => `+${lvl * 16}% dégâts de flèches`,
    isEligible: (item) => isRangedWeapon(item),
  },
  flame: {
    id: 'flame',
    name: 'Flamme',
    maxLevel: 2,
    targetLabel: 'Arc/Arbalète',
    shortDesc: (lvl) => `Flèches enflammées (${lvl * 4} DPS)`,
    isEligible: (item) => isRangedWeapon(item),
  },
  multishot: {
    id: 'multishot',
    name: 'Tir Multiple',
    maxLevel: 2,
    targetLabel: 'Arc/Arbalète',
    shortDesc: (lvl) => `Tire ${lvl === 1 ? 3 : 5} projectiles en éventail`,
    isEligible: (item) => isRangedWeapon(item),
  },
  piercing: {
    id: 'piercing',
    name: 'Perforation',
    maxLevel: 3,
    targetLabel: 'Arc/Arbalète',
    shortDesc: (lvl) => `Traverse +${lvl} ennemi${lvl > 1 ? 's' : ''}`,
    isEligible: (item) => isRangedWeapon(item),
  },
  looting: {
    id: 'looting',
    name: 'Butin',
    maxLevel: 3,
    targetLabel: 'Armes/Carquois',
    shortDesc: (lvl) => `+${lvl * 25}% or, essences & loot`,
    isEligible: (item) =>
      item.slot === 'weapon' || (item.slot === 'offhand' && item.offhandType === 'quiver'),
  },
  vampirism: {
    id: 'vampirism',
    name: 'Siphon',
    maxLevel: 2,
    targetLabel: 'Armes',
    shortDesc: (lvl) => `Soigne ${lvl * 4}% des dégâts infligés`,
    isEligible: (item) => item.slot === 'weapon',
  },
  protection: {
    id: 'protection',
    name: 'Protection',
    maxLevel: 3,
    targetLabel: 'Armure/Bouclier',
    shortDesc: (lvl) => `-${lvl * 6}% dégâts subis`,
    isEligible: (item) =>
      item.slot === 'armor' || (item.slot === 'offhand' && item.offhandType === 'shield'),
  },
  thorns: {
    id: 'thorns',
    name: 'Épines',
    maxLevel: 3,
    targetLabel: 'Armure/Bouclier',
    shortDesc: (lvl) => `Renvoie ${lvl * 5} + ${lvl * 15}% dégâts`,
    isEligible: (item) =>
      item.slot === 'armor' || (item.slot === 'offhand' && item.offhandType === 'shield'),
  },
  aegis: {
    id: 'aegis',
    name: 'Égide',
    maxLevel: 3,
    targetLabel: 'Bouclier',
    shortDesc: (lvl) => `+${lvl * 8}% chance de bloquer`,
    isEligible: (item) => item.slot === 'offhand' && item.offhandType === 'shield',
  },
  swiftness: {
    id: 'swiftness',
    name: 'Célérité',
    maxLevel: 2,
    targetLabel: 'Armure/Anneau/Carquois',
    shortDesc: (lvl) => `+${lvl * 9}% vitesse & dash -${lvl * 12}%`,
    isEligible: (item) =>
      item.slot === 'armor' ||
      item.slot === 'ring' ||
      (item.slot === 'offhand' && item.offhandType === 'quiver'),
  },
  fortune: {
    id: 'fortune',
    name: 'Fortune',
    maxLevel: 3,
    targetLabel: 'Anneau/Carquois',
    shortDesc: (lvl) => `+${lvl * 30}% or & Essences d’Âme`,
    isEligible: (item) =>
      item.slot === 'ring' || (item.slot === 'offhand' && item.offhandType === 'quiver'),
  },
};

export function getMaxEnchantSlots(item: Item): number {
  return item.rarity === 'rare' || item.rarity === 'legendary' ? 2 : 1;
}

export function formatEnchantment(inst: EnchantmentInstance): string {
  const def = ENCHANTMENTS[inst.id];
  return `${def.name} ${ROMAN_NUMERALS[inst.level] ?? inst.level}`;
}

export function getEnchantLevel(item: Item | null | undefined, id: EnchantmentId): number {
  if (!item || !item.enchantments) return 0;
  const found = item.enchantments.find((e) => e.id === id);
  return found ? found.level : 0;
}

export function getTotalEnchantLevel(equipment: Equipment, id: EnchantmentId): number {
  return (
    getEnchantLevel(equipment.weapon, id) +
    getEnchantLevel(equipment.offhand, id) +
    getEnchantLevel(equipment.armor, id) +
    getEnchantLevel(equipment.ring, id)
  );
}

export function getEligibleEnchantments(item: Item): EnchantmentId[] {
  return (Object.keys(ENCHANTMENTS) as EnchantmentId[]).filter((id) =>
    ENCHANTMENTS[id].isEligible(item)
  );
}

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

/**
 * Generates 3 deterministic Minecraft-style Enchanting Table tiers for a given item and seed.
 */
export function generateEnchantOffers(item: Item, seed: number): EnchantOffer[] {
  const eligible = getEligibleEnchantments(item);
  if (eligible.length === 0) return [];

  const rng = makeRng(hashSeed(`${item.id}:${seed}:${item.enchantments.map((e) => `${e.id}${e.level}`).join(',')}`));
  const shuffled = [...eligible].sort(() => rng() - 0.5);

  const tierConfigs: Array<{ tier: 1 | 2 | 3; label: string; ess: number; gold: number }> = [
    { tier: 1, label: 'Rune Mineure', ess: 2, gold: 25 },
    { tier: 2, label: 'Rune Majeure', ess: 5, gold: 60 },
    { tier: 3, label: 'Rune Ancienne', ess: 9, gold: 115 },
  ];

  const maxSlots = getMaxEnchantSlots(item);
  const full = item.enchantments.length >= maxSlots;

  return tierConfigs.map((cfg, idx) => {
    // Prefer upgradeable existing enchants if item is already at slot cap
    let candidateId = shuffled[idx % shuffled.length];
    if (full) {
      const upgradeable = item.enchantments.filter(
        (e) => e.level < ENCHANTMENTS[e.id].maxLevel
      );
      if (upgradeable.length > 0) {
        candidateId = upgradeable[idx % upgradeable.length].id;
      }
    }

    const def = ENCHANTMENTS[candidateId];
    const currentLvl = getEnchantLevel(item, candidateId);
    const targetLevel = Math.min(
      def.maxLevel,
      Math.max(cfg.tier === 3 ? def.maxLevel : cfg.tier, currentLvl + 1)
    ) as 1 | 2 | 3;

    const lvlScale = 1 + Math.max(0, item.level - 1) * 0.12;
    return {
      tier: cfg.tier,
      label: cfg.label,
      enchantId: candidateId,
      level: targetLevel,
      essenceCost: Math.max(1, Math.round(cfg.ess * lvlScale)),
      goldCost: Math.max(15, Math.round(cfg.gold * lvlScale)),
    };
  });
}

export function canApplyEnchantment(item: Item, enchantId: EnchantmentId, targetLevel: 1 | 2 | 3): {
  ok: boolean;
  reason?: string;
} {
  const def = ENCHANTMENTS[enchantId];
  if (!def || !def.isEligible(item)) {
    return { ok: false, reason: 'Incompatible avec cet objet.' };
  }
  const existing = item.enchantments.find((e) => e.id === enchantId);
  if (existing) {
    if (existing.level >= def.maxLevel || targetLevel <= existing.level) {
      return { ok: false, reason: 'Déjà au niveau max ou supérieur.' };
    }
    return { ok: true };
  }
  if (item.enchantments.length >= getMaxEnchantSlots(item)) {
    return { ok: false, reason: `Maximum de ${getMaxEnchantSlots(item)} enchantement(s) atteint.` };
  }
  return { ok: true };
}

export function canAffordOffer(offer: EnchantOffer, gold: number, essences: number): boolean {
  return gold >= offer.goldCost && essences >= offer.essenceCost;
}

export function applyEnchantmentToItem(
  item: Item,
  enchantId: EnchantmentId,
  level: 1 | 2 | 3
): Item {
  const def = ENCHANTMENTS[enchantId];
  const clamped = Math.min(def.maxLevel, Math.max(1, level)) as 1 | 2 | 3;
  const nextEnchants = item.enchantments.map((e) => ({ ...e }));
  const existing = nextEnchants.find((e) => e.id === enchantId);
  if (existing) {
    existing.level = Math.max(existing.level, clamped) as 1 | 2 | 3;
  } else {
    nextEnchants.push({ id: enchantId, level: clamped });
  }
  return {
    ...item,
    bonuses: { ...item.bonuses },
    enchantments: nextEnchants,
    sellValue: item.sellValue + clamped * 15,
  };
}
