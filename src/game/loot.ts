import { ENCHANTMENTS, getEligibleEnchantments } from './enchantments';
import type {
  EnemyKind,
  EquipSlot,
  HeroClass,
  Item,
  ItemBonuses,
  OffhandType,
  Rarity,
  WeaponType,
} from './types';

let itemSeq = 1;

function nextItemId(): string {
  itemSeq += 1;
  return `itm_${Date.now().toString(36)}_${itemSeq.toString(36)}`;
}

const RARITY_ORDER: Rarity[] = ['common', 'magic', 'rare', 'legendary'];

const RARITY_MULTIPLIER: Record<Rarity, number> = {
  common: 1,
  magic: 1.42,
  rare: 1.9,
  legendary: 2.55,
};

const RARITY_SELL_MULT: Record<Rarity, number> = {
  common: 1,
  magic: 2.1,
  rare: 3.8,
  legendary: 7.5,
};

const WEAPON_BASE_NAMES: Record<WeaponType, string[]> = {
  sword: ['Épée courte', 'Lame de crypte', 'Glaive', 'Épée longue'],
  axe: ['Hache de guerre', 'Fendoir', 'Hachette noire', 'Hallebarde'],
  daggers: ['Dagues jumelles', 'Poignards', 'Lames vives', 'Stylets'],
  mace: ['Masse d’armes', 'Fléau de fer', 'Marteau lourd', 'Masse runique'],
  bow: ['Arc court', 'Arc de chasse', 'Arc composite', 'Arc d’if'],
  crossbow: ['Arbalète légère', 'Arbalète de siège', 'Arbalète noire'],
};

const OFFHAND_BASE_NAMES: Record<OffhandType, string[]> = {
  shield: ['Écu en bois', 'Bouclier de fer', 'Targe gravée', 'Pavois'],
  quiver: ['Carquois de cuir', 'Carquois clouté', 'Carquois des ombres'],
};

const ARMOR_BASE_NAMES = ['Gambison', 'Cotte de mailles', 'Cuirasse', 'Brigandine', 'Harnois'];
const RING_BASE_NAMES = ['Anneau de fer', 'Bague gravée', 'Chevalière', 'Sceau ancien', 'Jonc sombre'];

const SUFFIXES: Record<Rarity, string[]> = {
  common: [],
  magic: ['de Braise', 'du Veilleur', 'd’Acier froid', 'de Vigueur', 'de Sang', 'd’Émeraude'],
  rare: ['de la Crypte', 'du Bûcher', 'd’Obsidienne', 'du Revenant', 'du Marais', 'de Fureur'],
  legendary: ['des Cendres éternelles', 'du Seigneur noir', 'd’Âme brûlante', 'de l’Éclipse'],
};

const LEGENDARY_WEAPON_TITLES: Record<WeaponType, string[]> = {
  sword: ['Cendrelame', 'Aube Sanglante', 'Morsure d’Obsidienne'],
  axe: ['Brise-Os', 'Faucheuse du Tombeau', 'Hache du Néant'],
  daggers: ['Crocs de la Nuit', 'Murmures d’Ombre', 'Griffes de Cendre'],
  mace: ['Jugement de Fer', 'Écrase-Crânes', 'Tonnerre du Sépulcre'],
  bow: ['Souffle Spectral', 'Arc de l’Éclipse', 'Chant de Braise'],
  crossbow: ['Perce-Cœur', 'Balance d’Obsidienne', 'Trait de Malakor'],
};

const LEGENDARY_OFFHAND_TITLES: Record<OffhandType, string[]> = {
  shield: ['Rempart d’Éternité', 'Égide du Crépuscule', 'Bastion de Sang'],
  quiver: ['Carquois Infini', 'Réserve d’Âmes', 'Carquois de Vespera'],
};

const LEGENDARY_ARMOR_TITLES = ['Carapace de Sang', 'Plastron des Cendres', 'Manteau d’Obsidienne'];
const LEGENDARY_RING_TITLES = ['Œil de Braise', 'Pacte du Sépulcre', 'Cercle de l’Abîme'];

function pick<T>(list: readonly T[], rng: () => number): T {
  const idx = Math.min(list.length - 1, Math.floor(rng() * list.length));
  return list[idx];
}

