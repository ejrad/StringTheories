import { useState } from 'react';
import type { NoteItem } from '../types/board';
import { BoardCard } from './BoardCard';

interface StickyNoteProps {
  item: NoteItem;
  zoom: number;
  isActiveTack: boolean;
  isConnected: boolean;
  onMove: (id: string, x: number, y: number) => void;
  onResize: (id: string, width: number, height: number) => void;
  onFocus: (id: string) => void;
  onDelete: (id: string) => void;
  onTackClick: (id: string) => void;
  onTextChange: (id: string, text: string) => void;
  onFontSizeChange: (id: string, fontSize: number) => void;
}

export function StickyNote({
  item,
  zoom,
  isActiveTack,
  isConnected,
  onMove,
  onResize,
  onFocus,
  onDelete,
  onTackClick,
  onTextChange,
  onFontSizeChange,
}: StickyNoteProps) {
  const [isEditing, setIsEditing] = useState(false);

  return (
    <BoardCard
      item={item}
      zoom={zoom}
      className="sticky-note"
      backgroundColor={item.color}
      isActiveTack={isActiveTack}
      isConnected={isConnected}
      onMove={onMove}
      onResize={onResize}
      onFocus={onFocus}
      onDelete={onDelete}
      onTackClick={onTackClick}
    >
      <textarea
        className="sticky-note__textarea"
        style={{ fontSize: `${item.fontSize}px` }}
        value={item.text}
        placeholder="Write a note..."
        onFocus={() => setIsEditing(true)}
        onBlur={() => setIsEditing(false)}
        onChange={(e) => onTextChange(item.id, e.target.value)}
        onPointerDown={(e) => e.stopPropagation()}
      />

      {isEditing && (
        <div
          className="sticky-note__font-bar"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          <button
            type="button"
            className="sticky-note__font-btn"
            onClick={() => onFontSizeChange(item.id, item.fontSize - 2)}
            title="Decrease font size"
            aria-label="Decrease font size"
          >
            A-
          </button>
          <span className="sticky-note__font-value">
            {Math.round(item.fontSize)}px
          </span>
          <button
            type="button"
            className="sticky-note__font-btn"
            onClick={() => onFontSizeChange(item.id, item.fontSize + 2)}
            title="Increase font size"
            aria-label="Increase font size"
          >
            A+
          </button>
        </div>
      )}
    </BoardCard>
  );
}
