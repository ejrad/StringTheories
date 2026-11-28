import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import {
  createRope,
  distanceToRope,
  drawRope,
  findClosestNodeIndex,
  splitRopeAt,
  stepRope,
  type VerletRope,
} from '../physics/verletString';
import type {
  ActiveString,
  BoardItem,
  Point,
  StringLink,
  Viewport,
} from '../types/board';
import { getTackWorldPosition, screenToWorld } from '../utils/coordinates';

interface StringCanvasProps {
  items: BoardItem[];
  links: StringLink[];
  activeString: ActiveString | null;
  viewport: Viewport;
  isScissorMode: boolean;
  onSnipLink: (linkId: string) => void;
  onExitScissorMode: () => void;
}

interface StoredRope {
  rope: VerletRope;
  fromId: string;
  toId: string;
  color: string;
}

interface DanglingRope {
  rope: VerletRope;
  fromId: string | null;
  toId: string | null;
  color: string;
  createdAt: number;
}

const FADE_DELAY_MS = 800;
const FADE_DURATION_MS = 550;

export function StringCanvas({
  items,
  links,
  activeString,
  viewport,
  isScissorMode,
  onSnipLink,
  onExitScissorMode,
}: StringCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ropesRef = useRef<Map<string, StoredRope>>(new Map());
  const danglingRef = useRef<DanglingRope[]>([]);
  const snippedIdsRef = useRef<Set<string>>(new Set());
  const activeRopeRef = useRef<{ fromId: string; rope: VerletRope } | null>(
    null
  );
  const prevCursorRef = useRef<Point | null>(null);
  const [hoveredLinkId, setHoveredLinkId] = useState<string | null>(null);

  const activeHoveredId = isScissorMode ? hoveredLinkId : null;

  const stateRef = useRef({
    items,
    links,
    activeString,
    viewport,
    hoveredLinkId: activeHoveredId,
  });
  useEffect(() => {
    stateRef.current = {
      items,
      links,
      activeString,
      viewport,
      hoveredLinkId: activeHoveredId,
    };
  }, [items, links, activeString, viewport, activeHoveredId]);

  const findLinkAtClientPoint = useCallback(
    (
      clientX: number,
      clientY: number
    ): { id: string; worldPt: Point } | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const worldPt = screenToWorld(
        { x: clientX - rect.left, y: clientY - rect.top },
        viewport
      );
      const hitThreshold = 12 / viewport.zoom;

      let closestId: string | null = null;
      let closestDist = hitThreshold;

      for (const [id, stored] of ropesRef.current.entries()) {
        const dist = distanceToRope(stored.rope, worldPt);
        if (dist < closestDist) {
          closestDist = dist;
          closestId = id;
        }
      }
      return closestId ? { id: closestId, worldPt } : null;
    },
    [viewport]
  );

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!isScissorMode || e.button !== 0) return;
    e.stopPropagation();
    const hit = findLinkAtClientPoint(e.clientX, e.clientY);
    if (!hit) return;

    const stored = ropesRef.current.get(hit.id);
    if (stored) {
      const splitIndex = findClosestNodeIndex(stored.rope, hit.worldPt);
      const [leftRope, rightRope] = splitRopeAt(stored.rope, splitIndex);
      const now = performance.now();

      danglingRef.current.push(
        {
          rope: leftRope,
          fromId: stored.fromId,
          toId: null,
          color: stored.color,
          createdAt: now,
        },
        {
          rope: rightRope,
          fromId: null,
          toId: stored.toId,
          color: stored.color,
          createdAt: now,
        }
      );

      snippedIdsRef.current.add(hit.id);
      ropesRef.current.delete(hit.id);
    }

    onSnipLink(hit.id);
    setHoveredLinkId(null);
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!isScissorMode) return;
    const hit = findLinkAtClientPoint(e.clientX, e.clientY);
    setHoveredLinkId(hit?.id ?? null);
  };

  const handleContextMenu = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!isScissorMode) return;
    e.preventDefault();
    onExitScissorMode();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    let rafId = 0;

    const tick = () => {
      const {
        items: currItems,
        links: currLinks,
        activeString: currActive,
        viewport: currViewport,
        hoveredLinkId: currHoveredId,
      } = stateRef.current;

      const now = performance.now();
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.setTransform(
        dpr * currViewport.zoom,
        0,
        0,
        dpr * currViewport.zoom,
        currViewport.x * dpr,
        currViewport.y * dpr
      );

      const itemById = new Map<string, BoardItem>();
      for (const item of currItems) {
        itemById.set(item.id, item);
      }

      const activeIds = new Set(currLinks.map((l) => l.id));
      for (const [existingId, stored] of ropesRef.current.entries()) {
        if (!activeIds.has(existingId)) {
          if (!snippedIdsRef.current.has(existingId)) {
            danglingRef.current.push({
              rope: stored.rope,
              fromId: itemById.has(stored.fromId) ? stored.fromId : null,
              toId: itemById.has(stored.toId) ? stored.toId : null,
              color: stored.color,
              createdAt: now,
            });
          }
          snippedIdsRef.current.delete(existingId);
          ropesRef.current.delete(existingId);
        }
      }

      for (const link of currLinks) {
        const fromItem = itemById.get(link.fromId);
        const toItem = itemById.get(link.toId);
        if (!fromItem || !toItem) continue;

        const start = getTackWorldPosition(fromItem);
        const end = getTackWorldPosition(toItem);

        let stored = ropesRef.current.get(link.id);
        if (!stored) {
          const handoffRope =
            activeRopeRef.current &&
            activeRopeRef.current.fromId === link.fromId
              ? activeRopeRef.current.rope
              : createRope(start, end);
          if (
            activeRopeRef.current &&
            activeRopeRef.current.fromId === link.fromId
          ) {
            activeRopeRef.current = null;
          }
          stored = {
            rope: handoffRope,
            fromId: link.fromId,
            toId: link.toId,
            color: link.color,
          };
          ropesRef.current.set(link.id, stored);
        }

        stepRope(stored.rope, start, end, {
          gravity: 0.45,
          damping: 0.955,
          slack: 1.045,
        });

        const isHovered = currHoveredId === link.id;
        drawRope(ctx, stored.rope, {
          color: isHovered ? '#fde047' : link.color,
          lineWidth: isHovered ? 4.2 : 2.6,
        });
      }

      const remainingDangling: DanglingRope[] = [];
      for (const d of danglingRef.current) {
        const age = now - d.createdAt;
        if (age >= FADE_DELAY_MS + FADE_DURATION_MS) continue;

        const fromItem = d.fromId ? itemById.get(d.fromId) : undefined;
        const toItem = d.toId ? itemById.get(d.toId) : undefined;
        if (!fromItem) d.fromId = null;
        if (!toItem) d.toId = null;

        const start = fromItem ? getTackWorldPosition(fromItem) : null;
        const end = toItem ? getTackWorldPosition(toItem) : null;

        stepRope(d.rope, start, end, {
          gravity: 0.55,
          damping: 0.975,
          keepSegmentLength: true,
        });

        const alpha =
          age <= FADE_DELAY_MS
            ? 1
            : 1 - (age - FADE_DELAY_MS) / FADE_DURATION_MS;

        drawRope(ctx, d.rope, {
          color: d.color,
          lineWidth: 2.6,
          alpha,
        });

        remainingDangling.push(d);
      }
      danglingRef.current = remainingDangling;

      if (currActive) {
        const fromItem = itemById.get(currActive.fromId);
        if (fromItem) {
          const start = getTackWorldPosition(fromItem);
          const end = currActive.cursorWorld;

          if (
            !activeRopeRef.current ||
            activeRopeRef.current.fromId !== currActive.fromId
          ) {
            activeRopeRef.current = {
              fromId: currActive.fromId,
              rope: createRope(start, end),
            };
            prevCursorRef.current = { ...end };
          }

          const prev = prevCursorRef.current ?? end;
          const cursorVelocity = {
            x: end.x - prev.x,
            y: end.y - prev.y,
          };
          prevCursorRef.current = { ...end };

          stepRope(activeRopeRef.current.rope, start, end, {
            gravity: 0.48,
            damping: 0.96,
            slack: 1.03,
            cursorVelocity,
          });
          drawRope(ctx, activeRopeRef.current.rope, {
            color: currActive.color,
            lineWidth: 2.8,
          });
        }
      } else {
        activeRopeRef.current = null;
        prevCursorRef.current = null;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`string-canvas ${
        isScissorMode ? 'string-canvas--scissors' : ''
      } ${activeHoveredId ? 'string-canvas--snip-ready' : ''}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onContextMenu={handleContextMenu}
      aria-hidden={!isScissorMode}
    />
  );
}
