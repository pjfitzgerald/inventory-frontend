import { useEffect, useState } from 'react';
import { api, Item } from '../services/api';

interface RecycleBinModalProps {
  darkMode?: boolean;
  onClose: () => void;
  // Called after anything is restored, so the main list can refetch.
  onRestored: () => void;
  // Asks the app to raise its confirm modal — emptying the bin is the one
  // action here that can't be taken back.
  onConfirmPurge: (count: number, purge: () => void) => void;
}

// The recycle bin for the active inventory. Deletes land here rather than
// disappearing, and stay restorable until the retention window passes; the
// API reports that window rather than the client assuming it.
export function RecycleBinModal({ darkMode = false, onClose, onRestored, onConfirmPurge }: RecycleBinModalProps) {
  const [items, setItems] = useState<Item[]>([]);
  const [retentionDays, setRetentionDays] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const { items: binned, retention_days } = await api.getTrash();
      setItems(binned);
      setRetentionDays(retention_days);
    } catch {
      setError('Could not load the recycle bin.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const restore = async (item: Item) => {
    setBusyId(item.id);
    try {
      await api.restoreItem(item.id);
      setItems(prev => prev.filter(i => i.id !== item.id));
      onRestored();
    } catch {
      setError(`Could not restore "${item.name}".`);
    } finally {
      setBusyId(null);
    }
  };

  const purge = () => {
    onConfirmPurge(items.length, async () => {
      try {
        await api.purgeTrash();
        setItems([]);
      } catch {
        setError('Could not empty the recycle bin.');
      }
    });
  };

  // How long this item has left, so "restore it before it goes" is actionable
  // rather than a guess.
  const daysLeft = (item: Item): number | null => {
    if (!item.deleted_at || retentionDays === null) return null;
    const elapsedMs = Date.now() - new Date(item.deleted_at).getTime();
    return Math.max(0, retentionDays - Math.floor(elapsedMs / 86_400_000));
  };

  const surface = darkMode ? 'bg-sepia-900 text-sepia-100' : 'bg-white';
  const muted = darkMode ? 'text-sepia-400' : 'text-gray-500';
  const divider = darkMode ? 'border-sepia-700' : 'border-gray-200';

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Recycle bin"
        onClick={(e) => e.stopPropagation()}
        className={`rounded-lg shadow-xl max-w-lg w-full max-h-[85vh] flex flex-col ${surface}`}
      >
        <div className={`p-4 border-b flex justify-between items-center ${divider}`}>
          <h2 className="text-lg font-semibold">Recycle Bin</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className={`text-xl ${muted} hover:opacity-80`}
          >
            &times;
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1 space-y-3">
          {retentionDays !== null && (
            <p className={`text-sm ${muted}`}>
              Deleted items stay here for {retentionDays} days, then go for good.
            </p>
          )}
          {error && <p className="text-sm text-red-500">{error}</p>}
          {loading && <p className={`text-sm ${muted}`}>Loading…</p>}
          {!loading && items.length === 0 && (
            <p className={`text-sm ${muted}`}>The recycle bin is empty.</p>
          )}
          {items.map(item => {
            const remaining = daysLeft(item);
            return (
              <div
                key={item.id}
                className={`flex items-center justify-between gap-3 py-2 border-b last:border-b-0 ${divider}`}
              >
                <div className="min-w-0">
                  <div className="font-medium truncate" title={item.name}>{item.name}</div>
                  <div className={`text-xs truncate ${muted}`}>
                    {item.current_location || 'No location'}
                    {remaining !== null && (
                      <> · {remaining === 0 ? 'purged soon' : `${remaining} day${remaining === 1 ? '' : 's'} left`}</>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => restore(item)}
                  disabled={busyId === item.id}
                  className="shrink-0 px-3 py-1 text-sm rounded text-accent hover:bg-accent-bg disabled:opacity-60"
                >
                  {busyId === item.id ? 'Restoring…' : 'Restore'}
                </button>
              </div>
            );
          })}
        </div>

        <div className={`p-4 border-t flex justify-between items-center gap-3 ${divider} ${darkMode ? 'bg-sepia-800' : 'bg-gray-50'}`}>
          <button
            onClick={purge}
            disabled={items.length === 0}
            className="px-3 py-2 text-sm text-red-600 hover:text-red-700 disabled:opacity-40 disabled:hover:text-red-600"
          >
            Empty recycle bin
          </button>
          <button
            onClick={onClose}
            className={`px-4 py-2 rounded text-white bg-accent hover:bg-accent-hover`}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
