import type { CryptMap, DecorKind, MapDecor, TileKind, Torch, WorldId } from './types';
import { WORLD_CONFIGS } from './worlds';

export const TILE_SIZE = 32;

function tileIndex(cols: number, tx: number, ty: number): number {
  return ty * cols + tx;
}

function hash2d(x: number, y: number, salt = 0): number {
  let n = Math.imul(x + salt * 13, 374761393) + Math.imul(y + salt * 29, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return (n ^ (n >>> 16)) >>> 0;
}

function biomeDecorKind(worldId: WorldId, idx: number): DecorKind {
  if (worldId === 'swamp') {
    return (['roots', 'skull', 'bones', 'roots'] as DecorKind[])[idx % 4];
  }
  if (worldId === 'sanctum') {
    return (['chains', 'skull', 'bones', 'skull'] as DecorKind[])[idx % 4];
  }
  return (['bones', 'coffin', 'skull', 'chains'] as DecorKind[])[idx % 4];
}

export function createCryptMap(worldId: WorldId = 'catacombs', floor: 1 | 2 | 3 = 1): CryptMap {
  const world = WORLD_CONFIGS[worldId];
  const layoutName = world.floorNames[floor - 1];
  const salt = worldId === 'catacombs' ? 1 : worldId === 'swamp' ? 2 : 3;

  const cols = floor === 2 ? 32 : floor === 3 ? 28 : 30;
  const rows = floor === 2 ? 22 : 20;
  const ts = TILE_SIZE;

  const tiles: TileKind[] = new Array(cols * rows).fill('floor');
  const variants: number[] = new Array(cols * rows).fill(0);

  const setTile = (tx: number, ty: number, kind: TileKind) => {
    if (tx >= 0 && tx < cols && ty >= 0 && ty < rows) {
      tiles[tileIndex(cols, tx, ty)] = kind;
    }
  };

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      variants[tileIndex(cols, x, y)] = hash2d(x, y, salt) % 4;
      if (y <= 1 || y >= rows - 1 || x === 0 || x >= cols - 1) {
        setTile(x, y, 'wall');
      }
    }
  }

  let heroSpawn = { x: (cols / 2) * ts, y: (rows / 2 + 1) * ts };
  let portalPos = { x: (cols / 2) * ts, y: 4.5 * ts };
  let altarPos: { x: number; y: number } | null = null;
  let chestSpawns: Array<{ x: number; y: number }> = [];
  let enemySpawns: Array<{ x: number; y: number }> = [];
  const torches: Torch[] = [];
  const decor: MapDecor[] = [];

  if (floor === 1) {
    // FLOOR 1: Cathedral Nave with side alcoves, 4 carved pillars & Enchanting Altar
    const corners: Array<[number, number]> = [
      [1, 2], [2, 2], [1, 3],
      [cols - 2, 2], [cols - 3, 2], [cols - 2, 3],
      [1, rows - 2], [2, rows - 2],
      [cols - 2, rows - 2], [cols - 3, rows - 2],
    ];
    for (const [cx, cy] of corners) setTile(cx, cy, 'wall');

    // Symmetrical nave pillars
    const pillars: Array<[number, number]> = [
      [8, 6], [9, 6],
      [cols - 10, 6], [cols - 9, 6],
      [8, 13], [9, 13],
      [cols - 10, 13], [cols - 9, 13],
    ];
    for (const [px, py] of pillars) setTile(px, py, 'pillar');

    // Subtle biome hazard pockets near far walls
    const hazards: Array<[number, number]> = [
      [4, 4], [5, 4], [4, 5],
      [cols - 5, 4], [cols - 6, 4], [cols - 5, 5],
      [4, rows - 4], [cols - 5, rows - 4],
    ];
    for (const [hx, hy] of hazards) setTile(hx, hy, 'hazard');

    heroSpawn = { x: (cols / 2) * ts, y: 11 * ts };
    portalPos = { x: (cols / 2) * ts, y: 4.5 * ts };
    altarPos = { x: (cols / 2) * ts, y: 15.8 * ts };
    chestSpawns = [
      { x: 3.5 * ts, y: 10 * ts },
      { x: (cols - 3.5) * ts, y: 10 * ts },
    ];
    enemySpawns = [
      { x: 6.5 * ts, y: 4.5 * ts },
      { x: (cols - 6.5) * ts, y: 4.5 * ts },
      { x: 6.5 * ts, y: 16.5 * ts },
      { x: (cols - 6.5) * ts, y: 16.5 * ts },
      { x: 12 * ts, y: 3.8 * ts },
      { x: (cols - 12) * ts, y: 3.8 * ts },
      { x: 3.5 * ts, y: 7.2 * ts },
      { x: (cols - 3.5) * ts, y: 7.2 * ts },
      { x: 3.5 * ts, y: 13.5 * ts },
      { x: (cols - 3.5) * ts, y: 13.5 * ts },
    ];

    torches.push(
      { x: 6 * ts, y: 1.85 * ts, phase: 0.2 },
      { x: (cols / 2) * ts, y: 1.85 * ts, phase: 1.1 },
      { x: (cols - 6) * ts, y: 1.85 * ts, phase: 2.3 },
      { x: 1.6 * ts, y: 10 * ts, phase: 3.0 },
      { x: (cols - 1.6) * ts, y: 10 * ts, phase: 4.1 },
      { x: 9 * ts, y: 13.3 * ts, phase: 1.9 },
      { x: (cols - 9) * ts, y: 13.3 * ts, phase: 5.0 },
      { x: 12.5 * ts, y: 15.8 * ts, phase: 2.8 },
      { x: (cols - 12.5) * ts, y: 15.8 * ts, phase: 3.6 }
    );
  } else if (floor === 2) {
    // FLOOR 2: 4 Interconnected Chambers with wide gothic archways
    const midX = Math.floor(cols / 2); // 16
    const midY = Math.floor(rows / 2); // 11

    // Vertical dividing wall with 3-tile wide central & outer passages
    for (let y = 2; y < rows - 1; y++) {
      const inPassage = (y >= midY - 1 && y <= midY + 1) || y <= 4 || y >= rows - 4;
      if (!inPassage) {
        setTile(midX - 1, y, 'wall');
        setTile(midX, y, 'wall');
      }
    }
    // Horizontal dividing wall with wide openings
    for (let x = 1; x < cols - 1; x++) {
      const inPassage =
        (x >= midX - 2 && x <= midX + 1) ||
        (x >= 5 && x <= 7) ||
        (x >= cols - 8 && x <= cols - 6);
      if (!inPassage) {
        setTile(x, midY, 'wall');
      }
    }

    // Center crossroad carved open cleanly for fighting & Enchanting Altar
    for (let y = midY - 3; y <= midY + 3; y++) {
      for (let x = midX - 3; x <= midX + 2; x++) {
        setTile(x, y, 'floor');
      }
    }

    // Decorative corner pillars inside each chamber
    setTile(4, 4, 'pillar');
    setTile(cols - 5, 4, 'pillar');
    setTile(4, rows - 5, 'pillar');
    setTile(cols - 5, rows - 5, 'pillar');

    // Biome hazard strips along outer walls
    setTile(2, 8, 'hazard');
    setTile(2, 9, 'hazard');
    setTile(cols - 3, 13, 'hazard');
    setTile(cols - 3, 14, 'hazard');
    setTile(10, 3, 'hazard');
    setTile(cols - 11, rows - 4, 'hazard');

    heroSpawn = { x: midX * ts, y: (midY + 0.5) * ts };
    portalPos = { x: midX * ts, y: 3.6 * ts };
    altarPos = { x: midX * ts, y: (rows - 3.6) * ts };
    chestSpawns = [
      { x: 3.2 * ts, y: 6.2 * ts },
      { x: (cols - 3.2) * ts, y: 6.2 * ts },
      { x: 3.2 * ts, y: (rows - 3.2) * ts },
    ];
    enemySpawns = [
      { x: 6.5 * ts, y: 5.5 * ts },
      { x: (cols - 6.5) * ts, y: 5.5 * ts },
      { x: 6.5 * ts, y: 16.5 * ts },
      { x: (cols - 6.5) * ts, y: 16.5 * ts },
      { x: 11 * ts, y: 6.5 * ts },
      { x: (cols - 11) * ts, y: 6.5 * ts },
      { x: 11 * ts, y: 15.5 * ts },
      { x: (cols - 11) * ts, y: 15.5 * ts },
      { x: midX * ts, y: 6.0 * ts },
      { x: midX * ts, y: 15.5 * ts },
    ];

    torches.push(
      { x: 8 * ts, y: 1.85 * ts, phase: 0.4 },
      { x: (cols - 8) * ts, y: 1.85 * ts, phase: 1.6 },
      { x: 1.6 * ts, y: 6.5 * ts, phase: 2.1 },
      { x: (cols - 1.6) * ts, y: 6.5 * ts, phase: 3.3 },
      { x: 1.6 * ts, y: 15.5 * ts, phase: 4.5 },
      { x: (cols - 1.6) * ts, y: 15.5 * ts, phase: 5.2 },
      { x: (midX - 3.5) * ts, y: (midY - 2) * ts, phase: 0.9 },
      { x: (midX + 3.5) * ts, y: (midY - 2) * ts, phase: 2.7 },
      { x: (midX - 3.5) * ts, y: (midY + 3) * ts, phase: 3.9 },
      { x: (midX + 3.5) * ts, y: (midY + 3) * ts, phase: 1.4 }
    );
  } else {
    // FLOOR 3: Octagonal Boss Sanctum
    const cut = 5;
    for (let y = 2; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        const dTL = x + (y - 1);
        const dTR = cols - 1 - x + (y - 1);
        const dBL = x + (rows - 1 - y);
        const dBR = cols - 1 - x + (rows - 1 - y);
        if (dTL < cut + 2 || dTR < cut + 2 || dBL < cut + 1 || dBR < cut + 1) {
          setTile(x, y, 'wall');
        }
      }
    }

    // 4 tactical cover pillars around central boss arena
    setTile(8, 7, 'pillar');
    setTile(cols - 9, 7, 'pillar');
    setTile(8, 13, 'pillar');
    setTile(cols - 9, 13, 'pillar');

    // Dramatic molten/acid edge fissures around boss sanctum
    for (let x = 10; x <= cols - 11; x += 3) {
      setTile(x, 3, 'hazard');
      setTile(x, rows - 3, 'hazard');
    }

    heroSpawn = { x: (cols / 2) * ts, y: 14.5 * ts };
    portalPos = { x: (cols / 2) * ts, y: 4.5 * ts };
    altarPos = { x: 4.5 * ts, y: 10.5 * ts };
    chestSpawns = [
      { x: (cols - 4.5) * ts, y: 10.5 * ts },
      { x: (cols / 2) * ts, y: 16.5 * ts },
    ];
    enemySpawns = [
      { x: (cols / 2) * ts, y: 7.2 * ts }, // Boss dais
      { x: 10.5 * ts, y: 6.5 * ts },
      { x: (cols - 10.5) * ts, y: 6.5 * ts },
      { x: 6.5 * ts, y: 10.5 * ts },
      { x: (cols - 6.5) * ts, y: 10.5 * ts },
    ];

    torches.push(
      { x: (cols / 2 - 4) * ts, y: 1.85 * ts, phase: 0.3 },
      { x: (cols / 2 + 4) * ts, y: 1.85 * ts, phase: 1.5 },
      { x: 8.5 * ts, y: 7.3 * ts, phase: 2.2 },
      { x: (cols - 8.5) * ts, y: 7.3 * ts, phase: 3.1 },
      { x: 8.5 * ts, y: 13.3 * ts, phase: 4.0 },
      { x: (cols - 8.5) * ts, y: 13.3 * ts, phase: 4.8 },
      { x: 2.5 * ts, y: 10.5 * ts, phase: 5.5 },
      { x: (cols - 2.5) * ts, y: 10.5 * ts, phase: 0.8 }
    );
  }

  // Ensure key points are always walkable floor tiles
  const clearTile = (pos: { x: number; y: number }) => {
    const tx = Math.floor(pos.x / ts);
    const ty = Math.floor(pos.y / ts);
    setTile(tx, ty, 'floor');
  };
  clearTile(heroSpawn);
  clearTile(portalPos);
  if (altarPos) clearTile(altarPos);
  for (const c of chestSpawns) clearTile(c);
  for (const e of enemySpawns) clearTile(e);

  // Scatter atmospheric biome props on walkable tiles
  for (let i = 0; i < 14; i++) {
    const tx = 3 + (hash2d(i, floor, salt * 7) % (cols - 6));
    const ty = 3 + (hash2d(floor, i, salt * 11) % (rows - 6));
    if (tiles[tileIndex(cols, tx, ty)] !== 'floor') continue;
    const px = (tx + 0.5) * ts;
    const py = (ty + 0.5) * ts;
    if (Math.hypot(px - heroSpawn.x, py - heroSpawn.y) < ts * 2.5) continue;
    if (Math.hypot(px - portalPos.x, py - portalPos.y) < ts * 2) continue;
    if (altarPos && Math.hypot(px - altarPos.x, py - altarPos.y) < ts * 2) continue;
    decor.push({
      x: px,
      y: py,
      kind: biomeDecorKind(worldId, i),
      variant: hash2d(tx, ty, i) % 3,
    });
  }

  const explored = new Uint8Array(cols * rows);

  return {
    worldId,
    floor,
    layoutName,
    cols,
    rows,
    tileSize: ts,
    width: cols * ts,
    height: rows * ts,
    tiles,
    variants,
    explored,
    decor,
    torches,
    heroSpawn,
    portalPos,
    altarPos,
    chestSpawns,
    enemySpawns,
  };
}