function rollRarity(
  minRarity: Rarity,
  rng: () => number,
  weights: [number, number, number, number] = [0.46, 0.34, 0.15, 0.05]
): Rarity {
  const minIndex = RARITY_ORDER.indexOf(minRarity);
  let total = 0;
  for (let i = minIndex; i < RARITY_ORDER.length; i++) total += weights[i];
  let roll = rng() * total;
  for (let i = minIndex; i < RARITY_ORDER.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return RARITY_ORDER[i];
  }
  return RARITY_ORDER[RARITY_ORDER.length - 1];
}

export function createStarterWeapon(heroClass: HeroClass = 'knight'): Item {
  if (heroClass === 'archer') {
    return {
      id: 'starter_bow',
      name: 'Arc de chasse',
      slot: 'weapon',
      weaponType: 'bow',
      rarity: 'common',
      level: 1,
      bonuses: { attack: 5, defense: 0, maxHp: 0, critChance: 0.03 },
      enchantments: [],
      sellValue: 10,
    };
  }
  return {
    id: 'starter_sword',
    name: 'Épée de fer',
    slot: 'weapon',
    weaponType: 'sword',
    rarity: 'common',
    level: 1,
    bonuses: { attack: 5, defense: 0, maxHp: 0, critChance: 0 },
    enchantments: [],
    sellValue: 10,
  };
}

export function createStarterOffhand(heroClass: HeroClass = 'knight'): Item {
  if (heroClass === 'archer') {
    return {
      id: 'starter_quiver',
      name: 'Carquois de cuir',
      slot: 'offhand',
      offhandType: 'quiver',
      rarity: 'common',
      level: 1,
      bonuses: { attack: 3, defense: 0, maxHp: 0, critChance: 0.04, attackSpeed: 0.08 },
      enchantments: [],
      sellValue: 8,
    };
  }
  return {
    id: 'starter_shield',
    name: 'Écu en bois',
    slot: 'offhand',
    offhandType: 'shield',
    rarity: 'common',
    level: 1,
    bonuses: { attack: 0, defense: 2, maxHp: 12, critChance: 0, blockChance: 0.14 },
    enchantments: [],
    sellValue: 8,
  };
}

export interface GenerateItemOptions {
  slot?: EquipSlot;
  weaponType?: WeaponType;
  offhandType?: OffhandType;
  preferredClass?: HeroClass;
  minRarity?: Rarity;
  weights?: [number, number, number, number];
  rng?: () => number;
  idOverride?: string;
}

