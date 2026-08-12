import React, { useCallback, useEffect, useState } from 'react';
import {
  Inventory,
  InventoryMember,
  InventoryRole,
  inventories as inventoriesApi,
  InventoryError,
} from '../services/inventories';

interface ShareInventoryModalProps {
  // The inventory whose members are shown. Null is valid in 'create' mode.
  inventory: Inventory | null;
  currentUserId: number;
  darkMode?: boolean;
  // Opens straight onto the "new shared inventory" form.
  initialMode?: 'manage' | 'create';
  onClose: () => void;
  // Something changed server-side: reload the inventory list. The argument is
  // the inventory that should end up selected, if any.
  onChanged: (select?: Inventory | null) => void;
}

export const ShareInventoryModal: React.FC<ShareInventoryModalProps> = ({
  inventory,
  currentUserId,
  darkMode = false,
  initialMode = 'manage',
  onClose,
  onChanged,
}) => {
  const [mode, setMode] = useState<'manage' | 'create'>(
    inventory ? initialMode : 'create'
  );
  const [members, setMembers] = useState<InventoryMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<InventoryRole>('editor');
  const [newName, setNewName] = useState('');

  const isOwner = inventory?.role === 'owner';
  const isPersonal = inventory?.personal ?? false;

  const loadMembers = useCallback(async () => {
    if (!inventory || inventory.personal) return;
    setLoading(true);
    setError(null);
    try {
      setMembers(await inventoriesApi.members(inventory.id));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [inventory]);

  useEffect(() => {
    if (mode === 'manage') loadMembers();
  }, [mode, loadMembers]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // Wraps an API call with the shared busy flag and error surface, so a failed
  // call leaves a readable message rather than a silent no-op.
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof InventoryError ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newName.trim()) return;
    run(async () => {
      const created = await inventoriesApi.create(newName.trim());
      setNewName('');
      setMode('manage');
      // Switch the app to the new inventory so the invite step acts on it.
      onChanged(created);
    });
  };

  const handleInvite = (event: React.FormEvent) => {
    event.preventDefault();
    if (!inventory || !inviteEmail.trim()) return;
    run(async () => {
      const member = await inventoriesApi.addMember(inventory.id, inviteEmail.trim(), inviteRole);
      setMembers((current) => [...current, member]);
      setInviteEmail('');
      onChanged();
    });
  };

  const handleRoleChange = (member: InventoryMember, role: InventoryRole) => {
    if (!inventory) return;
    run(async () => {
      const updated = await inventoriesApi.setMemberRole(inventory.id, member.id, role);
      setMembers((current) => current.map((m) => (m.id === updated.id ? updated : m)));
      onChanged();
    });
  };

  const handleRemove = (member: InventoryMember) => {
    if (!inventory) return;
    run(async () => {
      await inventoriesApi.removeMember(inventory.id, member.id);
      setMembers((current) => current.filter((m) => m.id !== member.id));
      // Removing yourself means losing the inventory — fall back to personal.
      if (member.user.id === currentUserId) {
        onChanged(null);
        onClose();
      } else {
        onChanged();
      }
    });
  };

  const handleDeleteInventory = () => {
    if (!inventory) return;
    run(async () => {
      await inventoriesApi.remove(inventory.id);
      onChanged(null);
      onClose();
    });
  };

  const panel = darkMode ? 'bg-sepia-900 text-sepia-100' : 'bg-white text-gray-800';
  const border = darkMode ? 'border-sepia-700' : 'border-gray-200';
  const muted = darkMode ? 'text-sepia-400' : 'text-gray-500';
  const field = `px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-orange-500 ${
    darkMode ? 'bg-sepia-800 border-sepia-700 text-sepia-100' : 'border-gray-300'
  }`;

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sharing and members"
        onClick={(event) => event.stopPropagation()}
        className={`rounded-lg shadow-xl max-w-lg w-full max-h-[85vh] overflow-y-auto ${panel}`}
      >
        <div className={`p-4 border-b flex items-center justify-between ${border}`}>
          <h2 className="text-lg font-semibold">
            {mode === 'create' ? 'New shared inventory' : `Sharing — ${inventory?.name ?? ''}`}
          </h2>
          <button onClick={onClose} className={`${muted} hover:opacity-70`} aria-label="Close">
            &#10005;
          </button>
        </div>

        <div className="p-4 flex flex-col gap-4">
          {error && (
            <p className="text-sm text-red-500 bg-red-50 dark:bg-transparent rounded px-3 py-2">
              {error}
            </p>
          )}

          {mode === 'create' && (
            <form onSubmit={handleCreate} className="flex flex-col gap-3">
              <p className={`text-sm ${muted}`}>
                A shared inventory holds its own items. Invite other accounts once it exists —
                your personal inventory always stays private.
              </p>
              <input
                autoFocus
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                placeholder="Name, e.g. Household"
                maxLength={60}
                className={field}
              />
              <div className="flex justify-end gap-3">
                {inventory && (
                  <button
                    type="button"
                    onClick={() => setMode('manage')}
                    className={`px-4 py-2 rounded ${muted} hover:opacity-70`}
                  >
                    Back
                  </button>
                )}
                <button
                  type="submit"
                  disabled={busy || !newName.trim()}
                  className="px-4 py-2 rounded text-white bg-orange-500 hover:bg-orange-600 disabled:opacity-50"
                >
                  Create
                </button>
              </div>
            </form>
          )}

          {mode === 'manage' && isPersonal && (
            <div className="flex flex-col gap-3">
              <p className={`text-sm ${muted}`}>
                Your personal inventory is private and can&apos;t be shared. Create a shared
                inventory for anything you want someone else to see.
              </p>
              <button
                onClick={() => setMode('create')}
                className="self-start px-4 py-2 rounded text-white bg-orange-500 hover:bg-orange-600"
              >
                New shared inventory
              </button>
            </div>
          )}

          {mode === 'manage' && !isPersonal && inventory && (
            <>
              {loading && <p className={`text-sm ${muted}`}>Loading members…</p>}

              <ul className="flex flex-col divide-y divide-gray-100 dark:divide-sepia-800">
                {members.map((member) => {
                  const isSelf = member.user.id === currentUserId;
                  return (
                    <li key={member.id} className="py-2 flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="truncate">
                          {member.user.name || member.user.email}
                          {isSelf && <span className={`ml-1 text-xs ${muted}`}>(you)</span>}
                        </div>
                        {member.user.name && (
                          <div className={`text-xs truncate ${muted}`}>{member.user.email}</div>
                        )}
                      </div>

                      {member.role === 'owner' ? (
                        <span className={`text-sm ${muted}`}>Owner</span>
                      ) : isOwner ? (
                        <select
                          value={member.role}
                          disabled={busy}
                          onChange={(event) =>
                            handleRoleChange(member, event.target.value as InventoryRole)
                          }
                          className={`text-sm ${field} py-1`}
                        >
                          <option value="editor">Can edit</option>
                          <option value="viewer">View only</option>
                        </select>
                      ) : (
                        <span className={`text-sm ${muted}`}>
                          {member.role === 'viewer' ? 'View only' : 'Can edit'}
                        </span>
                      )}

                      {(isOwner || isSelf) && member.role !== 'owner' && (
                        <button
                          onClick={() => handleRemove(member)}
                          disabled={busy}
                          className="text-sm text-red-500 hover:text-red-600 disabled:opacity-50"
                        >
                          {isSelf ? 'Leave' : 'Remove'}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>

              {isOwner && (
                <form onSubmit={handleInvite} className={`pt-3 border-t ${border} flex flex-col gap-2`}>
                  <label className="text-sm font-medium">Add someone</label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      value={inviteEmail}
                      onChange={(event) => setInviteEmail(event.target.value)}
                      placeholder="their@email.com"
                      className={`flex-1 ${field}`}
                    />
                    <select
                      value={inviteRole}
                      onChange={(event) => setInviteRole(event.target.value as InventoryRole)}
                      className={field}
                    >
                      <option value="editor">Can edit</option>
                      <option value="viewer">View only</option>
                    </select>
                    <button
                      type="submit"
                      disabled={busy || !inviteEmail.trim()}
                      className="px-4 py-2 rounded text-white bg-orange-500 hover:bg-orange-600 disabled:opacity-50"
                    >
                      Add
                    </button>
                  </div>
                  <p className={`text-xs ${muted}`}>
                    They need an inventory account already — nothing is emailed. Ask them to sign
                    up first if they haven&apos;t.
                  </p>
                </form>
              )}

              {isOwner && (
                <div className={`pt-3 border-t ${border} flex items-center justify-between gap-3`}>
                  <span className={`text-xs ${muted}`}>
                    Deleting removes this inventory and its {inventory.item_count} item
                    {inventory.item_count === 1 ? '' : 's'} for everyone.
                  </span>
                  <button
                    onClick={handleDeleteInventory}
                    disabled={busy}
                    className="text-sm text-red-500 hover:text-red-600 whitespace-nowrap disabled:opacity-50"
                  >
                    Delete inventory
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
