export interface Point {
  x: number;
  y: number;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

interface BaseBoardItem {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
}

export interface PhotoItem extends BaseBoardItem {
  kind: 'photo';
  imageUrl: string;
  title: string;
  aspectRatio: number;
}

export interface NoteItem extends BaseBoardItem {
  kind: 'note';
  text: string;
  color: string;
  fontSize: number;
}

export type BoardItem = PhotoItem | NoteItem;

export interface StringLink {
  id: string;
  fromId: string;
  toId: string;
  color: string;
}

export interface ActiveString {
  fromId: string;
  cursorWorld: Point;
  color: string;
}

export const STRING_COLORS = [
  { name: 'Crimson', value: '#c92a2a' },
  { name: 'Cobalt', value: '#1d4ed8' },
  { name: 'Amber', value: '#d97706' },
  { name: 'Chalk', value: '#f1f5f9' },
] as const;

export const NOTE_COLORS = [
  '#fef3a6',
  '#fed7aa',
  '#bbf7d0',
  '#bfdbfe',
] as const;
