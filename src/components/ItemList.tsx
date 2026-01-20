import React, { useState, useEffect, useImperativeHandle, forwardRef, useRef } from 'react';
import { Item, CustomFieldDefinition } from '../services/api';

interface ItemListProps {
  items: Item[];
  selectedIndex: number;
  selectedIds: Set<number>;
  visibleColumns: (keyof Item | string)[];
  customFields: CustomFieldDefinition[];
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
  isExpanded: () => boolean;
  closeAll: () => void;
  saveEdit: () => void;
}

// Helper to format cell values (handles both built-in and custom fields)
const formatCellValue = (item: Item, field: keyof Item | string, customFields: CustomFieldDefinition[]): string => {
  // Check if it's a custom field
  const customField = customFields.find(cf => cf.key === field);
  if (customField) {
    const value = item.custom_fields?.[customField.key];
    if (value === undefined || value === null) return '—';
    if (customField.type === 'date' && value) {
      return new Date(value as string).toLocaleDateString();
    }
    const str = String(value);
    return str.trim() || '—';
  }

  // Built-in field handling
  const value = item[field as keyof Item];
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
  ({ items, selectedIndex, selectedIds, visibleColumns, customFields, isAddingItem = false, onDelete, onUpdate, onToggleSelect }, ref) => {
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
    isExpanded: () => expandedId !== null,
    closeAll: () => {
      setExpandedId(null);
      setEditingId(null);
    },
    saveEdit: () => {
      if (editedItem) {
        onUpdate(editedItem);
        setEditingId(null);
        setTagInput('');
      }
    }
  }));

  // When selection changes, scroll into view and move expanded details if open
  useEffect(() => {
    const selectedItem = items[selectedIndex];
    if (selectedItem) {
      // Scroll selected item into view
      const element = document.getElementById(`item-${selectedItem.id}`);
      element?.scrollIntoView({ block: 'nearest', behavior: 'auto' });

      // If details are expanded on a different item, move expansion to selected item
      if (expandedId !== null && expandedId !== selectedItem.id) {
        setExpandedId(selectedItem.id);
        setEditingId(null); // Close edit mode when moving to new item
        setEditedItem(selectedItem);
      }
    }
  }, [selectedIndex, items]);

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
            className={`p-2 cursor-pointer transition-colors ${
              index === selectedIndex
                ? isAddingItem
                  ? 'bg-gray-50 border-l-4 border-gray-300'
                  : 'bg-blue-50 border-l-4 border-blue-500'
                : selectedIds.has(item.id)
                  ? 'bg-green-50 border-l-4 border-green-500'
                  : 'bg-white hover:bg-gray-50 border-l-4 border-transparent'
            }`}
            onClick={(e) => {
              // Click to select, Ctrl/Cmd+click for multi-select
              onToggleSelect(item.id, index, e.ctrlKey || e.metaKey);
              // Toggle expansion on regular click (not Ctrl/Cmd+click)
              if (!e.ctrlKey && !e.metaKey) {
                if (expandedId === item.id) {
                  setExpandedId(null);
                  setEditingId(null);
                } else {
                  setExpandedId(item.id);
                  setEditingId(null);
                  setEditedItem(item);
                }
              }
            }}
          >
            {/* Mobile layout - stacked, visible below sm breakpoint */}
            <div className="sm:hidden">
              <div className="flex justify-between items-start gap-2">
                <div
                  className="flex-1 min-w-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    // On mobile, tapping the content area toggles expansion
                    onToggleSelect(item.id, index, false);
                    if (expandedId === item.id) {
                      setExpandedId(null);
                      setEditingId(null);
                    } else {
                      setExpandedId(item.id);
                      setEditingId(null);
                      setEditedItem(item);
                    }
                  }}
                >
                  <div className="font-medium text-base truncate" title={item.name}>
                    {item.name}
                  </div>
                  {item.current_location && (
                    <div className="text-sm text-gray-500 truncate">
                      <span className="text-gray-400">Location:</span> {item.current_location}
                    </div>
                  )}
                  {item.tags && item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {item.tags.slice(0, 3).map(tag => (
                        <span
                          key={tag}
                          className="px-1.5 py-0.5 bg-blue-100 text-blue-800 rounded text-xs"
                        >
                          {tag}
                        </span>
                      ))}
                      {item.tags.length > 3 && (
                        <span className="text-xs text-gray-400">+{item.tags.length - 3}</span>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  {expandedId === item.id && (
                    <button
                      onClick={(e) => handleEdit(item, e)}
                      className="px-2 py-1 text-blue-500 hover:text-blue-600 text-sm"
                    >
                      {editingId === item.id ? 'Cancel' : 'Edit'}
                    </button>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(item.id);
                    }}
                    className="px-2 py-1 text-red-600 hover:text-red-700 text-sm"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>

            {/* Desktop layout - grid, visible at sm breakpoint and above */}
            <div className="hidden sm:flex justify-between items-center">
              <div
                className="grid gap-4 flex-1 min-w-0"
                style={{
                  gridTemplateColumns: `2fr ${visibleColumns.map(() => '1fr').join(' ')}`
                }}
              >
                {/* Name column (always first, wider) */}
                <span
                  className="truncate font-medium"
                  title={item.name}
                >
                  {item.name}
                </span>
                {/* Other columns */}
                {visibleColumns.map((col) => {
                  const value = formatCellValue(item, col, customFields);
                  return (
                    <span
                      key={col}
                      className="truncate text-gray-500 text-sm"
                      title={value !== '—' ? value : undefined}
                    >
                      {value}
                    </span>
                  );
                })}
              </div>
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
          </div>

          {/* Expanded Details Section */}
          {expandedId === item.id && (
            <div className="p-3 sm:p-4 bg-gray-50">
              {editingId === item.id && editedItem ? (
                <form
                  onSubmit={handleSubmit}
                  className="space-y-3 sm:space-y-4"
                >
                  <div>
                    <label className="block text-sm text-gray-600 mb-1">Name</label>
                    <input
                      ref={editNameRef}
                      name="name"
                      value={editedItem.name}
                      onChange={handleChange}
                      className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div>
                      <label className="block text-sm text-gray-600 mb-1">Quantity</label>
                      <input
                        name="quantity"
                        type="number"
                        value={editedItem.quantity || ''}
                        onChange={handleChange}
                        className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-600 mb-1">Weight</label>
                      <input
                        name="weight"
                        type="number"
                        step="0.01"
                        value={editedItem.weight || ''}
                        onChange={handleChange}
                        className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-600 mb-1">Current Location</label>
                      <input
                        name="current_location"
                        value={editedItem.current_location || ''}
                        onChange={handleChange}
                        className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-600 mb-1">Intended Location</label>
                      <input
                        name="intended_location"
                        value={editedItem.intended_location || ''}
                        onChange={handleChange}
                        className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-600 mb-1">Owner</label>
                      <input
                        name="owner"
                        value={editedItem.owner || ''}
                        onChange={handleChange}
                        className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-600 mb-1">Status</label>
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
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 mb-1">Notes</label>
                    <input
                      name="notes"
                      value={editedItem.notes || ''}
                      onChange={handleChange}
                      className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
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
                  {/* Custom Fields */}
                  {customFields.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-gray-200">
                      <label className="block text-sm text-gray-600">Custom Fields</label>
                      <div className="grid grid-cols-2 gap-4">
                        {customFields.map(cf => (
                          <div key={cf.key}>
                            <label className="block text-xs text-gray-500 mb-1">{cf.label}</label>
                            <input
                              type={cf.type === 'number' ? 'number' : cf.type === 'date' ? 'date' : 'text'}
                              value={editedItem.custom_fields?.[cf.key] ?? ''}
                              onChange={(e) => {
                                const value = cf.type === 'number' && e.target.value
                                  ? Number(e.target.value)
                                  : e.target.value;
                                setEditedItem({
                                  ...editedItem,
                                  custom_fields: {
                                    ...editedItem.custom_fields,
                                    [cf.key]: value
                                  }
                                });
                              }}
                              className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  <button type="submit" className="w-full p-2 bg-blue-500 hover:bg-blue-600 text-white rounded">
                    Save Changes
                  </button>
                </form>
              ) : (
                <div className="space-y-3 text-gray-600">
                  {/* Grid layout for clear label/value separation */}
                  <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
                    {/* Always show name */}
                    <span className="text-gray-500 text-sm">Name</span>
                    <span className="font-medium">{item.name}</span>

                    {/* Other fields */}
                    {Object.entries({
                      Quantity: item.quantity,
                      Weight: item.weight,
                      Location: item.current_location,
                      "Intended Location": item.intended_location,
                      "Location Notes": item.location_notes,
                      Owner: item.owner,
                      Status: item.status,
                      Notes: item.notes
                    }).map(([label, value]) =>
                      value !== undefined && value !== null && String(value).trim() !== '' ? (
                        <React.Fragment key={label}>
                          <span className="text-gray-500 text-sm">{label}</span>
                          <span>{value}</span>
                        </React.Fragment>
                      ) : null
                    )}
                  </div>

                  {/* Tags section */}
                  {item.tags && item.tags.length > 0 && (
                    <div>
                      <span className="text-gray-500 text-sm block mb-1">Tags</span>
                      <div className="flex flex-wrap gap-1">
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

                  {/* Custom fields section */}
                  {customFields.length > 0 && item.custom_fields && Object.keys(item.custom_fields).some(key =>
                    customFields.some(cf => cf.key === key) &&
                    item.custom_fields![key] !== undefined &&
                    item.custom_fields![key] !== null &&
                    String(item.custom_fields![key]).trim() !== ''
                  ) && (
                    <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 pt-2 border-t border-gray-200">
                      {customFields.map(cf => {
                        const value = item.custom_fields?.[cf.key];
                        if (value === undefined || value === null || String(value).trim() === '') return null;
                        const displayValue = cf.type === 'date' && value
                          ? new Date(value as string).toLocaleDateString()
                          : String(value);
                        return (
                          <React.Fragment key={cf.key}>
                            <span className="text-gray-500 text-sm">{cf.label}</span>
                            <span>{displayValue}</span>
                          </React.Fragment>
                        );
                      })}
                    </div>
                  )}

                  {/* Timestamps */}
                  {item.created_at && (
                    <p className="text-xs text-gray-400 pt-2 border-t border-gray-200">
                      Added: {new Date(item.created_at).toLocaleDateString()}
                      {item.updated_at && item.updated_at !== item.created_at && (
                        <span> · Updated: {new Date(item.updated_at).toLocaleString(undefined, {
                          dateStyle: 'short',
                          timeStyle: 'short'
                        })}</span>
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