export function getTile(map: CryptMap, tx: number, ty: number): TileKind {
  if (tx < 0 || tx >= map.cols || ty < 0 || ty >= map.rows) return 'wall';
  return map.tiles[tileIndex(map.cols, tx, ty)];
}

export function isSolidTile(map: CryptMap, tx: number, ty: number): boolean {
  const t = getTile(map, tx, ty);
  return t === 'wall' || t === 'pillar';
}

export function isPointSolid(map: CryptMap, x: number, y: number): boolean {
  const tx = Math.floor(x / map.tileSize);
  const ty = Math.floor(y / map.tileSize);
  return isSolidTile(map, tx, ty);
}

export function isHazardAt(map: CryptMap, x: number, y: number): boolean {
  const tx = Math.floor(x / map.tileSize);
  const ty = Math.floor(y / map.tileSize);
  return getTile(map, tx, ty) === 'hazard';
}

export function revealFog(map: CryptMap, x: number, y: number, radiusTiles = 6): void {
  const cx = Math.floor(x / map.tileSize);
  const cy = Math.floor(y / map.tileSize);
  const r2 = radiusTiles * radiusTiles;
  const minX = Math.max(0, cx - radiusTiles);
  const maxX = Math.min(map.cols - 1, cx + radiusTiles);
  const minY = Math.max(0, cy - radiusTiles);
  const maxY = Math.min(map.rows - 1, cy + radiusTiles);

  for (let ty = minY; ty <= maxY; ty++) {
    for (let tx = minX; tx <= maxX; tx++) {
      const dx = tx - cx;
      const dy = ty - cy;
      if (dx * dx + dy * dy <= r2) {
        map.explored[tileIndex(map.cols, tx, ty)] = 1;
      }
    }
  }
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
