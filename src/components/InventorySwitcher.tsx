import React, { useEffect, useRef, useState } from 'react';
import { Inventory } from '../services/inventories';

interface InventorySwitcherProps {
  inventories: Inventory[];
  activeInventory: Inventory | null;
  darkMode?: boolean;
  onSelect: (inventory: Inventory) => void;
  onCreate: () => void;
  onManage: () => void;
}

// The label under a shared inventory's name: who owns it, or what the caller
// can do with it.
function subtitle(inventory: Inventory): string {
  if (inventory.personal) return 'Only you';
  if (inventory.role === 'owner') {
    return inventory.member_count > 1
      ? `Shared with ${inventory.member_count - 1} other${inventory.member_count > 2 ? 's' : ''}`
      : 'Not shared with anyone yet';
  }
  const owner = inventory.owner.name || inventory.owner.email;
  return `${owner} · ${inventory.role === 'viewer' ? 'view only' : 'can edit'}`;
}

// Sits next to the app title and names the inventory currently in view.
// Hidden entirely while the account has only its personal inventory, so
// nobody who never shares anything has to think about inventories at all.
export const InventorySwitcher: React.FC<InventorySwitcherProps> = ({
  inventories,
  activeInventory,
  darkMode = false,
  onSelect,
  onCreate,
  onManage,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Click anywhere else, or press Escape, to dismiss.
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!activeInventory) return null;

  const onlyPersonal = inventories.length <= 1 && activeInventory.personal;
  if (onlyPersonal) {
    // Nothing to switch between yet — offer the one action that changes that.
    return (
      <button
        onClick={onCreate}
        className={`text-sm ${
          darkMode
            ? 'text-sepia-500 hover:text-sepia-300'
            : 'text-gray-400 hover:text-gray-600'
        }`}
        title="Create an inventory you can share with another account"
      >
        + Share
      </button>
    );
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex items-center gap-1.5 px-2 py-1 rounded text-sm max-w-[10rem] sm:max-w-none ${
          darkMode
            ? 'text-sepia-300 hover:bg-sepia-800'
            : 'text-gray-600 hover:bg-gray-100'
        }`}
        title="Switch inventory"
      >
        <span className="truncate">{activeInventory.name}</span>
        {activeInventory.role === 'viewer' && (
          <span
            className={`text-xs px-1.5 py-0.5 rounded ${
              darkMode ? 'bg-sepia-800 text-sepia-400' : 'bg-gray-100 text-gray-500'
            }`}
          >
            view only
          </span>
        )}
        <span className="text-xs">&#9662;</span>
      </button>

      {open && (
        <div
          role="menu"
          className={`absolute left-0 top-full mt-2 w-64 p-1.5 border rounded-lg shadow-lg z-20 flex flex-col gap-0.5 ${
            darkMode ? 'bg-sepia-900 border-sepia-700' : 'bg-white border-gray-200'
          }`}
        >
          {inventories.map((inventory) => {
            const active = inventory.id === activeInventory.id;
            return (
              <button
                key={inventory.id}
                role="menuitem"
                onClick={() => {
                  onSelect(inventory);
                  setOpen(false);
                }}
                className={`text-left px-2 py-1.5 rounded ${
                  active
                    ? darkMode
                      ? 'bg-sepia-800'
                      : 'bg-orange-50'
                    : darkMode
                    ? 'hover:bg-sepia-800'
                    : 'hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`truncate ${
                      active ? 'text-orange-500' : darkMode ? 'text-sepia-200' : 'text-gray-700'
                    }`}
                  >
                    {inventory.name}
                  </span>
                  <span className={`text-xs ${darkMode ? 'text-sepia-500' : 'text-gray-400'}`}>
                    {inventory.item_count}
                  </span>
                </div>
                <div className={`text-xs truncate ${darkMode ? 'text-sepia-500' : 'text-gray-400'}`}>
                  {subtitle(inventory)}
                </div>
              </button>
            );
          })}

          <div className={`my-1 border-t ${darkMode ? 'border-sepia-700' : 'border-gray-200'}`} />

          <button
            role="menuitem"
            onClick={() => {
              onManage();
              setOpen(false);
            }}
            className={`text-left px-2 py-1.5 rounded ${
              darkMode ? 'text-sepia-300 hover:bg-sepia-800' : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            Sharing &amp; members…
          </button>
          <button
            role="menuitem"
            onClick={() => {
              onCreate();
              setOpen(false);
            }}
            className={`text-left px-2 py-1.5 rounded ${
              darkMode ? 'text-sepia-300 hover:bg-sepia-800' : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            New shared inventory…
          </button>
        </div>
      )}
    </div>
  );
};
