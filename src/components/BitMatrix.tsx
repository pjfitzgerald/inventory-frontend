import React, { useEffect, useMemo, useState } from 'react';
import { Item, NewItem, photoUrl } from '../services/api';
import { BitCell, buildMatrix, cellId, newBitItem, pieces } from '../lib/bits';
import { TypeaheadInput } from './TypeaheadInput';
import { MapPin } from 'lucide-react';

interface BitMatrixProps {
  // Every item in the inventory, not the search results.
  items: Item[];
  darkMode: boolean;
  canEdit: boolean;
  locationSuggestions: string[];
  sublocationSuggestions: string[];
  onCreate: (item: NewItem) => Promise<void>;
  onUpdate: (item: Item) => Promise<void>;
  onDelete: (id: number) => void;
}

const OPEN_KEY = 'inventory-bits-open';

const where = (item: Item) => [item.current_location, item.sublocation].filter(Boolean).join(' › ') || 'No location';

// Collapsible "which bits do I own, and where" grid at the top of the Tools
// tab. A column per drive, a cell per size; a cell opens the list of places
// that bit lives, where spots can be added, recounted or removed.
export const BitMatrix: React.FC<BitMatrixProps> = ({
  items,
  darkMode,
  canEdit,
  locationSuggestions,
  sublocationSuggestions,
  onCreate,
  onUpdate,
  onDelete,
}) => {
  const [open, setOpen] = useState(() => localStorage.getItem(OPEN_KEY) !== 'false');
  const [openCell, setOpenCell] = useState<string | null>(null);
  const { columns, other } = useMemo(() => buildMatrix(items), [items]);
  const cells = columns.flatMap(c => c.cells);
  const standard = cells.filter(c => c.standard);
  const owned = standard.filter(c => c.items.length > 0).length;
  const active = cells.find(c => cellId(c.drive.code, c.size) === openCell) || null;

  const toggle = () => {
    setOpen(!open);
    localStorage.setItem(OPEN_KEY, String(!open));
  };

  const muted = darkMode ? 'text-sepia-400' : 'text-gray-500';

  return (
    <section className={`rounded-lg border ${darkMode ? 'border-sepia-700' : 'border-gray-200'}`}>
      <button
        onClick={toggle}
        aria-expanded={open}
        className="w-full flex items-center justify-between px-3 py-2 text-left"
      >
        <span className="font-medium">
          <span className={`inline-block w-4 ${muted}`}>{open ? '▾' : '▸'}</span> Bits
        </span>
        <span className={`text-sm ${muted}`}>
          {owned} of {standard.length} standard sizes owned
        </span>
      </button>

      {open && (
        <div className="px-3 pb-3">
          <p className={`sm:hidden text-xs mb-1 ${muted}`}>Swipe sideways for Torx, Hex and Square →</p>
          <div className="flex gap-3 overflow-x-auto pb-1">
            {columns.map(({ drive, cells: column }) => (
              <div key={drive.code} className="flex-shrink-0 w-24">
                <div className={`text-xs font-semibold uppercase mb-1 ${muted}`}>{drive.label}</div>
                <div className="flex flex-col gap-1">
                  {column.map(cell => {
                    const count = pieces(cell.items);
                    const has = cell.items.length > 0;
                    return (
                      <button
                        key={cell.size}
                        onClick={() => setOpenCell(cellId(cell.drive.code, cell.size))}
                        title={has ? cell.items.map(where).join('\n') : `${cell.label}: not owned`}
                        aria-label={`${cell.label}${has ? `, ${count} owned` : ', not owned'}`}
                        className={`flex items-center justify-between px-2 py-1 rounded text-sm border ${
                          has
                            ? 'bg-accent-bg border-accent text-accent-strong font-medium'
                            : darkMode
                              ? 'border-dashed border-sepia-700 text-sepia-500 hover:text-sepia-300'
                              : 'border-dashed border-gray-300 text-gray-400 hover:text-gray-600'
                        }`}
                      >
                        <span>{cell.label}</span>
                        {has && (
                          <span className="text-xs">
                            {count > 1 ? `×${count}` : '✓'}
                            {cell.items.length > 1 && (
                              <span className="inline-flex items-center ml-1" title={`In ${cell.items.length} spots`}>
                                <MapPin size={10} aria-hidden="true" />
                                {cell.items.length}
                              </span>
                            )}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          {other.length > 0 && (
            <p className={`text-xs mt-2 ${muted}`}>
              {other.length} bit{other.length === 1 ? '' : 's'} with no recognised drive or size:{' '}
              {other.map(i => i.name).join(', ')}. Set Drive and Size to place them in the grid.
            </p>
          )}
        </div>
      )}

      {active && (
        <BitCellModal
          cell={active}
          darkMode={darkMode}
          canEdit={canEdit}
          locationSuggestions={locationSuggestions}
          sublocationSuggestions={sublocationSuggestions}
          onCreate={onCreate}
          onUpdate={onUpdate}
          onDelete={onDelete}
          onClose={() => setOpenCell(null)}
        />
      )}
    </section>
  );
};

interface BitCellModalProps extends Omit<BitMatrixProps, 'items'> {
  cell: BitCell;
  onClose: () => void;
}

// The places one bit size lives. Each row is an item.
const BitCellModal: React.FC<BitCellModalProps> = ({
  cell,
  darkMode,
  canEdit,
  locationSuggestions,
  sublocationSuggestions,
  onCreate,
  onUpdate,
  onDelete,
  onClose,
}) => {
  const [adding, setAdding] = useState(cell.items.length === 0 && canEdit);
  const [location, setLocation] = useState('');
  const [sublocation, setSublocation] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const same = (a: string | undefined, b: string) => (a || '').trim().toLowerCase() === b.trim().toLowerCase();

  // Adding to a spot that already holds this bit tops up its count rather
  // than recording the same place twice.
  const add = () =>
    run(async () => {
      const existing = cell.items.find(i => same(i.current_location, location) && same(i.sublocation, sublocation));
      if (existing) {
        await onUpdate({ ...existing, quantity: (existing.quantity || 1) + quantity });
      } else {
        await onCreate(newBitItem(cell, location, sublocation, quantity));
      }
      setAdding(false);
      setLocation('');
      setSublocation('');
      setQuantity(1);
    });

  const muted = darkMode ? 'text-sepia-400' : 'text-gray-500';
  const input = `w-full p-1.5 border rounded text-sm focus:ring-2 focus:ring-accent focus:border-accent ${
    darkMode ? 'bg-sepia-900 border-sepia-600 text-sepia-100' : ''
  }`;
  const stepper = `h-7 w-7 rounded border text-sm ${darkMode ? 'border-sepia-600' : 'border-gray-300'} disabled:opacity-40`;

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${cell.label} bits`}
        onClick={e => e.stopPropagation()}
        className={`rounded-lg shadow-xl w-full max-w-md p-4 space-y-3 ${darkMode ? 'bg-sepia-900 text-sepia-100' : 'bg-white'}`}
      >
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-lg font-semibold">{cell.label}</h2>
            <p className={`text-sm ${muted}`}>
              {cell.items.length === 0
                ? 'Not owned yet'
                : `${pieces(cell.items)} owned, in ${cell.items.length} spot${cell.items.length === 1 ? '' : 's'}`}
            </p>
          </div>
          <button onClick={onClose} className={`text-2xl leading-none ${muted}`} aria-label="Close">
            &times;
          </button>
        </div>

        {cell.items.length > 0 && (
          <ul className={`divide-y ${darkMode ? 'divide-sepia-700' : 'divide-gray-200'}`}>
            {cell.items.map(item => (
              <li key={item.id} className="py-2 flex items-center gap-2">
                {item.photos?.[0] && (
                  <a href={photoUrl(item.photos[0].url)} target="_blank" rel="noreferrer" className="flex-shrink-0">
                    <img src={photoUrl(item.photos[0].url)} alt="" className="h-10 w-10 object-cover rounded" />
                  </a>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-sm truncate">{where(item)}</div>
                  <div className={`text-xs truncate ${muted}`}>
                    {item.name}
                    {item.custom_fields?.custom_length_mm ? ` · ${item.custom_fields.custom_length_mm} mm` : ''}
                  </div>
                </div>
                {canEdit ? (
                  <div className="flex items-center gap-1">
                    <button
                      className={stepper}
                      disabled={busy || (item.quantity || 1) <= 1}
                      onClick={() => run(() => onUpdate({ ...item, quantity: (item.quantity || 1) - 1 }))}
                      aria-label={`One fewer at ${where(item)}`}
                    >
                      −
                    </button>
                    <span className="w-6 text-center text-sm">{item.quantity || 1}</span>
                    <button
                      className={stepper}
                      disabled={busy}
                      onClick={() => run(() => onUpdate({ ...item, quantity: (item.quantity || 1) + 1 }))}
                      aria-label={`One more at ${where(item)}`}
                    >
                      +
                    </button>
                    <button
                      className="ml-1 text-xs text-red-600 hover:text-red-700"
                      disabled={busy}
                      onClick={() => onDelete(item.id)}
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <span className="text-sm">×{item.quantity || 1}</span>
                )}
              </li>
            ))}
          </ul>
        )}

        {canEdit && !adding && (
          <button onClick={() => setAdding(true)} className="text-sm text-accent hover:text-accent-hover">
            + Add {cell.items.length > 0 ? 'another spot' : 'a spot'}
          </button>
        )}

        {canEdit && adding && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={`block text-xs mb-1 ${muted}`}>Location</label>
                <TypeaheadInput
                  value={location}
                  onChange={setLocation}
                  suggestions={locationSuggestions}
                  placeholder="e.g. Garage"
                  darkMode={darkMode}
                  submitOnSuggestionSelect={false}
                  onSubmit={add}
                />
              </div>
              <div>
                <label className={`block text-xs mb-1 ${muted}`}>Sublocation</label>
                <TypeaheadInput
                  value={sublocation}
                  onChange={setSublocation}
                  suggestions={sublocationSuggestions}
                  placeholder="e.g. red bit case"
                  darkMode={darkMode}
                  submitOnSuggestionSelect={false}
                  onSubmit={add}
                />
              </div>
            </div>
            <div className="flex items-end gap-2">
              <div className="w-20">
                <label className={`block text-xs mb-1 ${muted}`}>How many</label>
                <input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={e => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                  className={input}
                />
              </div>
              <button
                onClick={add}
                disabled={busy}
                className="px-3 py-1.5 rounded text-sm text-white bg-accent hover:bg-accent-hover disabled:opacity-50"
              >
                {busy ? 'Saving…' : `Add ${cell.label}`}
              </button>
              {cell.items.length > 0 && (
                <button onClick={() => setAdding(false)} className={`px-2 py-1.5 text-sm ${muted}`}>
                  Cancel
                </button>
              )}
            </div>
          </div>
        )}

        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      </div>
    </div>
  );
};
