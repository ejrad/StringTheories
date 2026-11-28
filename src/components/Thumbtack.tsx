import type { MouseEvent, PointerEvent } from 'react';

interface ThumbtackProps {
  isActive: boolean;
  isConnected: boolean;
  onClick: (e: MouseEvent<HTMLButtonElement>) => void;
}

export function Thumbtack({
  isActive,
  isConnected,
  onClick,
}: ThumbtackProps) {
  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
  };

  return (
    <button
      type="button"
      className={[
        'thumbtack',
        isActive ? 'thumbtack--active' : '',
        isConnected ? 'thumbtack--connected' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onPointerDown={handlePointerDown}
      onClick={(e) => {
        e.stopPropagation();
        onClick(e);
      }}
      title={
        isActive
          ? 'String active — click another thumbtack to connect'
          : 'Click thumbtack to attach a string'
      }
      aria-label="Thumbtack"
    >
      <span className="thumbtack__pin-shadow" />
      <span className="thumbtack__head" />
    </button>
  );
}
