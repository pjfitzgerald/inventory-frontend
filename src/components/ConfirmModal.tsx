import React, { useRef, useEffect } from 'react';

interface ConfirmModalProps {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  confirmStyle?: 'danger' | 'primary';
  darkMode?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  confirmStyle = 'primary',
  darkMode = false,
  onConfirm,
  onCancel
}) => {
  const confirmButtonRef = useRef<HTMLButtonElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Focus the confirm button so the whole flow stays on the keyboard:
    // 'd' opens this modal, Enter/Space confirms, Esc (or Tab then Enter)
    // backs out. The modal is a deliberate second step, so defaulting to
    // confirm costs nothing in safety and saves a keystroke.
    confirmButtonRef.current?.focus();
  }, []);

  // Keep Tab inside the modal — otherwise focus escapes to the page behind it
  // and Enter would hit whatever it landed on instead of a modal button.
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onCancel();
      return;
    }
    if (e.key !== 'Tab') return;

    const focusable = containerRef.current?.querySelectorAll<HTMLButtonElement>('button');
    if (!focusable || focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      onKeyDown={handleKeyDown}
      onClick={onCancel}
      role="presentation"
    >
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`rounded-lg shadow-xl max-w-md w-full ${
          darkMode ? 'bg-sepia-900 text-sepia-100' : 'bg-white'
        }`}
      >
        <div className={`p-4 border-b ${darkMode ? 'border-sepia-700' : ''}`}>
          <h2 className="text-lg font-semibold">{title}</h2>
        </div>
        <div className="p-4">
          <p className={darkMode ? 'text-sepia-300' : 'text-gray-600'}>{message}</p>
        </div>
        <div
          className={`p-4 border-t flex justify-end gap-3 ${
            darkMode ? 'border-sepia-700 bg-sepia-800' : 'bg-gray-50'
          }`}
        >
          <button
            onClick={onCancel}
            className={`px-4 py-2 rounded focus:outline-none focus:ring-2 ${
              darkMode
                ? 'text-sepia-300 hover:text-sepia-100 focus:ring-sepia-500'
                : 'text-gray-600 hover:text-gray-800 focus:ring-gray-300'
            }`}
          >
            {cancelText}
          </button>
          <button
            ref={confirmButtonRef}
            onClick={onConfirm}
            className={`px-4 py-2 rounded text-white focus:outline-none focus:ring-2 focus:ring-offset-2 ${
              confirmStyle === 'danger'
                ? 'bg-red-500 hover:bg-red-600 focus:ring-red-500'
                : 'bg-orange-500 hover:bg-orange-600 focus:ring-orange-500'
            }`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};
