import type { Point } from '../types/board';

export interface VerletNode {
  x: number;
  y: number;
  oldX: number;
  oldY: number;
}

export interface VerletRope {
  nodes: VerletNode[];
  segmentLength: number;
}

export interface RopeStepOptions {
  gravity?: number;
  damping?: number;
  iterations?: number;
  slack?: number;
  minSegmentLength?: number;
  keepSegmentLength?: boolean;
  cursorVelocity?: Point;
}

export interface RopeDrawOptions {
  color: string;
  lineWidth?: number;
  shadowColor?: string;
  alpha?: number;
}

const DEFAULT_SEGMENTS = 18;

export function createRope(
  start: Point,
  end: Point,
  segments = DEFAULT_SEGMENTS
): VerletRope {
  const nodes: VerletNode[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = start.x + (end.x - start.x) * t;
    const y = start.y + (end.y - start.y) * t;
    nodes.push({ x, y, oldX: x, oldY: y });
  }

  const dist = Math.hypot(end.x - start.x, end.y - start.y);
  const segmentLength = Math.max(4, (dist * 1.03) / segments);

  return { nodes, segmentLength };
}

export function stepRope(
  rope: VerletRope,
  start: Point | null,
  end: Point | null,
  options: RopeStepOptions = {}
): void {
  const {
    gravity = 0.42,
    damping = 0.965,
    iterations = 10,
    slack = 1.035,
    minSegmentLength = 4,
    keepSegmentLength = false,
    cursorVelocity,
  } = options;

  const { nodes } = rope;
  const count = nodes.length;
  if (count < 2) return;

  if (!keepSegmentLength && start && end) {
    const dist = Math.hypot(end.x - start.x, end.y - start.y);
    const targetSegmentLength = Math.max(
      minSegmentLength,
      (dist * slack) / (count - 1)
    );
    rope.segmentLength += (targetSegmentLength - rope.segmentLength) * 0.25;
  }

  const firstFree = start ? 1 : 0;
  const lastFree = end ? count - 2 : count - 1;
  for (let i = firstFree; i <= lastFree; i++) {
    const node = nodes[i];
    const vx = (node.x - node.oldX) * damping;
    const vy = (node.y - node.oldY) * damping;

    node.oldX = node.x;
    node.oldY = node.y;

    let impulseX = 0;
    let impulseY = 0;
    if (cursorVelocity) {
      const weight = (i / (count - 1)) * 0.14;
      impulseX = cursorVelocity.x * weight;
      impulseY = cursorVelocity.y * weight;
    }

    node.x += vx + impulseX;
    node.y += vy + gravity + impulseY;
  }

  for (let iter = 0; iter < iterations; iter++) {
    if (start) {
      nodes[0].x = start.x;
      nodes[0].y = start.y;
    }
    if (end) {
      nodes[count - 1].x = end.x;
      nodes[count - 1].y = end.y;
    }

    for (let i = 0; i < count - 1; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const currentDist = Math.hypot(dx, dy) || 0.0001;
      const diff = (currentDist - rope.segmentLength) / currentDist;

      const aPinned = Boolean(start) && i === 0;
      const bPinned = Boolean(end) && i + 1 === count - 1;

      if (aPinned && bPinned) continue;
      if (aPinned) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else if (bPinned) {
        a.x += dx * diff;
        a.y += dy * diff;
      } else {
        const half = diff * 0.5;
        a.x += dx * half;
        a.y += dy * half;
        b.x -= dx * half;
        b.y -= dy * half;
      }
    }
  }

  if (start) {
    nodes[0].x = start.x;
    nodes[0].y = start.y;
  }
  if (end) {
    nodes[count - 1].x = end.x;
    nodes[count - 1].y = end.y;
  }
}

function traceSmoothCurve(
  ctx: CanvasRenderingContext2D,
  nodes: VerletNode[]
): void {
  if (nodes.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(nodes[0].x, nodes[0].y);

  for (let i = 1; i < nodes.length - 1; i++) {
    const midX = (nodes[i].x + nodes[i + 1].x) * 0.5;
    const midY = (nodes[i].y + nodes[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(nodes[i].x, nodes[i].y, midX, midY);
  }

  const last = nodes[nodes.length - 1];
  ctx.lineTo(last.x, last.y);
}

export function drawRope(
  ctx: CanvasRenderingContext2D,
  rope: VerletRope,
  options: RopeDrawOptions
): void {
  const {
    color,
    lineWidth = 2.6,
    shadowColor = 'rgba(20, 12, 6, 0.42)',
    alpha = 1,
  } = options;

  if (rope.nodes.length < 2 || alpha <= 0) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.save();
  ctx.translate(2.5, 4.5);
  traceSmoothCurve(ctx, rope.nodes);
  ctx.strokeStyle = shadowColor;
  ctx.lineWidth = lineWidth + 0.8;
  ctx.stroke();
  ctx.restore();

  traceSmoothCurve(ctx, rope.nodes);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.stroke();

  traceSmoothCurve(ctx, rope.nodes);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = Math.max(0.8, lineWidth * 0.3);
  ctx.stroke();

  ctx.restore();
}

function pointToSegmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);

  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq)
  );
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

export function distanceToRope(rope: VerletRope, point: Point): number {
  let minDist = Infinity;
  const { nodes } = rope;
  for (let i = 0; i < nodes.length - 1; i++) {
    const d = pointToSegmentDistance(point, nodes[i], nodes[i + 1]);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

export function findClosestNodeIndex(rope: VerletRope, point: Point): number {
  const { nodes } = rope;
  if (nodes.length <= 2) return 1;

  let bestIndex = 1;
  let bestDist = Infinity;
  for (let i = 1; i < nodes.length - 1; i++) {
    const d = Math.hypot(nodes[i].x - point.x, nodes[i].y - point.y);
    if (d < bestDist) {
      bestDist = d;
      bestIndex = i;
    }
  }
  return bestIndex;
}

export function splitRopeAt(
  rope: VerletRope,
  splitIndex: number
): [VerletRope, VerletRope] {
  const clamped = Math.max(1, Math.min(rope.nodes.length - 2, splitIndex));
  const leftNodes = rope.nodes
    .slice(0, clamped + 1)
    .map((n) => ({ ...n }));
  const rightNodes = rope.nodes
    .slice(clamped)
    .map((n) => ({ ...n }));

  return [
    { nodes: leftNodes, segmentLength: rope.segmentLength },
    { nodes: rightNodes, segmentLength: rope.segmentLength },
  ];
}
