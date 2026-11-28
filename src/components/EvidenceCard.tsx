import type { PhotoItem } from '../types/board';
import { BoardCard } from './BoardCard';

interface EvidenceCardProps {
  item: PhotoItem;
  zoom: number;
  isActiveTack: boolean;
  isConnected: boolean;
  onMove: (id: string, x: number, y: number) => void;
  onResize: (id: string, width: number, height: number) => void;
  onFocus: (id: string) => void;
  onDelete: (id: string) => void;
  onTackClick: (id: string) => void;
  onTitleChange: (id: string, title: string) => void;
}

export function EvidenceCard({
  item,
  zoom,
  isActiveTack,
  isConnected,
  onMove,
  onResize,
  onFocus,
  onDelete,
  onTackClick,
  onTitleChange,
}: EvidenceCardProps) {
  return (
    <BoardCard
      item={item}
      zoom={zoom}
      className="evidence-card"
      isActiveTack={isActiveTack}
      isConnected={isConnected}
      onMove={onMove}
      onResize={onResize}
      onFocus={onFocus}
      onDelete={onDelete}
      onTackClick={onTackClick}
    >
      <div className="evidence-card__photo-frame">
        <img
          src={item.imageUrl}
          alt={item.title || 'Evidence photo'}
          className="evidence-card__image"
          draggable={false}
        />
      </div>

      <input
        type="text"
        className="evidence-card__caption"
        value={item.title}
        placeholder="Label evidence..."
        onChange={(e) => onTitleChange(item.id, e.target.value)}
        onPointerDown={(e) => e.stopPropagation()}
      />
    </BoardCard>
  );
}
