import { X } from 'lucide-react';
import { useRef, type PointerEvent, type ReactNode } from 'react';
import type { BoardItem } from '../types/board';
import { Thumbtack } from './Thumbtack';

interface BoardCardProps {
  item: BoardItem;
  zoom: number;
  className: string;
  backgroundColor?: string;
  isActiveTack: boolean;
  isConnected: boolean;
  onMove: (id: string, x: number, y: number) => void;
  onResize: (id: string, width: number, height: number) => void;
  onFocus: (id: string) => void;
  onDelete: (id: string) => void;
  onTackClick: (id: string) => void;
  children: ReactNode;
}

export function BoardCard({
  item,
  zoom,
  className,
  backgroundColor,
  isActiveTack,
  isConnected,
  onMove,
  onResize,
  onFocus,
  onDelete,
  onTackClick,
  children,
}: BoardCardProps) {
  const dragRef = useRef<{
    pointerId: number;
    startScreenX: number;
    startScreenY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const resizeRef = useRef<{
    pointerId: number;
    startScreenX: number;
    startScreenY: number;
    origWidth: number;
    origHeight: number;
  } | null>(null);

  const handlePointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('input, textarea, button')) return;

    e.stopPropagation();
    onFocus(item.id);
    e.currentTarget.setPointerCapture(e.pointerId);

    dragRef.current = {
      pointerId: e.pointerId,
      startScreenX: e.clientX,
      startScreenY: e.clientY,
      origX: item.x,
      origY: item.y,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = (e.clientX - drag.startScreenX) / zoom;
    const dy = (e.clientY - drag.startScreenY) / zoom;
    onMove(item.id, drag.origX + dx, drag.origY + dy);
  };

  const handlePointerUp = (e: PointerEvent<HTMLElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      dragRef.current = null;
    }
  };

  const handleResizePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onFocus(item.id);
    e.currentTarget.setPointerCapture(e.pointerId);

    resizeRef.current = {
      pointerId: e.pointerId,
      startScreenX: e.clientX,
      startScreenY: e.clientY,
      origWidth: item.width,
      origHeight: item.height,
    };
  };

  const handleResizePointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const resize = resizeRef.current;
    if (!resize || resize.pointerId !== e.pointerId) return;

    const dx = (e.clientX - resize.startScreenX) / zoom;
    const dy = (e.clientY - resize.startScreenY) / zoom;
    onResize(item.id, resize.origWidth + dx, resize.origHeight + dy);
  };

  const handleResizePointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    if (resizeRef.current?.pointerId === e.pointerId) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      resizeRef.current = null;
    }
  };

  return (
    <article
      className={className}
      style={{
        width: `${item.width}px`,
        height: item.kind === 'note' ? `${item.height}px` : undefined,
        backgroundColor,
        transform: `translate3d(${item.x}px, ${item.y}px, 0) rotate(${item.rotation}deg)`,
        zIndex: item.zIndex,
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <Thumbtack
        isActive={isActiveTack}
        isConnected={isConnected}
        onClick={() => onTackClick(item.id)}
      />

      <button
        type="button"
        className="card-delete-btn"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onDelete(item.id);
        }}
        title="Remove item"
        aria-label="Remove item"
      >
        <X size={13} strokeWidth={2.5} />
      </button>

      {children}

      <button
        type="button"
        className="card-resize-handle"
        onPointerDown={handleResizePointerDown}
        onPointerMove={handleResizePointerMove}
        onPointerUp={handleResizePointerUp}
        onPointerCancel={handleResizePointerUp}
        title="Drag to resize"
        aria-label="Resize"
      />
    </article>
  );
}
