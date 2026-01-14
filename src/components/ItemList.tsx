import React, { useState, useEffect, useImperativeHandle, forwardRef, useRef } from 'react';
import { Item } from '../services/api';

interface ItemListProps {
  items: Item[];
  selectedIndex: number;
  selectedIds: Set<number>;
  visibleColumns: (keyof Item)[];
  isAddingItem?: boolean;
  onDelete: (id: number) => void;
  onUpdate: (item: Item) => void;
  onToggleSelect: (id: number, index: number, ctrlKey: boolean) => void;
}

export interface ItemListHandle {
  toggleExpand: () => void;
  toggleEdit: () => void;
  focusTags: () => void;
  deleteSelected: () => void;
  isEditing: () => boolean;
  closeAll: () => void;
}

// Helper to format cell values
const formatCellValue = (item: Item, field: keyof Item): string => {
  const value = item[field];
  if (value === undefined || value === null) return '—';
  if (field === 'created_at' || field === 'updated_at') {
    return new Date(value as string).toLocaleDateString();
  }
  if (field === 'tags' && Array.isArray(value)) {
    return value.length > 0 ? value.join(', ') : '—';
  }
  const str = String(value);
  return str.trim() || '—';
};

export const ItemList = forwardRef<ItemListHandle, ItemListProps>(
  ({ items, selectedIndex, selectedIds, visibleColumns, isAddingItem = false, onDelete, onUpdate, onToggleSelect }, ref) => {
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editedItem, setEditedItem] = useState<Item | null>(null);
  const [tagInput, setTagInput] = useState('');
  const editNameRef = useRef<HTMLInputElement>(null);
  const tagInputRef = useRef<HTMLInputElement>(null);

  // Expose methods to parent via ref
  useImperativeHandle(ref, () => ({
    toggleExpand: () => {
      const item = items[selectedIndex];
      if (item) {
        if (expandedId === item.id) {
          setExpandedId(null);
          setEditingId(null);
        } else {
          setExpandedId(item.id);
          setEditingId(null);
          setEditedItem(item);
        }
      }
    },
    toggleEdit: () => {
      const item = items[selectedIndex];
      if (item) {
        if (editingId === item.id) {
          // Currently editing - cancel edit
          setEditingId(null);
        } else {
          // Start editing - expand if needed and enter edit mode
          setExpandedId(item.id);
          setEditingId(item.id);
          setEditedItem({ ...item });
          // Focus name field after render
          setTimeout(() => editNameRef.current?.focus(), 0);
        }
      }
    },
    focusTags: () => {
      const item = items[selectedIndex];
      if (item) {
        // Open edit mode and focus tags input
        setExpandedId(item.id);
        setEditingId(item.id);
        setEditedItem({ ...item });
        setTimeout(() => tagInputRef.current?.focus(), 0);
      }
    },
    deleteSelected: () => {
      const item = items[selectedIndex];
      if (item) {
        onDelete(item.id);
      }
    },
    isEditing: () => editingId !== null,
    closeAll: () => {
      setExpandedId(null);
      setEditingId(null);
    }
  }));

  // Auto-expand when selection changes to keep selected item visible
  useEffect(() => {
    // Scroll selected item into view
    const selectedItem = items[selectedIndex];
    if (selectedItem) {
      const element = document.getElementById(`item-${selectedItem.id}`);
      element?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedIndex, items]);

  const handleExpand = (item: Item) => {
    if (expandedId === item.id) {
      setExpandedId(null);
      setEditingId(null);
    } else {
      setExpandedId(item.id);
      setEditingId(null);
      setEditedItem(item);
    }
  };

  const handleEdit = (item: Item, e: React.MouseEvent) => {
    e.stopPropagation();
    if (editingId === item.id) {
      setEditingId(null);
    } else {
      setEditingId(item.id);
      setEditedItem({ ...item });
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (editedItem) {
      const { name, value } = e.target;
      if (name === 'quantity' || name === 'weight') {
        setEditedItem({ ...editedItem, [name]: value ? Number(value) : undefined });
      } else {
        setEditedItem({ ...editedItem, [name]: value });
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editedItem) {
      onUpdate(editedItem);
      setEditingId(null);
      setTagInput('');
    }
  };

  const addTag = () => {
    if (!tagInput.trim() || !editedItem) return;
    const currentTags = editedItem.tags || [];
    if (!currentTags.includes(tagInput.trim())) {
      const newTags = [...currentTags, tagInput.trim()];
      const updatedItem = { ...editedItem, tags: newTags };
      setEditedItem(updatedItem);
      onUpdate(updatedItem); // Auto-save immediately
    }
    setTagInput('');
  };

  const removeTag = (tagToRemove: string) => {
    if (!editedItem) return;
    const currentTags = editedItem.tags || [];
    const newTags = currentTags.filter(t => t !== tagToRemove);
    const updatedItem = { ...editedItem, tags: newTags };
    setEditedItem(updatedItem);
    onUpdate(updatedItem); // Auto-save immediately
  };

  return (
    <>
      {items.map((item, index) => (
        <div key={item.id} id={`item-${item.id}`} className="divide-y divide-gray-100">
          <div
            className={`p-3 cursor-pointer transition-colors ${
              selectedIds.has(item.id)
                ? 'bg-green-50 border-l-4 border-green-500'
                : index === selectedIndex
                  ? isAddingItem
                    ? 'bg-gray-50 border-l-4 border-gray-300'
                    : 'bg-blue-50 border-l-4 border-blue-500'
                  : 'bg-white hover:bg-gray-50 border-l-4 border-transparent'
            }`}
            onClick={(e) => {
              // Click to select, Ctrl/Cmd+click for multi-select
              onToggleSelect(item.id, index, e.ctrlKey || e.metaKey);
            }}
          >
            {/* Top row: Name (always visible, full width) */}
            <div className="flex justify-between items-start mb-1">
              <span className="font-medium text-gray-900">{item.name}</span>
              <div className="flex items-center gap-2 flex-shrink-0">
                {expandedId === item.id && (
                  <button
                    onClick={(e) => handleEdit(item, e)}
                    className="px-3 py-1 text-blue-500 hover:text-blue-600 text-sm"
                  >
                    {editingId === item.id ? 'Cancel' : 'Edit'}
                  </button>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(item.id);
                  }}
                  className="px-3 py-1 text-red-600 hover:text-red-700 text-sm"
                >
                  Delete
                </button>
              </div>
            </div>
            {/* Bottom row: Other columns (excluding name) */}
            {visibleColumns.filter(col => col !== 'name').length > 0 && (
              <div
                className="grid gap-4 min-w-0"
                style={{ gridTemplateColumns: `repeat(${visibleColumns.filter(col => col !== 'name').length}, minmax(0, 1fr))` }}
              >
                {visibleColumns.filter(col => col !== 'name').map((col) => (
                  <span
                    key={col}
                    className="truncate text-gray-500 text-sm"
                  >
                    {formatCellValue(item, col)}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Expanded Details Section */}
          {expandedId === item.id && (
            <div className="p-4 bg-gray-50">
              {editingId === item.id && editedItem ? (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <input
                    ref={editNameRef}
                    name="name"
                    value={editedItem.name}
                    onChange={handleChange}
                    className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <input
                      name="quantity"
                      type="number"
                      value={editedItem.quantity || ''}
                      onChange={handleChange}
                      placeholder="Quantity"
                      className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <input
                      name="weight"
                      type="number"
                      step="0.01"
                      value={editedItem.weight || ''}
                      onChange={handleChange}
                      placeholder="Weight"
                      className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <input
                      name="category"
                      value={editedItem.category || ''}
                      onChange={handleChange}
                      placeholder="Category"
                      className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <input
                      name="current_location"
                      value={editedItem.current_location || ''}
                      onChange={handleChange}
                      placeholder="Current Location"
                      className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <input
                      name="intended_location"
                      value={editedItem.intended_location || ''}
                      onChange={handleChange}
                      placeholder="Intended Location"
                      className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <input
                      name="owner"
                      value={editedItem.owner || ''}
                      onChange={handleChange}
                      placeholder="Owner"
                      className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <select
                    name="status"
                    value={editedItem.status || 'Keep'}
                    onChange={handleChange}
                    className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="Keep">Keep</option>
                    <option value="Sell">Sell</option>
                    <option value="Discard">Discard</option>
                  </select>
                  <input
                    name="notes"
                    value={editedItem.notes || ''}
                    onChange={handleChange}
                    placeholder="Notes"
                    className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                  {/* Tags with chip UI */}
                  <div>
                    <label className="block text-sm text-gray-600 mb-1">Tags</label>
                    <div className="flex gap-2 mb-2">
                      <input
                        ref={tagInputRef}
                        type="text"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addTag();
                          }
                        }}
                        placeholder="Add tag..."
                        className="flex-1 p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                      <button
                        type="button"
                        onClick={addTag}
                        className="px-3 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
                      >
                        Add
                      </button>
                    </div>
                    {(editedItem.tags || []).length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {(editedItem.tags || []).map(tag => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-sm"
                          >
                            {tag}
                            <button
                              type="button"
                              onClick={() => removeTag(tag)}
                              className="text-blue-600 hover:text-blue-800 font-bold"
                            >
                              &times;
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <button type="submit" className="w-full p-2 bg-blue-500 hover:bg-blue-600 text-white rounded">
                    Save Changes
                  </button>
                </form>
              ) : (
                <div className="space-y-2 text-gray-600">
                  {/* Always show name */}
                  <p><span className="font-semibold">Name:</span> {item.name}</p>
                  {Object.entries({
                    Quantity: item.quantity,
                    Weight: item.weight,
                    Category: item.category,
                    Location: item.current_location,
                    "Intended Location": item.intended_location,
                    "Location Notes": item.location_notes,
                    Owner: item.owner,
                    Status: item.status,
                    Notes: item.notes
                  }).map(([label, value]) =>
                    value !== undefined && value !== null && String(value).trim() !== '' ? (
                      <p key={label}><span className="font-semibold">{label}:</span> {value}</p>
                    ) : null
                  )}
                  {item.tags && item.tags.length > 0 && (
                    <div>
                      <span className="font-semibold">Tags:</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {item.tags.map(tag => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded-full text-sm"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {item.created_at && (
                    <p className="text-xs text-gray-400">
                      Added: {new Date(item.created_at).toLocaleDateString()}
                      {item.updated_at && item.updated_at !== item.created_at && (
                        <span> · Updated: {new Date(item.updated_at).toLocaleDateString()}</span>
                      )}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </>
  );
});