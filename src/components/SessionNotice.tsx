import { X } from 'lucide-react';

interface SessionNoticeProps {
  isFadingOut: boolean;
  offsetAboveStatus: boolean;
  onDismiss: () => void;
}

export function SessionNotice({
  isFadingOut,
  offsetAboveStatus,
  onDismiss,
}: SessionNoticeProps) {
  return (
    <div
      className={`session-notice ${
        isFadingOut ? 'session-notice--hiding' : 'session-notice--visible'
      } ${offsetAboveStatus ? 'session-notice--lifted' : ''}`}
      role="status"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <span className="session-notice__text">
        This board is local-session only — nothing is saved yet.{' '}
        <a
          href="https://github.com/ejrad/StringTheories"
          target="_blank"
          rel="noopener noreferrer"
          className="session-notice__link"
        >
          Star the repository
        </a>{' '}
        to follow future updates.
      </span>
      <button
        type="button"
        className="session-notice__close"
        onClick={onDismiss}
        title="Dismiss"
        aria-label="Dismiss notification"
      >
        <X size={14} strokeWidth={2.5} />
      </button>
    </div>
  );
}
