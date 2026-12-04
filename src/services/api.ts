import { getToken, clearToken } from './auth';

// Custom field definition stored in localStorage
export interface CustomFieldDefinition {
  key: string;        // Internal key (e.g., "serial_number")
  label: string;      // Display label (e.g., "Serial Number")
  type: 'text' | 'number' | 'date';
}

export interface Item {
  id: number;
  name: string;
  quantity?: number;
  category?: string;
  tags?: string[];
  current_location?: string;
  sublocation?: string;
  intended_location?: string;
  owner?: string;
  weight?: number;
  status?: string;
  notes?: string;
  location_notes?: string;
  created_at?: string;
  updated_at?: string;
  // Set when the item is in the recycle bin. Absent on everything the main
  // list shows, since the API filters binned items out of every normal read.
  deleted_at?: string | null;
  custom_fields?: Record<string, string | number>;
  // Read-only: the API attaches these to every item payload.
  photos?: ItemPhoto[];
}

export interface ItemPhoto {
  id: number;
  url: string; // path under /api/v1/files; pass through photoUrl()
  filename: string;
}

// One proposed item from a photo scan. Shaped like an item so the review
// screen can post it back as-is.
export interface ScannedItem {
  name: string;
  category: string | null;
  quantity: number;
  tags: string[];
  custom_fields: Record<string, string>;
  notes: string | null;
}

export interface PhotoScan {
  container: string | null;
  items: ScannedItem[];
  model: string; // the model that actually answered
  photo_signed_id: string;
  photo_url: string;
}

export interface ScanModels {
  default: string;
  models: { id: string; provider: 'openrouter' | 'anthropic' }[];
}

export type NewItem = Partial<Omit<Item, 'id' | 'photos'>> & { photo_signed_ids?: string[] };

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

// Photo URLs come back as server-relative paths (/api/v1/files/...). Resolve
// them against the API's origin, which is this page's own origin behind the
// nginx / Vite proxy and a different one when VITE_API_URL is absolute.
export function photoUrl(path: string): string {
  return new URL(path, new URL(API_BASE_URL, window.location.href)).toString();
}

// The API answers errors as { error } or { errors }; surface its words.
async function errorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = await response.json();
    if (typeof body?.error === 'string') return body.error;
  } catch {
    // not JSON
  }
  return fallback;
}

// Called when an authenticated request comes back 401 — the token has expired
// or been revoked. AuthGate registers a handler that drops the user back to
// the login screen.
let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

// Which inventory item requests act on. Null means "the account's personal
// one", which is what the API assumes when no inventory is named — so a client
// that never sets this behaves exactly as it did before inventories existed.
let activeInventoryId: number | null = null;

export function setActiveInventoryId(id: number | null): void {
  activeInventoryId = id;
}

export function getActiveInventoryId(): number | null {
  return activeInventoryId;
}

// Appends the active inventory to a path, preserving any query string already
// on it.
function scoped(path: string): string {
  if (activeInventoryId === null) return path;
  const separator = path.includes('?') ? '&' : '?';
  return `${path}${separator}inventory_id=${activeInventoryId}`;
}

// Shared fetch wrapper: attaches the Bearer token and treats a 401 as a lost
// session, clearing the token and notifying the app.
async function request(path: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers);
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });

  if (response.status === 401) {
    clearToken();
    unauthorizedHandler?.();
    throw new Error('Your session has expired. Please log in again.');
  }

  return response;
}

// The same wrapper, for other service modules (inventories.ts) that need an
// authenticated call with the shared 401 handling.
export { request as authedRequest };

