import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api, Item, NewItem, PhotoScan, photoUrl, ScanModels } from '../services/api';
import { resizeImage, PreparedPhoto } from '../lib/resizeImage';
import { TOOL_FIELDS } from '../lib/toolFields';
import { normaliseDrive, normaliseSize } from '../lib/bits';
import { TypeaheadInput } from './TypeaheadInput';

interface ScanPhotoModalProps {
  existingItems: Item[];
  locationSuggestions: string[];
  sublocationSuggestions: string[];
  darkMode: boolean;
  onClose: () => void;
  onSaved: (items: Item[]) => void;
}

// One row of the review table: a proposal from the scan plus the user's edits.
interface Row {
  keep: boolean;
  name: string;
  quantity: number;
  category: string;
  tags: string[];
  notes: string;
  fields: Record<string, string>;
}

type Step = 'pick' | 'scanning' | 'review' | 'saving';

// The last model picked, so comparing models doesn't mean re-picking each time.
const MODEL_KEY = 'inventory-scan-model';

// "anthropic/claude-opus-5.5" → "claude-opus-5.5 · OpenRouter"
const modelLabel = (id: string, provider: string) =>
  `${id.includes('/') ? id.split('/').slice(1).join('/') : id} · ${provider === 'openrouter' ? `OpenRouter (${id.split('/')[0]})` : 'Anthropic direct'}`;

const normalise = (s: string | undefined | null) => (s || '').trim().toLowerCase();

// What makes two items "the same thing at the same spot": for a bit, its
// drive and size (so "PH2 bit" and "Phillips #2" match); otherwise its name.
// Owning a PH2 in the van must not stop you recording one in a holder.
function identity(name: string, fields: Record<string, unknown> | undefined): string {
  const drive = normaliseDrive(fields?.custom_drive);
  const size = drive ? normaliseSize(drive, fields?.custom_size) : null;
  return drive && size ? `bit:${drive}:${size}` : `name:${normalise(name)}`;
}

const spotKey = (location: string | undefined, sublocation: string | undefined) =>
  `${normalise(location)}|${normalise(sublocation)}`;

// Drive and size as the bit grid files them ("Torx"/"20" → TX/T20).
function normaliseBitFields(fields: Record<string, string>): Record<string, string> {
  const drive = normaliseDrive(fields.custom_drive);
  if (!drive) return fields;
  const size = normaliseSize(drive, fields.custom_size);
  return { ...fields, custom_drive: drive, ...(size ? { custom_size: size } : {}) };
}

