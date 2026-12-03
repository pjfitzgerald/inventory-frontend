import React, { useEffect, useMemo, useState } from 'react';
import { Item, NewItem, photoUrl } from '../services/api';
import { isTool, TOOL_FIELDS } from '../lib/toolFields';
import { PhotoStrip } from './PhotoStrip';
import { BitMatrix } from './BitMatrix';

interface ToolsViewProps {
  // Already narrowed by the page's search and filters.
  items: Item[];
  darkMode: boolean;
  canEdit: boolean;
  onItemChange: (item: Item) => void;
  onEditInList: (item: Item) => void;
  // For the bit grid, which ignores search: a search must never make a bit
  // look unowned.
  allItems: Item[];
  locationSuggestions: string[];
  sublocationSuggestions: string[];
  onCreate: (item: NewItem) => Promise<void>;
  onUpdate: (item: Item) => Promise<void>;
  onDelete: (id: number) => void;
}

const DRIVE_KEY = 'custom_drive';

const where = (item: Item) => [item.current_location, item.sublocation].filter(Boolean).join(' › ');

// Everything tagged `tool`, as photo cards, with one-tap facets for category
// and drive. Search and the page's filters still apply on top. A card opens
// the tool's photos and details; editing the rest happens in the list.
export const ToolsView: React.FC<ToolsViewProps> = ({
  items,
  darkMode,
  canEdit,
  onItemChange,
  onEditInList,
  allItems,
  locationSuggestions,
  sublocationSuggestions,
  onCreate,
  onUpdate,
  onDelete,
}) => {
  const [category, setCategory] = useState('');
  const [drive, setDrive] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);

  const tools = useMemo(() => items.filter(isTool), [items]);
  const categories = useMemo(
    () => [...new Set(tools.map(t => t.category).filter(Boolean))].sort() as string[],
    [tools]
  );
  const drives = useMemo(
    () => [...new Set(tools.map(t => t.custom_fields?.[DRIVE_KEY]).filter(Boolean).map(String))].sort(),
    [tools]
  );
  const shown = tools.filter(
    t => (!category || t.category === category) && (!drive || String(t.custom_fields?.[DRIVE_KEY] ?? '') === drive)
  );
  const open = tools.find(t => t.id === openId) || null;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenId(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const muted = darkMode ? 'text-sepia-400' : 'text-gray-500';
  const chip = (active: boolean) =>
    `px-3 py-1 rounded-full text-sm border ${
      active
        ? 'bg-accent text-white border-accent'
        : darkMode
          ? 'border-sepia-600 text-sepia-300 hover:bg-sepia-800'
          : 'border-gray-300 text-gray-700 hover:bg-gray-100'
    }`;

  const facet = (label: string, values: string[], value: string, set: (v: string) => void) =>
    values.length > 0 && (
      <div className="flex flex-wrap items-center gap-2">
        <span className={`text-sm w-16 ${muted}`}>{label}</span>
        <button className={chip(value === '')} onClick={() => set('')}>All</button>
        {values.map(v => (
          <button key={v} className={chip(value === v)} onClick={() => set(value === v ? '' : v)}>
            {v}
          </button>
        ))}
      </div>
    );

  return (
    <div className="flex-1 overflow-y-auto min-h-0 space-y-4 pb-4">
      <BitMatrix
        items={allItems}
        darkMode={darkMode}
        canEdit={canEdit}
        locationSuggestions={locationSuggestions}
        sublocationSuggestions={sublocationSuggestions}
        onCreate={onCreate}
        onUpdate={onUpdate}
        onDelete={onDelete}
      />

      <div className="space-y-2">
        {facet('Type', categories, category, setCategory)}
        {facet('Drive', drives, drive, setDrive)}
      </div>

      {tools.length === 0 ? (
        <p className={`${muted} text-sm`}>
          No tools yet. Items tagged <code>tool</code> show here; “Scan photo” adds a whole case at once.
        </p>
      ) : (
        <>
          <p className={`text-sm ${muted}`}>
            {shown.length} of {tools.length} tools · {shown.reduce((n, t) => n + (t.quantity || 1), 0)} pieces
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {shown.map(tool => {
              const photo = tool.photos?.[0];
              const specs = TOOL_FIELDS.map(f => {
                const v = tool.custom_fields?.[f.key];
                if (v === undefined || v === null || String(v).trim() === '') return null;
                return f.key === 'custom_length_mm' ? `${v} mm` : String(v);
              }).filter(Boolean);
              return (
                <button
                  key={tool.id}
                  onClick={() => setOpenId(tool.id)}
                  className={`flex flex-col justify-start text-left rounded-lg border overflow-hidden hover:ring-2 hover:ring-accent focus:ring-2 focus:ring-accent focus:outline-none ${
                    darkMode ? 'border-sepia-700 bg-sepia-900' : 'border-gray-200 bg-white'
                  }`}
                >
                  {photo ? (
                    <img src={photoUrl(photo.url)} alt="" loading="lazy" className="w-full aspect-square object-cover" />
                  ) : (
                    <div className={`w-full aspect-square flex items-center justify-center text-xs ${darkMode ? 'bg-sepia-800 text-sepia-500' : 'bg-gray-100 text-gray-400'}`}>
                      No photo
                    </div>
                  )}
                  <div className="p-2 space-y-0.5">
                    <div className="font-medium text-sm leading-snug">
                      {tool.name}
                      {(tool.quantity || 1) > 1 && <span className="text-accent"> ×{tool.quantity}</span>}
                    </div>
                    {specs.length > 0 && <div className={`text-xs ${muted}`}>{specs.join(' · ')}</div>}
                    {where(tool) && <div className={`text-xs truncate ${muted}`} title={where(tool)}>{where(tool)}</div>}
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {open && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
          onClick={() => setOpenId(null)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={open.name}
            onClick={e => e.stopPropagation()}
            className={`rounded-lg shadow-xl w-full max-w-lg p-4 space-y-3 ${darkMode ? 'bg-sepia-900 text-sepia-100' : 'bg-white'}`}
          >
            <div className="flex justify-between items-start gap-2">
              <h2 className="text-lg font-semibold">{open.name}</h2>
              <button onClick={() => setOpenId(null)} className={`text-2xl leading-none ${muted}`} aria-label="Close">
                &times;
              </button>
            </div>
            <PhotoStrip item={open} canEdit={canEdit} darkMode={darkMode} size="lg" onChange={onItemChange} />
            <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              {Object.entries({
                Quantity: open.quantity,
                Type: open.category,
                ...Object.fromEntries(TOOL_FIELDS.map(f => [f.label, open.custom_fields?.[f.key]])),
                Location: open.current_location,
                Sublocation: open.sublocation,
                Notes: open.notes,
              }).map(([label, value]) =>
                value !== undefined && value !== null && String(value).trim() !== '' ? (
                  <React.Fragment key={label}>
                    <span className={muted}>{label}</span>
                    <span>{String(value)}</span>
                  </React.Fragment>
                ) : null
              )}
            </div>
            {canEdit && (
              <div className="flex justify-end">
                <button
                  onClick={() => {
                    setOpenId(null);
                    onEditInList(open);
                  }}
                  className="text-sm text-accent hover:text-accent-hover"
                >
                  Edit details in the list →
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
