import type { EquipSlot } from '../game/types';

export interface SpriteSheet {
  heroIdle: HTMLCanvasElement;
  heroWalk1: HTMLCanvasElement;
  heroWalk2: HTMLCanvasElement;
  heroAttack: HTMLCanvasElement;
  heroHitFlash: HTMLCanvasElement;
  skeleton1: HTMLCanvasElement;
  skeleton2: HTMLCanvasElement;
  skeletonFlash: HTMLCanvasElement;
  cultist1: HTMLCanvasElement;
  cultist2: HTMLCanvasElement;
  cultistFlash: HTMLCanvasElement;
  boss1: HTMLCanvasElement;
  boss2: HTMLCanvasElement;
  bossFlash: HTMLCanvasElement;
  floors: HTMLCanvasElement[];
  wallTop: HTMLCanvasElement;
  wallFront: HTMLCanvasElement;
  pillar: HTMLCanvasElement;
  bones: HTMLCanvasElement[];
  torch: [HTMLCanvasElement, HTMLCanvasElement];
  chestClosed: HTMLCanvasElement;
  chestOpen: HTMLCanvasElement;
  gold: HTMLCanvasElement;
  potion: HTMLCanvasElement;
  icons: Record<EquipSlot, HTMLCanvasElement>;
}

const PAL: Record<string, string> = {
  '.': '',
  'K': '#09070a', // outline obsidian
  // Steel & iron
  's': '#636874',
  'S': '#9aa0ae',
  'w': '#dfe3ec',
  'W': '#ffffff',
  // Crimson cape / blood / potion
  'r': '#6e1616',
  'R': '#b52828',
  'h': '#e0483e',
  // Leather / wood / bronze
  'd': '#3b281c',
  'D': '#62422c',
  'b': '#8c6a3d',
  'B': '#d6a456',
  // Bone
  'o': '#8f8474',
  'O': '#cbc1ae',
  'p': '#ede6d6',
  // Cultist dark robe
  'u': '#241a24',
  'U': '#3a2a38',
  'm': '#5a3a4a',
  // Fire / ember / gold
  'f': '#c94f1c',
  'F': '#ff8b2e',
  'y': '#ffd55a',
  'g': '#c4962c',
  'G': '#f4cf58',
  // Crypt stone
  '1': '#19161d',
  '2': '#221e27',
  '3': '#2c2733',
  '4': '#383241',
  '5': '#473f52',
  '6': '#5a5066',
};