// Photo → Claude reads the tools in it → the user reviews, corrects and picks
// a location → every kept row is saved in one request, all sharing the photo.
// Items already in the inventory under the same name start unticked, so
// re-scanning a case you've partly catalogued doesn't double it.
export const ScanPhotoModal: React.FC<ScanPhotoModalProps> = ({
  existingItems,
  locationSuggestions,
  sublocationSuggestions,
  darkMode,
  onClose,
  onSaved,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>('pick');
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [hint, setHint] = useState('');
  const [scan, setScan] = useState<PhotoScan | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [location, setLocation] = useState('');
  const [sublocation, setSublocation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [models, setModels] = useState<ScanModels | null>(null);
  const [model, setModel] = useState('');

  useEffect(() => {
    api.getScanModels()
      .then(available => {
        setModels(available);
        const saved = localStorage.getItem(MODEL_KEY);
        setModel(available.models.some(m => m.id === saved) ? saved! : available.default);
      })
      .catch(e => setError(e instanceof Error ? e.message : 'Photo scanning is unavailable'));
  }, []);

  const chooseModel = (id: string) => {
    setModel(id);
    localStorage.setItem(MODEL_KEY, id);
  };

  // Everything already recorded, keyed by spot then identity.
  const existingAtSpot = useMemo(() => {
    const index = new Set<string>();
    for (const item of existingItems) {
      index.add(`${spotKey(item.current_location, item.sublocation)}#${identity(item.name, item.custom_fields)}`);
    }
    return index;
  }, [existingItems]);
  const isDuplicate = (row: Row, loc: string, sub: string) =>
    existingAtSpot.has(`${spotKey(loc, sub)}#${identity(row.name, row.fields)}`);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && step !== 'scanning' && step !== 'saving') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, step]);

  const choose = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setError(null);
    const prepared = await resizeImage(file);
    setPhoto(prepared);
    setPreview(URL.createObjectURL(prepared.blob));
  };

  const runScan = async () => {
    if (!photo) return;
    setStep('scanning');
    setError(null);
    try {
      const result = await api.scanPhoto(photo.blob, photo.filename, hint, model || undefined);
      setScan(result);
      // A sublocation typed before the scan wins over the one Claude guessed.
      const sub = sublocation.trim() ? sublocation : result.container || '';
      setSublocation(sub);
      setRows(
        result.items.map(item => {
          const row: Row = {
            keep: true,
            name: item.name,
            quantity: item.quantity,
            category: item.category || '',
            tags: item.tags,
            notes: item.notes || '',
            fields: normaliseBitFields({ ...item.custom_fields }),
          };
          return { ...row, keep: !isDuplicate(row, location, sub) };
        })
      );
      setStep('review');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The scan failed');
      setStep('pick');
    }
  };

  const update = (index: number, patch: Partial<Row>) =>
    setRows(prev => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const kept = rows.filter(row => row.keep && row.name.trim());

  const save = async () => {
    if (!scan || kept.length === 0) return;
    setStep('saving');
    setError(null);
    const items: NewItem[] = kept.map(row => {
      const custom: Record<string, string | number> = {};
      const fields = normaliseBitFields(row.fields);
      for (const field of TOOL_FIELDS) {
        const value = (fields[field.key] || '').trim();
        if (!value) continue;
        custom[field.key] = field.type === 'number' && !Number.isNaN(Number(value)) ? Number(value) : value;
      }
      return {
        name: row.name.trim(),
        quantity: row.quantity,
        category: row.category.trim() || undefined,
        tags: row.tags,
        notes: row.notes.trim() || undefined,
        current_location: location.trim() || undefined,
        sublocation: sublocation.trim() || undefined,
        custom_fields: custom,
        photo_signed_ids: [scan.photo_signed_id],
      };
    });
    try {
      onSaved(await api.bulkCreateItems(items));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the items');
      setStep('review');
    }
  };

  // Where everything in this photo lives. Asked before the scan (it's
  // usually known: "the holder in drawer 2") and still editable on review.
  const spotFields = (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div>
        <label className={`block text-sm mb-1 ${darkMode ? 'text-sepia-400' : 'text-gray-500'}`}>Location</label>
        <TypeaheadInput
          value={location}
          onChange={setLocation}
          suggestions={locationSuggestions}
          placeholder="e.g. Garage"
          darkMode={darkMode}
          submitOnSuggestionSelect={false}
        />
      </div>
      <div>
        <label className={`block text-sm mb-1 ${darkMode ? 'text-sepia-400' : 'text-gray-500'}`}>Sublocation</label>
        <TypeaheadInput
          value={sublocation}
          onChange={setSublocation}
          suggestions={sublocationSuggestions}
          placeholder="e.g. red bit holder"
          darkMode={darkMode}
          submitOnSuggestionSelect={false}
        />
      </div>
    </div>
  );

  const input = `w-full p-1.5 border rounded text-sm focus:ring-2 focus:ring-accent focus:border-accent ${
    darkMode ? 'bg-sepia-900 border-sepia-600 text-sepia-100' : ''
  }`;
  const muted = darkMode ? 'text-sepia-400' : 'text-gray-500';
  const busy = step === 'scanning' || step === 'saving';

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-2 sm:p-4"
      onClick={() => !busy && onClose()}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Scan a photo of tools"
        onClick={e => e.stopPropagation()}
        className={`rounded-lg shadow-xl w-full max-w-4xl max-h-[95vh] flex flex-col ${
          darkMode ? 'bg-sepia-900 text-sepia-100' : 'bg-white'
        }`}
      >
        <div className={`p-4 border-b flex justify-between items-center ${darkMode ? 'border-sepia-700' : ''}`}>
          <h2 className="text-lg font-semibold">Scan a photo of tools</h2>
          <button onClick={onClose} disabled={busy} className={`text-2xl leading-none ${muted}`} aria-label="Close">
            &times;
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          {(step === 'pick' || step === 'scanning') && (
            <>
              <p className={`text-sm ${muted}`}>
                Photograph one holder, case or drawer, with the bits' labels or markings facing the camera. Everything
                saved from the photo goes to the location below.
              </p>
              {preview ? (
                <img src={preview} alt="Photo to scan" className="max-h-80 rounded border mx-auto" />
              ) : (
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className={`w-full h-40 rounded border-2 border-dashed text-accent ${
                    darkMode ? 'border-sepia-600' : 'border-gray-300'
                  }`}
                >
                  Take or choose a photo
                </button>
              )}
              {preview && step === 'pick' && (
                <button type="button" onClick={() => inputRef.current?.click()} className="text-sm text-accent">
                  Use a different photo
                </button>
              )}
              {spotFields}
              <div>
                <label htmlFor="scan-hint" className={`block text-sm mb-1 ${muted}`}>
                  Anything the photo won't show (optional)
                </label>
                <input
                  id="scan-hint"
                  value={hint}
                  onChange={e => setHint(e.target.value)}
                  disabled={busy}
                  placeholder="e.g. Wera bits, all 25 mm"
                  className={input}
                />
              </div>
              {models && models.models.length > 1 && (
                <div>
                  <label htmlFor="scan-model" className={`block text-sm mb-1 ${muted}`}>Model</label>
                  <select
                    id="scan-model"
                    value={model}
                    onChange={e => chooseModel(e.target.value)}
                    disabled={busy}
                    className={input}
                  >
                    {models.models.map(m => (
                      <option key={m.id} value={m.id}>
                        {modelLabel(m.id, m.provider)}
                        {m.id === models.default ? ' (default)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => choose(e.target.files)}
              />
            </>
          )}

          {step === 'scanning' && (
            <p className="text-sm text-accent" role="status">
              Reading the photo… this usually takes 15–60 seconds.
            </p>
          )}

          {(step === 'review' || step === 'saving') && scan && (
            <>
              <div className="flex gap-4 items-start">
                <a href={photoUrl(scan.photo_url)} target="_blank" rel="noreferrer" className="flex-shrink-0">
                  <img src={photoUrl(scan.photo_url)} alt="Scanned" className="h-24 w-24 object-cover rounded border" />
                </a>
                <div className="flex-1">{spotFields}</div>
              </div>

              <p className={`text-xs ${muted}`}>Read by {scan.model}</p>

              {rows.length === 0 ? (
                <p className={muted}>No tools were found in this photo. Try a closer, better-lit shot.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className={`text-left ${muted}`}>
                        <th className="p-1">
                          <input
                            type="checkbox"
                            aria-label="Keep all"
                            checked={rows.every(r => r.keep)}
                            onChange={e => setRows(prev => prev.map(r => ({ ...r, keep: e.target.checked })))}
                          />
                        </th>
                        <th className="p-1 min-w-[12rem]">Name</th>
                        <th className="p-1 w-16">Qty</th>
                        <th className="p-1 min-w-[8rem]">Category</th>
                        {TOOL_FIELDS.map(f => (
                          <th key={f.key} className="p-1 w-24">{f.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, index) => (
                        <tr key={index} className={`align-top ${row.keep ? '' : 'opacity-50'}`}>
                          <td className="p-1 pt-2.5">
                            <input
                              type="checkbox"
                              aria-label={`Keep ${row.name}`}
                              checked={row.keep}
                              onChange={e => update(index, { keep: e.target.checked })}
                            />
                          </td>
                          <td className="p-1">
                            <input value={row.name} onChange={e => update(index, { name: e.target.value })} className={input} />
                            {isDuplicate(row, location, sublocation) && (
                              <span className="text-xs text-accent">Already recorded at this spot</span>
                            )}
                            {row.notes && <span className={`block text-xs ${muted}`}>{row.notes}</span>}
                          </td>
                          <td className="p-1">
                            <input
                              type="number"
                              min={1}
                              value={row.quantity}
                              onChange={e => update(index, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                              className={input}
                            />
                          </td>
                          <td className="p-1">
                            <input value={row.category} onChange={e => update(index, { category: e.target.value })} className={input} />
                          </td>
                          {TOOL_FIELDS.map(f => (
                            <td key={f.key} className="p-1">
                              <input
                                value={row.fields[f.key] || ''}
                                onChange={e => update(index, { fields: { ...row.fields, [f.key]: e.target.value } })}
                                className={input}
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
        </div>

        <div className={`p-4 border-t flex justify-end gap-3 ${darkMode ? 'border-sepia-700 bg-sepia-800' : 'bg-gray-50'}`}>
          {step === 'review' && (
            <button type="button" onClick={() => { setStep('pick'); setScan(null); }} className={`px-4 py-2 ${muted}`}>
              Back
            </button>
          )}
          {(step === 'pick' || step === 'scanning') && (
            <button
              type="button"
              onClick={runScan}
              disabled={!photo || busy || !models}
              className="px-4 py-2 rounded text-white bg-accent hover:bg-accent-hover disabled:opacity-50"
            >
              {step === 'scanning' ? 'Scanning…' : 'Scan photo'}
            </button>
          )}
          {(step === 'review' || step === 'saving') && (
            <button
              type="button"
              onClick={save}
              disabled={kept.length === 0 || busy}
              className="px-4 py-2 rounded text-white bg-accent hover:bg-accent-hover disabled:opacity-50"
            >
              {step === 'saving' ? 'Saving…' : `Save ${kept.length} item${kept.length === 1 ? '' : 's'}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
