import type { BoardItem, Point, Viewport } from '../types/board';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function screenToWorld(screen: Point, viewport: Viewport): Point {
  return {
    x: (screen.x - viewport.x) / viewport.zoom,
    y: (screen.y - viewport.y) / viewport.zoom,
  };
}

export function worldToScreen(world: Point, viewport: Viewport): Point {
  return {
    x: world.x * viewport.zoom + viewport.x,
    y: world.y * viewport.zoom + viewport.y,
  };
}

export function getTackWorldPosition(item: BoardItem): Point {
  const centerX = item.x + item.width / 2;
  const centerY = item.y + item.height / 2;

  const localDx = 0;
  const localDy = -item.height / 2 + 14;
  const rad = (item.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  return {
    x: centerX + localDx * cos - localDy * sin,
    y: centerY + localDx * sin + localDy * cos,
  };
}
