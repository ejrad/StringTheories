import {
  ImagePlus,
  RotateCcw,
  Scissors,
  StickyNote,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useRef, type ChangeEvent } from 'react';
import { STRING_COLORS } from '../types/board';

interface ToolbarProps {
  zoom: number;
  selectedColor: string;
  hasStrings: boolean;
  hasItems: boolean;
  isStringActive: boolean;
  isScissorMode: boolean;
  onUploadFiles: (files: FileList) => void;
  onAddNote: () => void;
  onSelectColor: (color: string) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  onToggleScissorMode: () => void;
  onClearBoard: () => void;
}

export function Toolbar({
  zoom,
  selectedColor,
  hasStrings,
  hasItems,
  isStringActive,
  isScissorMode,
  onUploadFiles,
  onAddNote,
  onSelectColor,
  onZoomIn,
  onZoomOut,
  onResetView,
  onToggleScissorMode,
  onClearBoard,
}: ToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onUploadFiles(e.target.files);
      e.target.value = '';
    }
  };

  return (
    <>
      <header className="toolbar" onPointerDown={(e) => e.stopPropagation()}>
        <div className="toolbar__brand">
          <span className="toolbar__dot" />
          <span className="toolbar__title">Case Board</span>
        </div>

        <div className="toolbar__divider" />

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={handleFileChange}
        />
        <button
          type="button"
          className="toolbar__btn toolbar__btn--primary"
          onClick={() => fileInputRef.current?.click()}
        >
          <ImagePlus size={16} />
          <span>Pin Photo</span>
        </button>

        <button
          type="button"
          className="toolbar__btn"
          onClick={onAddNote}
          title="Add sticky note"
        >
          <StickyNote size={16} />
          <span>Add Note</span>
        </button>

        <div className="toolbar__divider" />

        <div className="toolbar__colors" role="group" aria-label="String color">
          {STRING_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              className={`color-swatch ${selectedColor === c.value ? 'color-swatch--active' : ''}`}
              style={{ backgroundColor: c.value }}
              title={`${c.name} string`}
              aria-label={`${c.name} string`}
              onClick={() => onSelectColor(c.value)}
            />
          ))}
        </div>

        <div className="toolbar__divider" />

        <div className="toolbar__zoom">
          <button
            type="button"
            className="toolbar__icon-btn"
            onClick={onZoomOut}
            title="Zoom out"
            aria-label="Zoom out"
          >
            <ZoomOut size={15} />
          </button>
          <span className="toolbar__zoom-label">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            className="toolbar__icon-btn"
            onClick={onZoomIn}
            title="Zoom in"
            aria-label="Zoom in"
          >
            <ZoomIn size={15} />
          </button>
          <button
            type="button"
            className="toolbar__icon-btn"
            onClick={onResetView}
            title="Reset view"
            aria-label="Reset view"
          >
            <RotateCcw size={15} />
          </button>
        </div>

        {(hasStrings || hasItems || isScissorMode) && (
          <div className="toolbar__divider" />
        )}

        {(hasStrings || isScissorMode) && (
          <button
            type="button"
            className={`toolbar__btn ${isScissorMode ? 'toolbar__btn--active' : ''}`}
            onClick={onToggleScissorMode}
            aria-pressed={isScissorMode}
            title="Equip scissors to snip individual strings"
          >
            <Scissors size={15} />
            <span>{isScissorMode ? 'Scissors On' : 'Scissors'}</span>
          </button>
        )}

        {hasItems && (
          <button
            type="button"
            className="toolbar__btn toolbar__btn--danger"
            onClick={onClearBoard}
            title="Clear entire board"
          >
            <Trash2 size={15} />
            <span>Clear</span>
          </button>
        )}
      </header>

      {(isStringActive || isScissorMode) && (
        <div className="status-pill" role="status">
          {isScissorMode
            ? 'Scissors equipped — click any string to snip · Esc or right-click to put away'
            : 'Click another thumbtack to connect · Esc or right-click to cancel'}
        </div>
      )}
    </>
  );
}