export function generateItem(level: number, opts: GenerateItemOptions = {}): Item {
  const rng = opts.rng ?? Math.random;
  const safeLevel = Math.max(1, Math.floor(level));

  const slots: EquipSlot[] = ['weapon', 'offhand', 'armor', 'ring'];
  const slot = opts.slot ?? pick(slots, rng);
  const rarity = rollRarity(opts.minRarity ?? 'common', rng, opts.weights);
  const mult = RARITY_MULTIPLIER[rarity];
  const lvlScale = 1 + (safeLevel - 1) * 0.24;

  const bonuses: ItemBonuses = {
    attack: 0,
    defense: 0,
    maxHp: 0,
    critChance: 0,
  };

  let weaponType: WeaponType | undefined;
  let offhandType: OffhandType | undefined;
  let name = '';

  if (slot === 'weapon') {
    if (opts.weaponType) {
      weaponType = opts.weaponType;
    } else if (opts.preferredClass === 'archer' && rng() < 0.6) {
      weaponType = pick(['bow', 'crossbow', 'daggers'] as WeaponType[], rng);
    } else if (opts.preferredClass === 'knight' && rng() < 0.6) {
      weaponType = pick(['sword', 'axe', 'mace', 'daggers'] as WeaponType[], rng);
    } else {
      weaponType = pick(['sword', 'axe', 'daggers', 'mace', 'bow', 'crossbow'] as WeaponType[], rng);
    }

    const typeAtkMult =
      weaponType === 'axe' || weaponType === 'crossbow'
        ? 1.18
        : weaponType === 'daggers'
          ? 0.85
          : 1.0;

    bonuses.attack = Math.max(3, Math.round((4.5 + rng() * 2.5) * lvlScale * mult * typeAtkMult));
    if (weaponType === 'daggers' || weaponType === 'bow') {
      bonuses.attackSpeed = Number((0.05 + rng() * 0.08 * (mult > 1.4 ? 1.3 : 1)).toFixed(3));
    }
    if (rarity !== 'common') {
      bonuses.critChance = Number(((0.02 + rng() * 0.03) * mult * 0.65).toFixed(3));
    }
    if (rarity === 'rare' || rarity === 'legendary') {
      bonuses.maxHp = Math.round((8 + rng() * 8) * lvlScale * (rarity === 'legendary' ? 1.4 : 1));
    }

    if (rarity === 'legendary') {
      name = pick(LEGENDARY_WEAPON_TITLES[weaponType], rng);
    } else {
      const base = pick(WEAPON_BASE_NAMES[weaponType], rng);
      name = rarity === 'common' ? base : `${base} ${pick(SUFFIXES[rarity], rng)}`;
    }
  } else if (slot === 'offhand') {
    if (opts.offhandType) {
      offhandType = opts.offhandType;
    } else if (opts.preferredClass === 'archer' && rng() < 0.62) {
      offhandType = 'quiver';
    } else if (opts.preferredClass === 'knight' && rng() < 0.68) {
      offhandType = 'shield';
    } else {
      offhandType = rng() < 0.55 ? 'shield' : 'quiver';
    }

    if (offhandType === 'shield') {
      bonuses.defense = Math.max(2, Math.round((2 + rng() * 1.6) * lvlScale * mult));
      bonuses.maxHp = Math.max(10, Math.round((12 + rng() * 9) * lvlScale * mult));
      bonuses.blockChance = Number(Math.min(0.32, (0.12 + rng() * 0.06) * (0.85 + mult * 0.25)).toFixed(3));
    } else {
      bonuses.attack = Math.max(2, Math.round((2.6 + rng() * 1.5) * lvlScale * mult));
      bonuses.critChance = Number(Math.min(0.16, (0.03 + rng() * 0.03) * mult * 0.8).toFixed(3));
      bonuses.attackSpeed = Number(Math.min(0.24, (0.06 + rng() * 0.05) * (0.85 + mult * 0.25)).toFixed(3));
    }

    if (rarity === 'legendary') {
      name = pick(LEGENDARY_OFFHAND_TITLES[offhandType], rng);
    } else {
      const base = pick(OFFHAND_BASE_NAMES[offhandType], rng);
      name = rarity === 'common' ? base : `${base} ${pick(SUFFIXES[rarity], rng)}`;
    }
  } else if (slot === 'armor') {
    bonuses.defense = Math.max(2, Math.round((2.2 + rng() * 1.8) * lvlScale * mult));
    bonuses.maxHp = Math.max(12, Math.round((16 + rng() * 12) * lvlScale * mult));
    if (rarity === 'legendary') {
      bonuses.attack = Math.max(3, Math.round(3.5 * lvlScale));
    }
    name =
      rarity === 'legendary'
        ? pick(LEGENDARY_ARMOR_TITLES, rng)
        : rarity === 'common'
          ? pick(ARMOR_BASE_NAMES, rng)
          : `${pick(ARMOR_BASE_NAMES, rng)} ${pick(SUFFIXES[rarity], rng)}`;
  } else {
    bonuses.critChance = Number(Math.min(0.18, (0.025 + rng() * 0.025) * mult).toFixed(3));
    if (rarity === 'common') {
      if (rng() < 0.5) bonuses.attack = Math.max(1, Math.round(2 * lvlScale));
      else bonuses.maxHp = Math.max(8, Math.round(12 * lvlScale));
    } else {
      bonuses.attack = Math.max(1, Math.round((1.8 + rng() * 1.5) * lvlScale * mult * 0.65));
      bonuses.defense = Math.max(1, Math.round((1.2 + rng() * 1.1) * lvlScale * mult * 0.55));
      bonuses.maxHp = Math.max(8, Math.round((10 + rng() * 8) * lvlScale * mult * 0.6));
    }
    name =
      rarity === 'legendary'
        ? pick(LEGENDARY_RING_TITLES, rng)
        : rarity === 'common'
          ? pick(RING_BASE_NAMES, rng)
          : `${pick(RING_BASE_NAMES, rng)} ${pick(SUFFIXES[rarity], rng)}`;
  }

  const sellValue = Math.max(
    6,
    Math.round((9 + safeLevel * 4.5) * RARITY_SELL_MULT[rarity] * (0.9 + rng() * 0.25))
  );

  const item: Item = {
    id: opts.idOverride ?? nextItemId(),
    name,
    slot,
    rarity,
    level: safeLevel,
    weaponType,
    offhandType,
    bonuses,
    enchantments: [],
    sellValue,
  };

  // Pre-enchant Rare (50%) and Legendary (100%) drops like Minecraft loot
  const eligible = getEligibleEnchantments(item);
  if (eligible.length > 0) {
    if (rarity === 'legendary') {
      const firstId = pick(eligible, rng);
      const firstDef = ENCHANTMENTS[firstId];
      item.enchantments.push({
        id: firstId,
        level: Math.min(firstDef.maxLevel, rng() < 0.45 ? 3 : 2) as 1 | 2 | 3,
      });
      const rest = eligible.filter((id) => id !== firstId);
      if (rest.length > 0 && rng() < 0.72) {
        const secondId = pick(rest, rng);
        const secondDef = ENCHANTMENTS[secondId];
        item.enchantments.push({
          id: secondId,
          level: Math.min(secondDef.maxLevel, rng() < 0.5 ? 2 : 1) as 1 | 2 | 3,
        });
      }
    } else if (rarity === 'rare' && rng() < 0.5) {
      const enchId = pick(eligible, rng);
      item.enchantments.push({ id: enchId, level: rng() < 0.35 ? 2 : 1 });
    }
  }

  return item;
}

