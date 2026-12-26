import type { Enemy } from './types';

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function isTargetInArc(
  originX: number,
  originY: number,
  aimAngle: number,
  targetX: number,
  targetY: number,
  range: number,
  halfArcRad: number
): boolean {
  const dx = targetX - originX;
  const dy = targetY - originY;
  const dist = Math.hypot(dx, dy);
  if (dist > range) return false;
  if (dist < 4) return true;
  const angleToTarget = Math.atan2(dy, dx);
  const diff = Math.abs(normalizeAngle(angleToTarget - aimAngle));
  return diff <= halfArcRad;
}

export function findNearestEnemy(
  enemies: readonly Enemy[],
  x: number,
  y: number,
  maxRange: number
): Enemy | null {
  let best: Enemy | null = null;
  let bestDistSq = maxRange * maxRange;
  for (const enemy of enemies) {
    const dx = enemy.x - x;
    const dy = enemy.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 <= bestDistSq) {
      bestDistSq = d2;
      best = enemy;
    }
  }
  return best;
}
