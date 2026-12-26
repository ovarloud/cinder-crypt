import type { EnemyKind, EquipSlot, Item, ItemBonuses, Rarity } from './types';

let itemSeq = 1;

function nextItemId(): string {
  itemSeq += 1;
  return `itm_${Date.now().toString(36)}_${itemSeq.toString(36)}`;
}

const RARITY_ORDER: Rarity[] = ['common', 'magic', 'rare', 'legendary'];

const RARITY_MULTIPLIER: Record<Rarity, number> = {
  common: 1,
  magic: 1.45,
  rare: 1.95,
  legendary: 2.65,
};

const RARITY_SELL_MULT: Record<Rarity, number> = {
  common: 1,
  magic: 2.1,
  rare: 3.8,
  legendary: 7.5,
};

const BASE_NAMES: Record<EquipSlot, string[]> = {
  weapon: ['Épée courte', 'Lame de crypte', 'Faucheuse', 'Hachette', 'Glaive'],
  armor: ['Gambison', 'Cotte de mailles', 'Cuirasse', 'Brigandine', 'Armure de garde'],
  ring: ['Anneau de fer', 'Bague gravée', 'Chevalière', 'Sceau ancien', 'Jonc sombre'],
};

const PREFIXES: Record<Rarity, string[]> = {
  common: ['Usée', 'Ternie', 'Simple', 'Rustique'],
  magic: ['de Braise', 'du Veilleur', 'd’Acier froid', 'de Vigueur', 'de Sang'],
  rare: ['de la Crypte', 'du Bûcher', 'd’Obsidienne', 'du Revenant', 'de Fureur'],
  legendary: ['des Cendres éternelles', 'du Seigneur noir', 'd’Âme brûlante', 'de l’Éclipse'],
};

const LEGENDARY_TITLES: Record<EquipSlot, string[]> = {
  weapon: ['Cendrelame', 'Crocs du Tombeau', 'Morsure d’Obsidienne'],
  armor: ['Égide du Crépuscule', 'Plastron des Cendres', 'Carapace de Sang'],
  ring: ['Oeil de Braise', 'Pacte du Sépulcre', 'Cercle de l’Abîme'],
};

function pick<T>(list: readonly T[], rng: () => number): T {
  const idx = Math.min(list.length - 1, Math.floor(rng() * list.length));
  return list[idx];
}

function rollRarity(
  minRarity: Rarity,
  rng: () => number,
  weights: [number, number, number, number] = [0.5, 0.32, 0.14, 0.04]
): Rarity {
  const minIndex = RARITY_ORDER.indexOf(minRarity);
  let total = 0;
  for (let i = minIndex; i < RARITY_ORDER.length; i++) {
    total += weights[i];
  }
  let roll = rng() * total;
  for (let i = minIndex; i < RARITY_ORDER.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      return RARITY_ORDER[i];
    }
  }
  return RARITY_ORDER[RARITY_ORDER.length - 1];
}

export function createStarterWeapon(): Item {
  return {
    id: 'starter_sword',
    name: 'Épée rouillée',
    slot: 'weapon',
    rarity: 'common',
    level: 1,
    bonuses: {
      attack: 4,
      defense: 0,
      maxHp: 0,
      critChance: 0,
    },
    sellValue: 8,
  };
}

export interface GenerateItemOptions {
  slot?: EquipSlot;
  minRarity?: Rarity;
  weights?: [number, number, number, number];
  rng?: () => number;
  idOverride?: string;
}