export interface EnemyDropRoll {
  gold: number;
  essences: number;
  dropPotion: boolean;
  item: Item | null;
}

export function rollEnemyDrop(
  kind: EnemyKind,
  level: number,
  isElite = false,
  lootingBonus = 0,
  preferredClass: HeroClass = 'knight',
  rng: () => number = Math.random
): EnemyDropRoll {
  const lootMult = 1 + Math.max(0, lootingBonus);
  const isBoss = kind === 'boss_cinder' || kind === 'boss_swamp' || kind === 'boss_hell';

  if (isBoss) {
    const gold = Math.round((85 + level * 20) * lootMult * (0.9 + rng() * 0.25));
    const essences = Math.max(3, Math.round((4 + level * 0.5) * lootMult));
    const item = generateItem(level + 1, {
      minRarity: 'rare',
      weights: [0, 0, 0.46, 0.54],
      preferredClass,
      rng,
    });
    return { gold, essences, dropPotion: true, item };
  }

  if (isElite) {
    const gold = Math.round((28 + level * 8) * lootMult * (0.9 + rng() * 0.25));
    const essences = Math.max(2, Math.round(2 * lootMult));
    const item = generateItem(level + 1, {
      minRarity: 'magic',
      weights: [0, 0.44, 0.38, 0.18],
      preferredClass,
      rng,
    });
    return { gold, essences, dropPotion: rng() < 0.55, item };
  }

  const baseGold =
    kind === 'brute' ? 16 : kind === 'wraith' ? 14 : kind === 'cultist' ? 12 : 9;
  const gold = Math.round((baseGold + level * 3.5) * lootMult * (0.85 + rng() * 0.35));
  const essChance = Math.min(0.85, (kind === 'wraith' || kind === 'cultist' ? 0.38 : 0.24) * lootMult);
  const essences = rng() < essChance ? 1 : 0;
  const dropPotion = rng() < 0.18;
  const itemChance = Math.min(0.65, (kind === 'brute' ? 0.42 : 0.28) * (1 + lootingBonus * 0.5));
  const item = rng() < itemChance ? generateItem(level, { preferredClass, rng }) : null;

  return { gold, essences, dropPotion, item };
}

export function rollChestDrop(
  level: number,
  lootingBonus = 0,
  preferredClass: HeroClass = 'knight',
  rng: () => number = Math.random
): { gold: number; essences: number; dropPotion: boolean; item: Item } {
  const lootMult = 1 + Math.max(0, lootingBonus);
  const gold = Math.round((26 + level * 10) * lootMult * (0.9 + rng() * 0.3));
  const essences = Math.max(2, Math.round((2 + rng() * 2) * lootMult));
  const item = generateItem(level, {
    minRarity: 'magic',
    weights: [0, 0.48, 0.36, 0.16],
    preferredClass,
    rng,
  });
  return {
    gold,
    essences,
    dropPotion: rng() < 0.65,
    item,
  };
}