export const api = {
  // Items
  async getAllItems(): Promise<Item[]> {
    try {
      const response = await request(scoped('/items'));
      if (!response.ok) throw new Error('Network response was not ok');
      return await response.json();
    } catch (error) {
      console.error('Error fetching items:', error);
      throw error;
    }
  },

  async getItem(id: number): Promise<Item> {
    try {
      const response = await request(`/items/${id}`);
      if (!response.ok) throw new Error('Network response was not ok');
      return await response.json();
    } catch (error) {
      console.error(`Error fetching item ${id}:`, error);
      throw error;
    }
  },

  async createItem(itemData: Partial<Omit<Item, 'id'>>): Promise<Item> {
    try {
      const response = await request(scoped('/items'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ item: itemData }),
      });
      if (!response.ok) throw new Error('Network response was not ok');
      return await response.json();
    } catch (error) {
      console.error('Error creating item:', error);
      throw error;
    }
  },

  async updateItem(id: number, itemData: Partial<Item>): Promise<Item> {
    try {
      const response = await request(`/items/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ item: itemData }),
      });
      if (!response.ok) throw new Error('Network response was not ok');
      return await response.json();
    } catch (error) {
      console.error(`Error updating item ${id}:`, error);
      throw error;
    }
  },

  // Moves the item to the recycle bin, where it stays restorable. Pass
  // `permanent` to skip the bin — the replace-mode import does, since burying
  // the bin under several hundred rows helps nobody.
  async deleteItem(id: number, permanent = false): Promise<boolean> {
    try {
      const response = await request(`/items/${id}${permanent ? '?permanent=true' : ''}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Network response was not ok');
      return true;
    } catch (error) {
      console.error(`Error deleting item ${id}:`, error);
      throw error;
    }
  },

  async restoreItem(id: number): Promise<Item> {
    const response = await request(`/items/${id}/restore`, { method: 'POST' });
    if (!response.ok) throw new Error('Network response was not ok');
    return await response.json();
  },

  async getTrash(): Promise<{ items: Item[]; retention_days: number }> {
    const response = await request(scoped('/items/trash'));
    if (!response.ok) throw new Error('Network response was not ok');
    return await response.json();
  },

  async purgeTrash(): Promise<number> {
    const response = await request(scoped('/items/purge'), { method: 'DELETE' });
    if (!response.ok) throw new Error('Network response was not ok');
    const body = await response.json();
    return body.purged as number;
  },

  // Photos ------------------------------------------------------------------

  async uploadPhoto(itemId: number, photo: Blob, filename: string): Promise<Item> {
    const form = new FormData();
    form.append('photo', photo, filename);
    const response = await request(`/items/${itemId}/photos`, { method: 'POST', body: form });
    if (!response.ok) throw new Error(await errorMessage(response, 'Could not upload the photo'));
    return await response.json();
  },

  async removePhoto(itemId: number, photoId: number): Promise<Item> {
    const response = await request(`/items/${itemId}/photos/${photoId}`, { method: 'DELETE' });
    if (!response.ok) throw new Error(await errorMessage(response, 'Could not remove the photo'));
    return await response.json();
  },

  // Sends a photo to be read by Claude. Slow (tens of seconds); nothing is
  // saved until bulkCreateItems.
  // The models this server will scan with; the first is its default.
  async getScanModels(): Promise<ScanModels> {
    const response = await request('/photo_scans/models');
    if (!response.ok) throw new Error(await errorMessage(response, 'Photo scanning is unavailable'));
    return await response.json();
  },

  async scanPhoto(photo: Blob, filename: string, hint: string, model?: string): Promise<PhotoScan> {
    const form = new FormData();
    form.append('photo', photo, filename);
    if (hint.trim()) form.append('hint', hint.trim());
    if (model) form.append('model', model);
    const response = await request(scoped('/photo_scans'), { method: 'POST', body: form });
    if (!response.ok) throw new Error(await errorMessage(response, 'The scan failed'));
    return await response.json();
  },

  // All-or-nothing create, used to save a reviewed scan.
  async bulkCreateItems(items: NewItem[]): Promise<Item[]> {
    const response = await request(scoped('/items/bulk'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    if (!response.ok) throw new Error(await errorMessage(response, 'Could not save the items'));
    return await response.json();
  },
};
