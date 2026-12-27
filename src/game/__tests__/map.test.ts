import { describe, expect, it } from 'vitest';
import { createCryptMap, isPointSolid, resolveCircleTileCollision, TILE_SIZE } from '../map';
import { WORLD_ORDER } from '../worlds';

describe('crypt maps v2 (3 worlds x 3 floors)', () => {
  it('generates walkable spawns, altars, chests, and portals for all 9 layouts', () => {
    for (const worldId of WORLD_ORDER) {
      for (const floor of [1, 2, 3] as const) {
        const map = createCryptMap(worldId, floor);
        expect(isPointSolid(map, map.heroSpawn.x, map.heroSpawn.y)).toBe(false);
        expect(isPointSolid(map, map.portalPos.x, map.portalPos.y)).toBe(false);
        expect(map.altarPos).not.toBeNull();
        expect(isPointSolid(map, map.altarPos!.x, map.altarPos!.y)).toBe(false);
        for (const c of map.chestSpawns) {
          expect(isPointSolid(map, c.x, c.y)).toBe(false);
        }
        for (const s of map.enemySpawns) {
          expect(isPointSolid(map, s.x, s.y)).toBe(false);
        }
      }
    }
  });

  it('clamps entities inside outer walls with TILE_SIZE=32', () => {
    const map = createCryptMap('catacombs', 1);
    const res = resolveCircleTileCollision(map, -50, -50, 11);
    expect(res.x).toBeGreaterThanOrEqual(TILE_SIZE + 11);
    expect(res.y).toBeGreaterThanOrEqual(TILE_SIZE * 2 + 11);
  });
});
