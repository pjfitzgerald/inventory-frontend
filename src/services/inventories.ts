// Inventories and their members.
//
// Every account has one personal inventory it cannot delete or leave, plus any
// number of shared inventories. A shared inventory is created by its owner,
// who then invites other accounts by email address; each member holds a role
// that decides what they can do.

import { authedRequest } from './api';

export type InventoryRole = 'owner' | 'editor' | 'viewer';

export interface Inventory {
  id: number;
  name: string;
  personal: boolean;
  role: InventoryRole;
  item_count: number;
  member_count: number;
  owner: { id: number; email: string; name?: string };
}

export interface InventoryMember {
  id: number;
  role: InventoryRole;
  inventory_id: number;
  user: { id: number; email: string; name?: string };
}

// Carries a message from the API that is safe to show in the sharing UI.
export class InventoryError extends Error {}

async function json<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await authedRequest(path, options);
  } catch (error) {
    // A 401 is already handled by the shared request wrapper, which throws a
    // session-expired message worth surfacing as-is.
    throw new InventoryError((error as Error).message || 'Could not reach the server.');
  }

  let data: any = {};
  try {
    data = await response.json();
  } catch {
    // 204 No Content and error pages have no JSON body.
  }

  if (!response.ok) {
    const message =
      data.error ||
      (Array.isArray(data.errors) && data.errors.length ? data.errors.join(', ') : null) ||
      'Something went wrong. Please try again.';
    throw new InventoryError(message);
  }

  return data as T;
}

const jsonHeaders = { 'Content-Type': 'application/json' };

export const inventories = {
  list(): Promise<Inventory[]> {
    return json<Inventory[]>('/inventories');
  },

  create(name: string): Promise<Inventory> {
    return json<Inventory>('/inventories', {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ name }),
    });
  },

  rename(id: number, name: string): Promise<Inventory> {
    return json<Inventory>(`/inventories/${id}`, {
      method: 'PATCH',
      headers: jsonHeaders,
      body: JSON.stringify({ name }),
    });
  },

  async remove(id: number): Promise<void> {
    await json(`/inventories/${id}`, { method: 'DELETE' });
  },

  members(id: number): Promise<InventoryMember[]> {
    return json<InventoryMember[]>(`/inventories/${id}/members`);
  },

  // Invites an account that already exists — the API 404s with a message
  // telling the owner the person needs to sign up first.
  addMember(id: number, email: string, role: InventoryRole): Promise<InventoryMember> {
    return json<InventoryMember>(`/inventories/${id}/members`, {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ email, role }),
    });
  },

  setMemberRole(id: number, memberId: number, role: InventoryRole): Promise<InventoryMember> {
    return json<InventoryMember>(`/inventories/${id}/members/${memberId}`, {
      method: 'PATCH',
      headers: jsonHeaders,
      body: JSON.stringify({ role }),
    });
  },

  // Removes someone else, or — when the member is the caller — leaves.
  async removeMember(id: number, memberId: number): Promise<void> {
    await json(`/inventories/${id}/members/${memberId}`, { method: 'DELETE' });
  },
};
