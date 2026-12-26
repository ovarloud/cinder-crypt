import type { CryptMap, TileKind, Torch } from './types';

export const TILE_SIZE = 16;
export const MAP_COLS = 32;
export const MAP_ROWS = 22;

function tileIndex(cols: number, tx: number, ty: number): number {
  return ty * cols + tx;
}

function hash2d(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return (n ^ (n >>> 16)) >>> 0;
}

export function createCryptMap(): CryptMap {
  const tiles: TileKind[] = new Array(MAP_COLS * MAP_ROWS).fill('floor');
  const variants: number[] = new Array(MAP_COLS * MAP_ROWS).fill(0);

  const setTile = (tx: number, ty: number, kind: TileKind) => {
    if (tx >= 0 && tx < MAP_COLS && ty >= 0 && ty < MAP_ROWS) {
      tiles[tileIndex(MAP_COLS, tx, ty)] = kind;
    }
  };

  // Outer thick crypt walls (2 tiles top for rich vertical wall depth, 1 tile sides/bottom)
  for (let y = 0; y < MAP_ROWS; y++) {
    for (let x = 0; x < MAP_COLS; x++) {
      variants[tileIndex(MAP_COLS, x, y)] = hash2d(x, y) % 4;
      if (y <= 1 || y >= MAP_ROWS - 1 || x === 0 || x >= MAP_COLS - 1) {
        setTile(x, y, 'wall');
      }
    }
  }

  // Corner buttresses for gothic chamber silhouette
  const cornerWalls: Array<[number, number]> = [
    [1, 2], [2, 2], [1, 3],
    [MAP_COLS - 2, 2], [MAP_COLS - 3, 2], [MAP_COLS - 2, 3],
    [1, MAP_ROWS - 2], [2, MAP_ROWS - 2],
    [MAP_COLS - 2, MAP_ROWS - 2], [MAP_COLS - 3, MAP_ROWS - 2],
  ];
  for (const [cx, cy] of cornerWalls) {
    setTile(cx, cy, 'wall');
  }

  // Four symmetrical stone pillars framing the central arena
  const pillars: Array<[number, number]> = [
    [9, 7], [10, 7],
    [21, 7], [22, 7],
    [9, 14], [10, 14],
    [21, 14], [22, 14],
  ];
  for (const [px, py] of pillars) {
    setTile(px, py, 'pillar');
  }

  const ts = TILE_SIZE;
  const torches: Torch[] = [
    { x: 6.5 * ts, y: 1.85 * ts, phase: 0.2 },
    { x: 16 * ts, y: 1.85 * ts, phase: 1.1 },
    { x: 25.5 * ts, y: 1.85 * ts, phase: 2.4 },
    { x: 1.6 * ts, y: 11 * ts, phase: 3.0 },
    { x: 30.4 * ts, y: 11 * ts, phase: 4.1 },
    { x: 10 * ts, y: 14.3 * ts, phase: 1.9 },
    { x: 22 * ts, y: 14.3 * ts, phase: 5.0 },
  ];

  const bones = [
    { x: 4.5 * ts, y: 4.8 * ts, variant: 0 },
    { x: 27.5 * ts, y: 5.2 * ts, variant: 1 },
    { x: 5.2 * ts, y: 18.2 * ts, variant: 2 },
    { x: 26.8 * ts, y: 17.6 * ts, variant: 0 },
    { x: 14.2 * ts, y: 5.4 * ts, variant: 1 },
    { x: 18.4 * ts, y: 17.4 * ts, variant: 2 },
    { x: 12.2 * ts, y: 10.6 * ts, variant: 0 },
    { x: 20.1 * ts, y: 12.2 * ts, variant: 1 },
  ];

  return {
    cols: MAP_COLS,
    rows: MAP_ROWS,
    tileSize: ts,
    width: MAP_COLS * ts,
    height: MAP_ROWS * ts,
    tiles,
    variants,
    bones,
    torches,
    heroSpawn: { x: 16 * ts, y: 11 * ts },
    portalPos: { x: 16 * ts, y: 5.2 * ts },
    chestSpawns: [
      { x: 3.5 * ts, y: 11 * ts },
      { x: 28.5 * ts, y: 11 * ts },
    ],
    enemySpawns: [
      { x: 5 * ts, y: 4.5 * ts },
      { x: 27 * ts, y: 4.5 * ts },
      { x: 5 * ts, y: 17.5 * ts },
      { x: 27 * ts, y: 17.5 * ts },
      { x: 16 * ts, y: 3.8 * ts },
      { x: 16 * ts, y: 18.8 * ts },
      { x: 4.2 * ts, y: 7.5 * ts },
      { x: 27.8 * ts, y: 7.5 * ts },
      { x: 4.2 * ts, y: 14.5 * ts },
      { x: 27.8 * ts, y: 14.5 * ts },
    ],
  };
}

export function getTile(map: CryptMap, tx: number, ty: number): TileKind {
  if (tx < 0 || tx >= map.cols || ty < 0 || ty >= map.rows) {
    return 'wall';
  }
  return map.tiles[tileIndex(map.cols, tx, ty)];
}

export function isSolidTile(map: CryptMap, tx: number, ty: number): boolean {
  return getTile(map, tx, ty) !== 'floor';
}

export function isPointSolid(map: CryptMap, x: number, y: number): boolean {
  const tx = Math.floor(x / map.tileSize);
  const ty = Math.floor(y / map.tileSize);
  return isSolidTile(map, tx, ty);
}

/**
 * Resolves circle vs tile-grid collisions cleanly with sliding along walls & pillar corners.
 */
export function resolveCircleTileCollision(
  map: CryptMap,
  x: number,
  y: number,
  radius: number
): { x: number; y: number } {
  const ts = map.tileSize;
  let rx = Math.max(ts + radius, Math.min(map.width - ts - radius, x));
  let ry = Math.max(ts * 2 + radius, Math.min(map.height - ts - radius, y));

  const minTx = Math.floor((rx - radius) / ts) - 1;
  const maxTx = Math.floor((rx + radius) / ts) + 1;
  const minTy = Math.floor((ry - radius) / ts) - 1;
  const maxTy = Math.floor((ry + radius) / ts) + 1;

  for (let pass = 0; pass < 2; pass++) {
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (!isSolidTile(map, tx, ty)) continue;
        const left = tx * ts;
        const right = left + ts;
        const top = ty * ts;
        const bottom = top + ts;

        const nearestX = Math.max(left, Math.min(rx, right));
        const nearestY = Math.max(top, Math.min(ry, bottom));
        const dx = rx - nearestX;
        const dy = ry - nearestY;
        const distSq = dx * dx + dy * dy;

        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const overlap = radius - dist;
            rx += (dx / dist) * overlap;
            ry += (dy / dist) * overlap;
          } else {
            // Center embedded inside tile: push out along shortest axis
            const toLeft = Math.abs(rx - left);
            const toRight = Math.abs(right - rx);
            const toTop = Math.abs(ry - top);
            const toBottom = Math.abs(bottom - ry);
            const minPen = Math.min(toLeft, toRight, toTop, toBottom);
            if (minPen === toLeft) rx = left - radius;
            else if (minPen === toRight) rx = right + radius;
            else if (minPen === toTop) ry = top - radius;
            else ry = bottom + radius;
          }
        }
      }
    }
  }

  // Final bounds clamp guarantees corner buttresses never push entities past outer walls
  rx = Math.max(ts + radius, Math.min(map.width - ts - radius, rx));
  ry = Math.max(ts * 2 + radius, Math.min(map.height - ts - radius, ry));

  return { x: rx, y: ry };
}