export function generateItem(level: number, opts: GenerateItemOptions = {}): Item {
  const rng = opts.rng ?? Math.random;
  const safeLevel = Math.max(1, Math.floor(level));
  const slots: EquipSlot[] = ['weapon', 'armor', 'ring'];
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

  if (slot === 'weapon') {
    bonuses.attack = Math.max(2, Math.round((4 + rng() * 2.5) * lvlScale * mult));
    if (rarity !== 'common') {
      bonuses.critChance = Number(((0.02 + rng() * 0.03) * mult * 0.7).toFixed(3));
    }
    if (rarity === 'rare' || rarity === 'legendary') {
      bonuses.maxHp = Math.round((6 + rng() * 6) * lvlScale * (rarity === 'legendary' ? 1.5 : 1));
    }
  } else if (slot === 'armor') {
    bonuses.defense = Math.max(1, Math.round((2 + rng() * 1.8) * lvlScale * mult));
    bonuses.maxHp = Math.max(8, Math.round((14 + rng() * 10) * lvlScale * mult));
    if (rarity === 'legendary') {
      bonuses.attack = Math.max(2, Math.round(3 * lvlScale));
    }
  } else {
    bonuses.critChance = Number(Math.min(0.18, (0.025 + rng() * 0.025) * mult).toFixed(3));
    if (rarity === 'common') {
      if (rng() < 0.5) {
        bonuses.attack = Math.max(1, Math.round(2 * lvlScale));
      } else {
        bonuses.maxHp = Math.max(6, Math.round(10 * lvlScale));
      }
    } else {
      bonuses.attack = Math.max(1, Math.round((1.8 + rng() * 1.5) * lvlScale * mult * 0.65));
      bonuses.defense = Math.max(1, Math.round((1 + rng() * 1.2) * lvlScale * mult * 0.55));
      bonuses.maxHp = Math.max(6, Math.round((8 + rng() * 8) * lvlScale * mult * 0.6));
    }
  }

  let name: string;
  if (rarity === 'legendary') {
    name = pick(LEGENDARY_TITLES[slot], rng);
  } else if (rarity === 'common') {
    const base = pick(BASE_NAMES[slot], rng);
    name = base;
  } else {
    const base = pick(BASE_NAMES[slot], rng);
    const suffix = pick(PREFIXES[rarity], rng);
    name = `${base} ${suffix}`;
  }

  const sellValue = Math.max(
    5,
    Math.round((8 + safeLevel * 4) * RARITY_SELL_MULT[rarity] * (0.9 + rng() * 0.25))
  );

  return {
    id: opts.idOverride ?? nextItemId(),
    name,
    slot,
    rarity,
    level: safeLevel,
    bonuses,
    sellValue,
  };
}

export interface EnemyDropRoll {
  gold: number;
  dropPotion: boolean;
  item: Item | null;
}

export function rollEnemyDrop(
  kind: EnemyKind,
  level: number,
  rng: () => number = Math.random
): EnemyDropRoll {
  if (kind === 'boss') {
    const gold = Math.round((48 + level * 14) * (0.9 + rng() * 0.25));
    const item = generateItem(level + 1, {
      minRarity: 'rare',
      weights: [0, 0, 0.58, 0.42],
      rng,
    });
    return { gold, dropPotion: true, item };
  }

  if (kind === 'cultist') {
    const gold = Math.round((10 + level * 4) * (0.85 + rng() * 0.35));
    const dropPotion = rng() < 0.24;
    const item = rng() < 0.42 ? generateItem(level, { weights: [0.42, 0.36, 0.16, 0.06], rng }) : null;
    return { gold, dropPotion, item };
  }

  // skeleton
  const gold = Math.round((6 + level * 3) * (0.85 + rng() * 0.35));
  const dropPotion = rng() < 0.18;
  const item = rng() < 0.28 ? generateItem(level, { rng }) : null;
  return { gold, dropPotion, item };
}

export function rollChestDrop(
  level: number,
  rng: () => number = Math.random
): { gold: number; dropPotion: boolean; item: Item } {
  const gold = Math.round((22 + level * 8) * (0.9 + rng() * 0.3));
  const item = generateItem(level, {
    minRarity: 'magic',
    weights: [0, 0.52, 0.36, 0.12],
    rng,
  });
  return {
    gold,
    dropPotion: rng() < 0.65,
    item,
  };
}
