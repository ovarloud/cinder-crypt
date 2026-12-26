import { describe, expect, it } from 'vitest';
import {
  createCryptMap,
  isPointSolid,
  resolveCircleTileCollision,
  TILE_SIZE,
} from '../map';

describe('crypt map & collisions', () => {
  it('keeps hero, chest, portal, and enemy spawn positions walkable', () => {
    const map = createCryptMap();
    expect(isPointSolid(map, map.heroSpawn.x, map.heroSpawn.y)).toBe(false);
    expect(isPointSolid(map, map.portalPos.x, map.portalPos.y)).toBe(false);
    for (const c of map.chestSpawns) {
      expect(isPointSolid(map, c.x, c.y)).toBe(false);
    }
    for (const s of map.enemySpawns) {
      expect(isPointSolid(map, s.x, s.y)).toBe(false);
    }
  });

  it('clamps entities inside outer walls', () => {
    const map = createCryptMap();
    const res = resolveCircleTileCollision(map, -50, -50, 6);
    expect(res.x).toBeGreaterThanOrEqual(TILE_SIZE + 6);
    expect(res.y).toBeGreaterThanOrEqual(TILE_SIZE * 2 + 6);

    const resMax = resolveCircleTileCollision(map, map.width + 50, map.height + 50, 6);
    expect(resMax.x).toBeLessThanOrEqual(map.width - TILE_SIZE - 6);
    expect(resMax.y).toBeLessThanOrEqual(map.height - TILE_SIZE - 6);
  });

  it('pushes circular entities out of solid pillars without overlapping', () => {
    const map = createCryptMap();
    // Pillar sits at tile (9,7) -> pixel (144..160, 112..128)
    const insideX = 9.5 * TILE_SIZE;
    const insideY = 7.5 * TILE_SIZE;
    const resolved = resolveCircleTileCollision(map, insideX, insideY, 6);
    expect(isPointSolid(map, resolved.x, resolved.y)).toBe(false);
  });
});
