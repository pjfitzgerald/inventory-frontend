import { useEffect, useRef, useState } from 'react';

export interface ToastState {
  message: string;
  // When present, the toast offers an Undo button that calls this. The toast
  // dismisses itself as soon as the action is started.
  onUndo?: () => void | Promise<void>;
}

interface ToastProps extends ToastState {
  darkMode?: boolean;
  onDismiss: () => void;
  // How long before it fades on its own. Deliberately generous: this is the
  // only window in which a delete can be taken back without opening the
  // recycle bin.
  durationMs?: number;
}

export function Toast({ message, onUndo, darkMode = false, onDismiss, durationMs = 9000 }: ToastProps) {
  const [busy, setBusy] = useState(false);
  // Kept in a ref so restarting the timer doesn't need the latest callback
  // identity — the parent re-creates onDismiss on every render.
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  useEffect(() => {
    const timer = window.setTimeout(() => dismissRef.current(), durationMs);
    return () => window.clearTimeout(timer);
    // A new message means a new toast, so the countdown starts again.
  }, [message, durationMs]);

  const handleUndo = async () => {
    if (!onUndo || busy) return;
    setBusy(true);
    try {
      await onUndo();
    } finally {
      dismissRef.current();
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-4 flex justify-center px-4 pointer-events-none z-50"
    >
      <div
        className={`animate-toast-in pointer-events-auto flex items-center gap-4 rounded-lg shadow-lg px-4 py-3 max-w-md w-full sm:w-auto ${
          darkMode
            ? 'bg-sepia-800 text-sepia-100 border border-sepia-600'
            : 'bg-gray-900 text-white'
        }`}
      >
        <span className="text-sm flex-1">{message}</span>
        {onUndo && (
          <button
            onClick={handleUndo}
            disabled={busy}
            className="text-sm font-medium text-accent hover:text-accent-hover disabled:opacity-60"
          >
            {busy ? 'Undoing…' : 'Undo'}
          </button>
        )}
        <button
          onClick={onDismiss}
          aria-label="Dismiss"
          className={`text-lg leading-none ${darkMode ? 'text-sepia-400 hover:text-sepia-200' : 'text-gray-400 hover:text-white'}`}
        >
          &times;
        </button>
      </div>
    </div>
  );
}