function bakeMatrix(rows: string[], tintOverride?: string): HTMLCanvasElement {
  const h = rows.length;
  const w = rows[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (!ch || ch === '.') continue;
      const color = tintOverride ?? PAL[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

const HERO_IDLE = [
  '....K..KK..K....',
  '...KwsKssKswK...',
  '...KsSSSSSSsK...',
  '...KssKKKKSsK...',
  '...KssKyyKSsK...',
  '..KKsSSSSSSsKK..',
  '.KrRKdBBBBdKRrK.',
  '.KrRKsSSwSsKRrK.',
  '.KrRKsSSSSsKRrK.',
  '.KRRKdSSSSdKRRK.',
  '..KRKddddddKswK.',
  '..K.KssKKssK.K..',
  '....Kss..ssK....',
  '....KsK..KsK....',
  '....KdK..KdK....',
  '....KKK..KKK....',
];

const HERO_WALK_1 = [
  '....K..KK..K....',
  '...KwsKssKswK...',
  '...KsSSSSSSsK...',
  '...KssKKKKSsK...',
  '...KssKyyKSsK...',
  '..KKsSSSSSSsKK..',
  '.KrRKdBBBBdKRrK.',
  '.KrRKsSSwSsKRrK.',
  '.KRRKsSSSSsKRRK.',
  '.KrRKdSSSSdKsWK.',
  '..K.KddddddKswK.',
  '...KssK..KssK...',
  '...KsK....KsK...',
  '...KdK.....KdK..',
  '...KKK.....KKK..',
  '................',
];

const HERO_WALK_2 = [
  '....K..KK..K....',
  '...KwsKssKswK...',
  '...KsSSSSSSsK...',
  '...KssKKKKSsK...',
  '...KssKyyKSsK...',
  '..KKsSSSSSSsKK..',
  '.KrRKdBBBBdKRrK.',
  '.KrRKsSSwSsKRrK.',
  '.KRRKsSSSSsKRRK.',
  '..KRKdSSSSdKswK.',
  '...KKddddddKsWK.',
  '....Kss..KssK...',
  '....KsK...KsK...',
  '...KdK....KdK...',
  '...KKK....KKK...',
  '................',
];

const HERO_ATTACK = [
  '....K..KK..K....',
  '...KwsKssKswK...',
  '...KsSSSSSSsK...',
  '...KssKKKKSsK...',
  '...KssKyyKSsK..K',
  '..KKsSSSSSSsK.Kw',
  '.KrRKdBBBBdKBKwW',
  '.KRRKsSSwSsKwWwK',
  '.KRRKsSSSSsKBKwK',
  '.KrRKdSSSSdK..K.',
  '..K.KddddddK....',
  '...KssK..KssK...',
  '...KsK....KsK...',
  '...KdK....KdK...',
  '...KKK....KKK...',
  '................',
];

const SKELETON_1 = [
  '.....KKKKKK.....',
  '....KOOOOOOK....',
  '....KOpOpOOK....',
  '....KOKKOKOK....',
  '.....KOOOOOK....',
  '......KoKoK.....',
  '....KOOoOOOK..K.',
  '...KO.KoKo.KsWK.',
  '...K..KOOOKKsK..',
  '......KooK.KBK..',
  '......KoKo..K...',
  '.....Ko..oK.....',
  '.....Ko..oK.....',
  '....KoK..KoK....',
  '....KKK..KKK....',
  '................',
];

const SKELETON_2 = [
  '.....KKKKKK.....',
  '....KOOOOOOK....',
  '....KOpOpOOK....',
  '....KOKKOKOK....',
  '.....KOOOOOK....',
  '......KoKoK.....',
  '...KKOOoOOOK.K..',
  '..K.O.KoKo.KsWK.',
  '......KOOOKKsK..',
  '......KooK.KBK..',
  '.....Ko.Ko..K...',
  '....KoK..oK.....',
  '....Ko...KoK....',
  '...KoK....KK....',
  '...KKK..........',
  '................',
];

const CULTIST_1 = [
  '......KKKK......',
  '.....KuuuuK.....',
  '....KuUUUUuK....',
  '...KuuKKKKuuK...',
  '...KuKFKKFKuK...',
  '...KuuKFFKuuK.y.',
  '..KuuUUUUUUuuKFK',
  '..KuUmUUUUmuuKdK',
  '..KuUUUUUUUUuKdK',
  '..KuuUmmmUUuuKdK',
  '..KuuuuUUUUuuKdK',
  '...KuuUuuUUuKKdK',
  '...KuuuuuuuuK.K.',
  '...KuKKuuKKuK...',
  '....KK.KK.KK....',
  '................',
];

const CULTIST_2 = [
  '......KKKK......',
  '.....KuuuuK.....',
  '....KuUUUUuK....',
  '...KuuKKKKuuK.y.',
  '...KuKyKKyKuK.FK',
  '...KuuKFFKuuKKfK',
  '..KuuUUUUUUuuKdK',
  '..KuUmUUUUmuuKdK',
  '..KuUUUUUUUUuKdK',
  '..KuuUmmmUUuuKdK',
  '..KuuuuUUUUuuK.K',
  '...KuuUUUUuuK...',
  '..KuuuuuuuuuuK..',
  '..KKuuKKKKuuKK..',
  '...KK.K..K.KK...',
  '................',
];

// Towering 24x24 Boss: Seigneur des Cendres
const BOSS_1 = [
  '......f..y..f..y..f.....',
  '.....KFK.F.KFK.F.KFK....',
  '....KsKFKssKFKssKFKsK...',
  '....KssBBBBBBBBBBBssK...',
  '....KssKKKKKKKKKKKssK...',
  '....KssKFFKKyKKFFKssK...',
  '....KssKyyKKKKKyyKssK...',
  '...KKssSSSSSSSSSSSssKK..',
  '..KrRKKsBBBwwwBBBsKKrRK.',
  '.KrRKsSSsKBBBBBKssSSKRRK',
  '.KrRKsSSsKsSSSsKssSSKRRK',
  '.KrRKdSSSKsSFSsKSSSdKRRK',
  '.KRRK.KsSKsFFFsKSsK.KRRK',
  '.KRRK.KsSKsSSSsKSsK.KswK',
  '..KRK.KdSKdBBBdKSdK.KsWK',
  '..KRK.KddKdddddKddK.KsWK',
  '..K.K.KssKKssKKKssK.KsWK',
  '......KssK.KssK.ssK.KBwK',
  '......KssK.KssK.KsK.KddK',
  '......KssK..KssK.KK.KBBK',
  '......KddK..KddK....KKKK',
  '......KBBK..KBBK........',
  '......KKKK..KKKK........',
  '........................',
];

const BOSS_2 = [
  '.....y..f..y..f..y......',
  '.....KFK.F.KFK.F.KFK....',
  '....KsKFKssKFKssKFKsK...',
  '....KssBBBBBBBBBBBssK...',
  '....KssKKKKKKKKKKKssK...',
  '....KssKyyKKFKKyyKssK...',
  '....KssKFFKKKKKFFKssK...',
  '...KKssSSSSSSSSSSSssKK..',
  '..KRRKKsBBBwwwBBBsKKrRK.',
  '.KrRKsSSsKBBBBBKssSSKRRK',
  '.KrRKsSSsKsSSSsKssSSKRRK',
  '.KRRKdSSSKsSySsKSSSdKRRK',
  '.KRRK.KsSKsFFFsKSsK.KRRK',
  '.KrRK.KsSKsSSSsKSsK.KswK',
  '..KRK.KdSKdBBBdKSdK.KsWK',
  '..KRK.KddKdddddKddK.KsWK',
  '..K.K.KssKKssKKKssK.KsWK',
  '.....KssK..KssK.ssK.KBwK',
  '.....KssK..KssK.KsK.KddK',
  '.....KssK..KssK..KK.KBBK',
  '.....KddK...KddK....KKKK',
  '.....KBBK...KBBK........',
  '.....KKKK...KKKK........',
  '........................',
];

const FLOOR_0 = [
  '2222222122222221',
  '2333332123333321',
  '2333333123343321',
  '2333333123333321',
  '2333233123333321',
  '2333333123333321',
  '2222222122222221',
  '1111111111111111',
  '2333222222333321',
  '2334332123333321',
  '2333332123332321',
  '2333332123333321',
  '2333332123343321',
  '2333332123333321',
  '2222222122222221',
  '1111111111111111',
];

const FLOOR_1 = [
  '2222222122222221',
  '2334332123333321',
  '2333322123333321',
  '2333132123333321',
  '2331332123333321',
  '2333332123323321',
  '2222222122222221',
  '1111111111111111',
  '2333333333333321',
  '2333333123333321',
  '2332333123343321',
  '2333333123333321',
  '2333333123331321',
  '2333333123333121',
  '2222222122222221',
  '1111111111111111',
];

const FLOOR_2 = [
  '2222222122222221',
  '2333332123333321',
  '2332332123344321',
  '2333332123343321',
  '2333332123333321',
  '2333332123333321',
  '2222222122222221',
  '1111111111111111',
  '2333321222333321',
  '2333321233333321',
  '2333321233333321',
  '2333321233323321',
  '2333321233333321',
  '2333321233333321',
  '2222222122222221',
  '1111111111111111',
];

const FLOOR_3 = [
  '2222222122222221',
  '2333332123333321',
  '2333332123333321',
  '2334332123322321',
  '2333332123333321',
  '2333332123333321',
  '2222222122222221',
  '1111111111111111',
  '2333332123333321',
  '2333332123333321',
  '2334332123333321',
  '2333132123333321',
  '2333312123333321',
  '2333332123333321',
  '2222222122222221',
  '1111111111111111',
];

const WALL_TOP = [
  '1111111111111111',
  '1222222222222221',
  '1233333333333321',
  '1233333333333321',
  '1222222112222221',
  '1233332112333321',
  '1233332112333321',
  '1222222112222221',
  '1333333333333331',
  '1344444444444431',
  '1444444444444441',
  '1455555555555541',
  '1344444444444431',
  '1222222222222221',
  '1111111111111111',
  '1111111111111111',
];

const WALL_FRONT = [
  '5555555555555555',
  '6666666666666666',
  '4444444144444441',
  '4555544145555441',
  '4444444144444441',
  '3333333133333331',
  '1111111111111111',
  '3444144444441441',
  '3454144554441441',
  '3444144444441441',
  '2333133333331331',
  '1111111111111111',
  '2333333123333331',
  '2333333123333331',
  '1222222112222221',
  '1111111111111111',
];

const PILLAR = [
  '5555555555555555',
  '5666666666666665',
  '4555555555555554',
  '4444444444444444',
  '1345554444555431',
  '1345554444555431',
  '1344444334444431',
  '1345554334555431',
  '1345554334555431',
  '1233333223333321',
  '1234444224444321',
  '1234444224444321',
  '1222222222222221',
  '1455555555555541',
  '1344444444444431',
  '1111111111111111',
];

const BONES_0 = [
  '................',
  '....KK..KK......',
  '...KOOKKOOK.....',
  '....KKOOKK......',
  '......KK...KK...',
  '..........KOOK..',
  '...K..K...KOpK..',
  '..KOooOK...KK...',
  '...K..K.........',
  '................',
];

const BONES_1 = [
  '................',
  '.....KKKK.......',
  '....KOOOOK......',
  '....KOpOpK..KK..',
  '.....KooK..KoOK.',
  '......KK....KK..',
  '................',
  '................',
];

const BONES_2 = [
  '................',
  '...K...K........',
  '..KOoooOK.......',
  '...K...K...KK...',
  '..........KOOK..',
  '.....KK....KK...',
  '....KoOK........',
  '.....KK.........',
];

const TORCH_1 = [
  '....y...',
  '...yFy..',
  '..fFFFf.',
  '..fFyFf.',
  '...fFf..',
  '..KbBK..',
  '..KdDK..',
  '...KdK..',
  '...KdK..',
  '...KKK..',
];

const TORCH_2 = [
  '...y....',
  '..yFy...',
  '..fFFf..',
  '.fFyFFf.',
  '..fFFf..',
  '..KbBK..',
  '..KdDK..',
  '...KdK..',
  '...KdK..',
  '...KKK..',
];

const CHEST_CLOSED = [
  '..KKKKKKKKKKKK..',
  '.KBBBBBBBBBBBBK.',
  'KBddddBBBBddddBK',
  'KBdDDdBBBBdDDdBK',
  'KBBBBBGyyGBBBBBK',
  'KddddBGyyGBddddK',
  'KDDDDdBBBBdDDDDK',
  'KddddBBBBBBddddK',
  'KBBBBBBBBBBBBBBK',
  '.KKKKKKKKKKKKKK.',
];

const CHEST_OPEN = [
  '..KKKKKKKKKKKK..',
  '.KBBBBBBBBBBBBK.',
  'KBBBBdGGGGdBBBBK',
  'KBddGyyGGyyGddBK',
  'KBBBBBBBBBBBBBBK',
  'KddddBGyyGBddddK',
  'KDDDDdBBBBdDDDDK',
  'KddddBBBBBBddddK',
  'KBBBBBBBBBBBBBBK',
  '.KKKKKKKKKKKKKK.',
];

const GOLD = [
  '..KKKK..',
  '.KGGGGK.',
  'KGgyyGGK',
  'KGgGGgGK',
  'KGGggGGK',
  '.KggggK.',
  '..KKKK..',
];

const POTION = [
  '..KKKK..',
  '..KdDK..',
  '...KK...',
  '..KwwK..',
  '.KhRRRK.',
  'KhRRRRRK',
  'KRRRRrrK',
  '.KrrrrK.',
  '..KKKK..',
];

const ICON_WEAPON = [
  '...........KKK..',
  '..........KwwWK.',
  '.........KwSSwK.',
  '........KwSSwK..',
  '.......KwSSwK...',
  '......KwSSwK....',
  '.....KwSSwK.....',
  '..K.KwSSwK......',
  '.KBKwSSwK.......',
  '..KBBSwK........',
  '...KBKK.........',
  '..KdBKBK........',
  '.KdDK.KBK.......',
  'KBBK...K........',
  '.KK.............',
  '................',
];

const ICON_ARMOR = [
  '...KKK....KKK...',
  '..KsSSKKKKSSsK..',
  '.KsSSSSSSSSSSsK.',
  '.KsSwwSSSwSSSsK.',
  '.KssSSSSSSSSssK.',
  '..KsSBByyBBssK..',
  '..KsSSBBBBSSsK..',
  '...KsSSSSSSsK...',
  '...KsSSSSSSsK...',
  '...KdBBBBBBdK...',
  '...KdDddddDdK...',
  '...KsSSSSSSsK...',
  '...KssSSSSssK...',
  '....KssssssK....',
  '.....KKKKKK.....',
  '................',
];

const ICON_RING = [
  '......KKKK......',
  '.....KyFFyK.....',
  '....KFFyyFFK....',
  '.....KfFFfK.....',
  '...KKBBBBBBKK...',
  '..KBBggggggBBK..',
  '.KBgK......KgBK.',
  '.KBK........KBK.',
  '.KBK........KBK.',
  '.KBgK......KgBK.',
  '..KBBggggggBBK..',
  '...KKBBBBBBKK...',
  '.....KKKKKK.....',
  '................',
  '................',
  '................',
];

let cachedSprites: SpriteSheet | null = null;

export function getSpriteSheet(): SpriteSheet {
  if (cachedSprites) return cachedSprites;

  cachedSprites = {
    heroIdle: bakeMatrix(HERO_IDLE),
    heroWalk1: bakeMatrix(HERO_WALK_1),
    heroWalk2: bakeMatrix(HERO_WALK_2),
    heroAttack: bakeMatrix(HERO_ATTACK),
    heroHitFlash: bakeMatrix(HERO_IDLE, '#ffffff'),
    skeleton1: bakeMatrix(SKELETON_1),
    skeleton2: bakeMatrix(SKELETON_2),
    skeletonFlash: bakeMatrix(SKELETON_1, '#ffffff'),
    cultist1: bakeMatrix(CULTIST_1),
    cultist2: bakeMatrix(CULTIST_2),
    cultistFlash: bakeMatrix(CULTIST_1, '#ffffff'),
    boss1: bakeMatrix(BOSS_1),
    boss2: bakeMatrix(BOSS_2),
    bossFlash: bakeMatrix(BOSS_1, '#ffffff'),
    floors: [
      bakeMatrix(FLOOR_0),
      bakeMatrix(FLOOR_1),
      bakeMatrix(FLOOR_2),
      bakeMatrix(FLOOR_3),
    ],
    wallTop: bakeMatrix(WALL_TOP),
    wallFront: bakeMatrix(WALL_FRONT),
    pillar: bakeMatrix(PILLAR),
    bones: [
      bakeMatrix(BONES_0),
      bakeMatrix(BONES_1),
      bakeMatrix(BONES_2),
    ],
    torch: [bakeMatrix(TORCH_1), bakeMatrix(TORCH_2)],
    chestClosed: bakeMatrix(CHEST_CLOSED),
    chestOpen: bakeMatrix(CHEST_OPEN),
    gold: bakeMatrix(GOLD),
    potion: bakeMatrix(POTION),
    icons: {
      weapon: bakeMatrix(ICON_WEAPON),
      armor: bakeMatrix(ICON_ARMOR),
      ring: bakeMatrix(ICON_RING),
    },
  };

  return cachedSprites;
}
