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
  intended_location?: string;
  owner?: string;
  weight?: number;
  status?: string;
  notes?: string;
  location_notes?: string;
  created_at?: string;
  updated_at?: string;
  custom_fields?: Record<string, string | number>;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

// Called when an authenticated request comes back 401 — the token has expired
// or been revoked. AuthGate registers a handler that drops the user back to
// the login screen.
let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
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

export const api = {
  // Items
  async getAllItems(): Promise<Item[]> {
    try {
      const response = await request('/items');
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
      const response = await request('/items', {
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

  async deleteItem(id: number): Promise<boolean> {
    try {
      const response = await request(`/items/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Network response was not ok');
      return true;
    } catch (error) {
      console.error(`Error deleting item ${id}:`, error);
      throw error;
    }
  },
};
