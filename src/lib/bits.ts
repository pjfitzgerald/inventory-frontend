import type { Item, NewItem } from '../services/api';
import { TOOL_TAG } from './toolFields';

// The bit matrix: one column per drive, one cell per standard size. A cell is
// "owned" when at least one item has that drive and size; each such item is
// one place the bit lives (so a PH2 in the garage case and another in the
// van is two items). Sizes found on items but not listed here are appended to
// their column, so nothing scanned is hidden.

export const BIT_TAG = 'screwdriver-bit';
export const BIT_CATEGORY = 'Screwdriver bit';

export interface DriveColumn {
  code: string; // what goes in custom_drive
  label: string;
  tag: string;
  sizes: string[]; // normalised, see normaliseSize
  // How a size reads on its own, e.g. "PH2", "T20", "5.5 mm".
  format: (size: string) => string;
}

const mm = (s: string) => (/^[\d.]+$/.test(s) ? `${s} mm` : s);

export const DRIVES: DriveColumn[] = [
  { code: 'PH', label: 'Phillips', tag: 'phillips', sizes: ['0', '1', '2', '3', '4'], format: s => `PH${s}` },
  { code: 'PZ', label: 'Pozidriv', tag: 'pozidriv', sizes: ['0', '1', '2', '3', '4'], format: s => `PZ${s}` },
  { code: 'SL', label: 'Flathead', tag: 'slotted', sizes: ['3', '4', '5', '5.5', '6', '6.5', '8'], format: s => `SL ${mm(s)}` },
  {
    code: 'TX', label: 'Torx', tag: 'torx',
    sizes: ['T6', 'T8', 'T10', 'T15', 'T20', 'T25', 'T27', 'T30', 'T40', 'T45', 'T50'], format: s => s,
  },
  { code: 'HEX', label: 'Hex', tag: 'hex', sizes: ['1.5', '2', '2.5', '3', '4', '5', '6', '8', '10'], format: s => `Hex ${mm(s)}` },
  { code: 'SQ', label: 'Square', tag: 'square', sizes: ['0', '1', '2', '3'], format: s => `SQ${s}` },
];

const DRIVE_ALIASES: Record<string, string> = {
  PH: 'PH', PHILLIPS: 'PH',
  PZ: 'PZ', POZI: 'PZ', POZIDRIV: 'PZ', POZIDRIVE: 'PZ',
  SL: 'SL', SLOTTED: 'SL', FLAT: 'SL', FLATHEAD: 'SL',
  TX: 'TX', T: 'TX', TORX: 'TX',
  HEX: 'HEX', H: 'HEX', ALLEN: 'HEX', HEXAGON: 'HEX',
  SQ: 'SQ', SQUARE: 'SQ', ROBERTSON: 'SQ', R: 'SQ',
};

export function normaliseDrive(value: unknown): string | null {
  const key = String(value ?? '').trim().toUpperCase().replace(/[\s_-]+/g, '');
  if (!key) return null;
  return DRIVE_ALIASES[key] ?? key;
}

// "PH2" / "#2" / "2" → "2"; "20" / "t20" → "T20"; "5.5mm" / "5,5 mm" → "5.5".
// Anything unrecognised (e.g. 1/4") is kept as written, trimmed.
export function normaliseSize(drive: string, value: unknown): string | null {
  let s = String(value ?? '').trim();
  if (!s) return null;
  s = s.replace(',', '.');
  if (drive === 'TX') {
    const m = s.match(/^(?:t|tx|torx)?\s*(\d+)$/i);
    return m ? `T${Number(m[1])}` : s;
  }
  if (drive === 'PH' || drive === 'PZ' || drive === 'SQ') {
    const m = s.match(/^(?:ph|pz|sq|r|#)?\s*(\d)$/i);
    return m ? m[1] : s;
  }
  if (drive === 'SL' || drive === 'HEX') {
    const m = s.match(/^(?:sl|h|hex)?\s*(\d+(?:\.\d+)?)\s*(?:mm)?$/i);
    return m ? String(Number(m[1])) : s;
  }
  return s;
}

export function isBit(item: Item): boolean {
  const tags = item.tags || [];
  return tags.includes(BIT_TAG) || (item.category || '').trim().toLowerCase() === BIT_CATEGORY.toLowerCase();
}

export interface BitCell {
  drive: DriveColumn;
  size: string;
  label: string;
  items: Item[];
  standard: boolean;
}

export const cellId = (drive: string, size: string) => `${drive}:${size}`;

// Columns of cells, built from every bit in the inventory (not the search
// results: a search should never make a bit look unowned).
export function buildMatrix(items: Item[]): { columns: { drive: DriveColumn; cells: BitCell[] }[]; other: Item[] } {
  const byCell = new Map<string, Item[]>();
  const other: Item[] = [];
  const extras = new Map<string, Set<string>>();

  for (const item of items) {
    if (!isBit(item)) continue;
    const drive = normaliseDrive(item.custom_fields?.custom_drive);
    const column = DRIVES.find(d => d.code === drive);
    const size = drive ? normaliseSize(drive, item.custom_fields?.custom_size) : null;
    if (!column || !size) {
      other.push(item);
      continue;
    }
    const id = cellId(column.code, size);
    byCell.set(id, [...(byCell.get(id) || []), item]);
    if (!column.sizes.includes(size)) {
      extras.set(column.code, (extras.get(column.code) || new Set()).add(size));
    }
  }

  const columns = DRIVES.map(drive => {
    const sizes = [...drive.sizes, ...[...(extras.get(drive.code) || [])].sort()];
    return {
      drive,
      cells: sizes.map(size => ({
        drive,
        size,
        label: drive.format(size),
        items: byCell.get(cellId(drive.code, size)) || [],
        standard: drive.sizes.includes(size),
      })),
    };
  });
  return { columns, other };
}

// The item created when a bit is marked as owned at a location.
export function newBitItem(cell: BitCell, location: string, sublocation: string, quantity: number): NewItem {
  const name = cell.drive.code === 'TX' ? `${cell.label} Torx bit` : `${cell.label} bit`;
  return {
    name,
    category: BIT_CATEGORY,
    quantity,
    tags: [TOOL_TAG, BIT_TAG, cell.drive.tag],
    current_location: location.trim() || undefined,
    sublocation: sublocation.trim() || undefined,
    custom_fields: { custom_drive: cell.drive.code, custom_size: cell.size },
  };
}

export const pieces = (items: Item[]) => items.reduce((n, i) => n + (i.quantity || 1), 0);
