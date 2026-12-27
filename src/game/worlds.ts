import type { EnemyKind, WorldId } from './types';

export interface WorldPalette {
  voidBg: string;
  ambientMask: string; // rgba darkness mask over map
  torchGlow: string; // rgba additive glow color
  hazardCore: string;
  hazardEdge: string;
  particleColor: string;
  accent: string;
}

export interface WorldConfig {
  id: WorldId;
  name: string;
  subtitle: string;
  recommendedLevel: number;
  difficultyScale: number;
  bossKind: 'boss_cinder' | 'boss_swamp' | 'boss_hell';
  bossName: string;
  bossTitle: string;
  floorNames: [string, string, string];
  enemyPool: EnemyKind[];
  palette: WorldPalette;
  atmosphereDesc: string;
}

export const WORLD_ORDER: WorldId[] = ['catacombs', 'swamp', 'sanctum'];

export const WORLD_CONFIGS: Record<WorldId, WorldConfig> = {
  catacombs: {
    id: 'catacombs',
    name: 'Catacombes des Cendres',
    subtitle: 'Pierre humide & os oubliés',
    recommendedLevel: 1,
    difficultyScale: 1.0,
    bossKind: 'boss_cinder',
    bossName: 'Malakor',
    bossTitle: 'Seigneur des Cendres',
    floorNames: ['Nef des Ombres', 'Labyrinthe Sépulcral', 'Sanctuaire du Gardien'],
    enemyPool: ['skeleton', 'ghoul', 'archer', 'cultist', 'wraith'],
    palette: {
      voidBg: '#09080c',
      ambientMask: 'rgba(10, 8, 16, 0.44)',
      torchGlow: 'rgba(255, 148, 56, 0.24)',
      hazardCore: '#d45a1e',
      hazardEdge: '#5c1f0e',
      particleColor: '#ffaa44',
      accent: '#cfa059',
    },
    atmosphereDesc: 'Torches vacillantes, cercueils fendus et spectres aux yeux pâles.',
  },
  swamp: {
    id: 'swamp',
    name: 'Marais Putride',
    subtitle: 'Brume toxique & racines mortes',
    recommendedLevel: 3,
    difficultyScale: 1.38,
    bossKind: 'boss_swamp',
    bossName: 'Vespera',
    bossTitle: 'Mère des Marais',
    floorNames: ['Cryptes Noyées', 'Fosse aux Racines', 'Antre du Venin'],
    enemyPool: ['ghoul', 'archer', 'wraith', 'brute', 'cultist'],
    palette: {
      voidBg: '#070b09',
      ambientMask: 'rgba(6, 16, 12, 0.46)',
      torchGlow: 'rgba(92, 232, 168, 0.22)',
      hazardCore: '#43c962',
      hazardEdge: '#1a4726',
      particleColor: '#76e896',
      accent: '#57c98e',
    },
    atmosphereDesc: 'Feux follets verdâtres, goules affamées et flaques d’acide.',
  },
  sanctum: {
    id: 'sanctum',
    name: "Sanctuaire d'Obsidienne",
    subtitle: 'Basalte incandescent & démons',
    recommendedLevel: 5,
    difficultyScale: 1.8,
    bossKind: 'boss_hell',
    bossName: 'Azrael',
    bossTitle: "Archidémon d'Obsidienne",
    floorNames: ['Vestibule de Braise', 'Forges Maudites', 'Trône Infernal'],
    enemyPool: ['skeleton', 'brute', 'wraith', 'cultist', 'ghoul'],
    palette: {
      voidBg: '#0d0608',
      ambientMask: 'rgba(18, 6, 8, 0.44)',
      torchGlow: 'rgba(255, 86, 42, 0.26)',
      hazardCore: '#ff5d1f',
      hazardEdge: '#7a120a',
      particleColor: '#ff7038',
      accent: '#e85b3a',
    },
    atmosphereDesc: 'Rivières de lave, colosses cuirassés et archidémon à trois phases.',
  },
};

export function getNextWorldId(worldId: WorldId): WorldId | null {
  const idx = WORLD_ORDER.indexOf(worldId);
  if (idx === -1 || idx >= WORLD_ORDER.length - 1) return null;
  return WORLD_ORDER[idx + 1];
}
