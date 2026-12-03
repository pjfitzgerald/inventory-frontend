import React, { useState, useEffect, useImperativeHandle, forwardRef, useRef } from 'react';
import { Item, CustomFieldDefinition } from '../services/api';
import { TypeaheadInput } from './TypeaheadInput';
import { PhotoStrip } from './PhotoStrip';

interface ItemListProps {
  items: Item[];
  selectedIndex: number;
  selectedIds: Set<number>;
  visibleColumns: (keyof Item | string)[];
  customFields: CustomFieldDefinition[];
  isAddingItem?: boolean;
  darkMode?: boolean;
  // False when the user is a viewer on a shared inventory: rows stay readable
  // and expandable, but nothing offers to change them.
  canEdit?: boolean;
  // Typeahead suggestions
  locationSuggestions?: string[];
  sublocationSuggestions?: string[];
  ownerSuggestions?: string[];
  tagSuggestions?: string[];
  onDelete: (id: number) => void;
  onUpdate: (item: Item) => void;
  onToggleSelect: (id: number, index: number, ctrlKey: boolean) => void;
  // A photo was added or removed; the server's copy of the item replaces ours.
  onItemChange?: (item: Item) => void;
}

// Width reserved on the right of every desktop row for the action buttons.
// It is fixed rather than content-sized because the Edit button only appears
// on the expanded row: letting the actions block size itself meant the grid
// beside it (flex-1) shrank by the button's width whenever a row was expanded,
// nudging every column in that row left and breaking alignment with its
// neighbours. The column-header strip reserves the same width, so the headers
// line up with the rows too — previously it only allowed for Delete.
export const ROW_ACTIONS_WIDTH = '9.5rem';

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
  ({ items, selectedIndex, selectedIds, visibleColumns, customFields, isAddingItem = false, darkMode = false, canEdit = true, locationSuggestions = [], sublocationSuggestions = [], ownerSuggestions = [], tagSuggestions = [], onDelete, onUpdate, onToggleSelect, onItemChange }, ref) => {
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editedItem, setEditedItem] = useState<Item | null>(null);
  const [tagInput, setTagInput] = useState('');
  // Whether the sublocation field is on screen. Shown automatically when the
  // item already has one, and opened by the "+ Add sublocation" link
  // otherwise, so the form doesn't grow a mostly-empty field for everyone.
  const [showSublocation, setShowSublocation] = useState(false);
  const editNameRef = useRef<HTMLInputElement>(null);
  const tagInputRef = useRef<HTMLInputElement>(null);
  const sublocationRef = useRef<HTMLInputElement>(null);
  const editFormRef = useRef<HTMLFormElement>(null);

  // Typeahead fields swallow Enter before it reaches the form, so they submit
  // it explicitly — Enter from any field in the edit form saves the item.
  const submitEditForm = () => editFormRef.current?.requestSubmit();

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
      if (!canEdit) return;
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
      if (!canEdit) return;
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
      if (!canEdit) return;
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

  // A fresh edit shows the sublocation field only if the item already has one;
  // otherwise it stays behind the "+ Add sublocation" link. Keying off
  // editingId covers every way editing can start (the row button, `e`, `t`,
  // moving the expansion to another row) in one place.
  useEffect(() => {
    const item = items.find(i => i.id === editingId);
    setShowSublocation(Boolean(item?.sublocation?.trim()));
  }, [editingId]);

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
        <div key={item.id} id={`item-${item.id}`} className={`divide-y ${darkMode ? 'divide-sepia-800' : 'divide-gray-100'}`}>
          <div
            className={`p-2 cursor-pointer transition-colors ${
              index === selectedIndex
                ? isAddingItem
                  ? darkMode
                    ? 'bg-sepia-800 border-l-4 border-sepia-600'
                    : 'bg-gray-50 border-l-4 border-gray-300'
                  : 'bg-accent-bg border-l-4 border-accent'
                : selectedIds.has(item.id)
                  ? darkMode
                    ? 'bg-sepia-700 border-l-4 border-sepia-400'
                    : 'bg-green-50 border-l-4 border-green-500'
                  : darkMode
                    ? 'bg-sepia-900 hover:bg-sepia-800 border-l-4 border-transparent'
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
                  <div className={`font-medium text-base truncate ${darkMode ? 'text-sepia-100' : ''}`} title={item.name}>
                    {item.name}
                  </div>
                  {item.current_location && (
                    <div className={`text-sm truncate ${darkMode ? 'text-sepia-400' : 'text-gray-500'}`}>
                      <span className={darkMode ? 'text-sepia-500' : 'text-gray-400'}>Location:</span> {item.current_location}
                    </div>
                  )}
                  {item.tags && item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {item.tags.slice(0, 3).map(tag => (
                        <span
                          key={tag}
                          className={`px-1.5 py-0.5 rounded text-xs bg-accent-bg text-accent-strong`}
                        >
                          {tag}
                        </span>
                      ))}
                      {item.tags.length > 3 && (
                        <span className={`text-xs ${darkMode ? 'text-sepia-500' : 'text-gray-400'}`}>+{item.tags.length - 3}</span>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  {canEdit && expandedId === item.id && (
                    <button
                      onClick={(e) => handleEdit(item, e)}
                      className={`px-2 py-1 text-sm text-accent hover:text-accent-hover`}
                    >
                      {editingId === item.id ? 'Cancel' : 'Edit'}
                    </button>
                  )}
                  {canEdit && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(item.id);
                      }}
                      className="px-2 py-1 text-red-600 hover:text-red-700 text-sm"
                    >
                      Delete
                    </button>
                  )}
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
                  className={`truncate font-medium ${darkMode ? 'text-sepia-100' : ''}`}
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
                      className={`truncate text-sm ${darkMode ? 'text-sepia-400' : 'text-gray-500'}`}
                      title={value !== '—' ? value : undefined}
                    >
                      {value}
                    </span>
                  );
                })}
              </div>
              <div
                className="flex items-center justify-end gap-2 flex-shrink-0"
                style={{ width: canEdit ? ROW_ACTIONS_WIDTH : 0 }}
              >
                {canEdit && (
                  // Always in the layout, only sometimes visible — hidden with
                  // `invisible` rather than unmounted so the row's width never
                  // changes. The fixed w-16 also stops the Edit → Cancel label
                  // change from shifting Delete along.
                  <button
                    onClick={(e) => handleEdit(item, e)}
                    tabIndex={expandedId === item.id ? undefined : -1}
                    aria-hidden={expandedId === item.id ? undefined : true}
                    className={`w-16 px-3 py-1 text-sm text-accent hover:text-accent-hover ${
                      expandedId === item.id ? '' : 'invisible pointer-events-none'
                    }`}
                  >
                    {editingId === item.id ? 'Cancel' : 'Edit'}
                  </button>
                )}
                {canEdit && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(item.id);
                    }}
                    className="px-3 py-1 text-red-600 hover:text-red-700 text-sm"
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Expanded Details Section */}
          {expandedId === item.id && (
            <div className={`p-3 sm:p-4 ${darkMode ? 'bg-sepia-800' : 'bg-gray-50'}`}>
              {editingId === item.id && editedItem ? (
                <form
                  ref={editFormRef}
                  onSubmit={handleSubmit}
                  className="space-y-3 sm:space-y-4"
                >
                  <div>
                    <label className={`block text-sm mb-1 ${darkMode ? 'text-sepia-400' : 'text-gray-600'}`}>Name</label>
                    <input
                      ref={editNameRef}
                      name="name"
                      value={editedItem.name}
                      onChange={handleChange}
                      className={`w-full p-2 border rounded focus:ring-2 focus:ring-accent focus:border-accent ${darkMode ? 'bg-sepia-900 border-sepia-600 text-sepia-100' : ''}`}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div>
                      <label className={`block text-sm mb-1 ${darkMode ? 'text-sepia-400' : 'text-gray-600'}`}>Quantity</label>
                      <input
                        name="quantity"
                        type="number"
                        value={editedItem.quantity || ''}
                        onChange={handleChange}
                        className={`w-full p-2 border rounded focus:ring-2 focus:ring-accent focus:border-accent ${darkMode ? 'bg-sepia-900 border-sepia-600 text-sepia-100' : ''}`}
                      />
                    </div>
                    <div>
                      <label className={`block text-sm mb-1 ${darkMode ? 'text-sepia-400' : 'text-gray-600'}`}>Weight</label>
                      <input
                        name="weight"
                        type="number"
                        step="0.01"
                        value={editedItem.weight || ''}
                        onChange={handleChange}
                        className={`w-full p-2 border rounded focus:ring-2 focus:ring-accent focus:border-accent ${darkMode ? 'bg-sepia-900 border-sepia-600 text-sepia-100' : ''}`}
                      />
                    </div>
                    {/* The two locations share a row of their own so the swap
                        control can sit between them, and so the sublocation
                        field can appear directly under the one it belongs to. */}
                    <div className="sm:col-span-2">
                      <div className="flex items-end gap-2">
                        <div className="flex-1 min-w-0">
                          <label className={`block text-sm mb-1 ${darkMode ? 'text-sepia-400' : 'text-gray-600'}`}>Current Location</label>
                          <TypeaheadInput
                            name="current_location"
                            value={editedItem.current_location || ''}
                            onChange={(value) => setEditedItem({ ...editedItem, current_location: value })}
                            suggestions={locationSuggestions}
                            darkMode={darkMode}
                            submitOnSuggestionSelect={false}
                            onSubmit={submitEditForm}
                            onEmptyEnter={submitEditForm}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setEditedItem({
                              ...editedItem,
                              current_location: editedItem.intended_location || '',
                              intended_location: editedItem.current_location || ''
                            })
                          }
                          title="Swap current and intended location"
                          aria-label="Swap current and intended location"
                          className={`shrink-0 px-2 py-2 rounded text-accent hover:bg-accent-bg ${
                            darkMode ? 'border border-sepia-600' : 'border border-gray-300'
                          }`}
                        >
                          &#8646;
                        </button>
                        <div className="flex-1 min-w-0">
                          <label className={`block text-sm mb-1 ${darkMode ? 'text-sepia-400' : 'text-gray-600'}`}>Intended Location</label>
                          <TypeaheadInput
                            name="intended_location"
                            value={editedItem.intended_location || ''}
                            onChange={(value) => setEditedItem({ ...editedItem, intended_location: value })}
                            suggestions={locationSuggestions}
                            darkMode={darkMode}
                            submitOnSuggestionSelect={false}
                            onSubmit={submitEditForm}
                            onEmptyEnter={submitEditForm}
                          />
                        </div>
                      </div>

                      {/* Sublocation is opt-in: a quiet link until there is a
                          location for it to sit under, then a real field. */}
                      {editedItem.current_location?.trim() && !showSublocation && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowSublocation(true);
                            setTimeout(() => sublocationRef.current?.focus(), 0);
                          }}
                          className="mt-1 text-sm text-accent hover:text-accent-hover"
                        >
                          + Add sublocation
                        </button>
                      )}
                      {showSublocation && (
                        <div className="mt-2">
                          <label className={`block text-sm mb-1 ${darkMode ? 'text-sepia-400' : 'text-gray-600'}`}>Sublocation</label>
                          <TypeaheadInput
                            name="sublocation"
                            inputRef={sublocationRef}
                            value={editedItem.sublocation || ''}
                            onChange={(value) => setEditedItem({ ...editedItem, sublocation: value })}
                            suggestions={sublocationSuggestions}
                            placeholder="e.g. top shelf, side pocket"
                            darkMode={darkMode}
                            submitOnSuggestionSelect={false}
                            onSubmit={submitEditForm}
                            onEmptyEnter={submitEditForm}
                          />
                        </div>
                      )}
                    </div>
                    <div>
                      <label className={`block text-sm mb-1 ${darkMode ? 'text-sepia-400' : 'text-gray-600'}`}>Owner</label>
                      <TypeaheadInput
                        name="owner"
                        value={editedItem.owner || ''}
                        onChange={(value) => setEditedItem({ ...editedItem, owner: value })}
                        suggestions={ownerSuggestions}
                        darkMode={darkMode}
                        submitOnSuggestionSelect={false}
                        onSubmit={submitEditForm}
                        onEmptyEnter={submitEditForm}
                      />
                    </div>
                    <div>
                      <label className={`block text-sm mb-1 ${darkMode ? 'text-sepia-400' : 'text-gray-600'}`}>Status</label>
                      <select
                        name="status"
                        value={editedItem.status || 'Keep'}
                        onChange={handleChange}
                        className={`w-full p-2 border rounded focus:ring-2 focus:ring-accent focus:border-accent ${darkMode ? 'bg-sepia-900 border-sepia-600 text-sepia-100' : ''}`}
                      >
                        <option value="Keep">Keep</option>
                        <option value="Sell">Sell</option>
                        <option value="Discard">Discard</option>
                      </select>
                    </div>
                  </div>
                  {/* Location notes has always been shown in the details pane
                      and carried through CSV, but there was nowhere to change
                      it — the only way to set one was an import. */}
                  <div>
                    <label className={`block text-sm mb-1 ${darkMode ? 'text-sepia-400' : 'text-gray-600'}`}>Location Notes</label>
                    <input
                      name="location_notes"
                      value={editedItem.location_notes || ''}
                      onChange={handleChange}
                      placeholder="How to find it once you're there"
                      className={`w-full p-2 border rounded focus:ring-2 focus:ring-accent focus:border-accent ${darkMode ? 'bg-sepia-900 border-sepia-600 text-sepia-100 placeholder-sepia-500' : ''}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-sm mb-1 ${darkMode ? 'text-sepia-400' : 'text-gray-600'}`}>Notes</label>
                    <input
                      name="notes"
                      value={editedItem.notes || ''}
                      onChange={handleChange}
                      className={`w-full p-2 border rounded focus:ring-2 focus:ring-accent focus:border-accent ${darkMode ? 'bg-sepia-900 border-sepia-600 text-sepia-100' : ''}`}
                    />
                  </div>
                  {/* Tags with chip UI */}
                  <div>
                    <label className={`block text-sm mb-1 ${darkMode ? 'text-sepia-400' : 'text-gray-600'}`}>Tags</label>
                    <div className="flex gap-2 mb-2">
                      <div className="flex-1">
                        <TypeaheadInput
                          inputRef={tagInputRef}
                          value={tagInput}
                          onChange={setTagInput}
                          suggestions={tagSuggestions.filter(t => !(editedItem.tags || []).includes(t))}
                          placeholder="Add tag..."
                          darkMode={darkMode}
                          onSubmit={addTag}
                          onEmptyEnter={submitEditForm}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={addTag}
                        className={`px-3 py-2 rounded ${darkMode ? 'bg-sepia-700 text-sepia-200 hover:bg-sepia-600' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
                      >
                        Add
                      </button>
                    </div>
                    {(editedItem.tags || []).length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {(editedItem.tags || []).map(tag => (
                          <span
                            key={tag}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-sm bg-accent-bg text-accent-strong`}
                          >
                            {tag}
                            <button
                              type="button"
                              onClick={() => removeTag(tag)}
                              className={`font-bold text-accent hover:text-accent-hover`}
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
                    <div className={`space-y-2 pt-2 border-t ${darkMode ? 'border-sepia-700' : 'border-gray-200'}`}>
                      <label className={`block text-sm ${darkMode ? 'text-sepia-400' : 'text-gray-600'}`}>Custom Fields</label>
                      <div className="grid grid-cols-2 gap-4">
                        {customFields.map(cf => (
                          <div key={cf.key}>
                            <label className={`block text-xs mb-1 ${darkMode ? 'text-sepia-500' : 'text-gray-500'}`}>{cf.label}</label>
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
                              className={`w-full p-2 border rounded focus:ring-2 focus:ring-accent focus:border-accent ${darkMode ? 'bg-sepia-900 border-sepia-600 text-sepia-100' : ''}`}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  <button type="submit" className={`w-full p-2 rounded text-white bg-accent hover:bg-accent-hover`}>
                    Save Changes
                  </button>
                </form>
              ) : (
                <div className={`space-y-3 ${darkMode ? 'text-sepia-300' : 'text-gray-600'}`}>
                  {/* Grid layout for clear label/value separation */}
                  <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
                    {/* Always show name */}
                    <span className={`text-sm ${darkMode ? 'text-sepia-500' : 'text-gray-500'}`}>Name</span>
                    <span className={`font-medium ${darkMode ? 'text-sepia-100' : ''}`}>{item.name}</span>

                    {/* Other fields */}
                    {Object.entries({
                      Quantity: item.quantity,
                      Category: item.category,
                      Weight: item.weight,
                      Location: item.current_location,
                      Sublocation: item.sublocation,
                      "Intended Location": item.intended_location,
                      "Location Notes": item.location_notes,
                      Owner: item.owner,
                      Status: item.status,
                      Notes: item.notes
                    }).map(([label, value]) =>
                      value !== undefined && value !== null && String(value).trim() !== '' ? (
                        <React.Fragment key={label}>
                          <span className={`text-sm ${darkMode ? 'text-sepia-500' : 'text-gray-500'}`}>{label}</span>
                          <span className={darkMode ? 'text-sepia-200' : ''}>{value}</span>
                        </React.Fragment>
                      ) : null
                    )}
                  </div>

                  {onItemChange && (
                    <PhotoStrip item={item} canEdit={canEdit} darkMode={darkMode} onChange={onItemChange} />
                  )}

                  {/* Tags section */}
                  {item.tags && item.tags.length > 0 && (
                    <div>
                      <span className={`text-sm block mb-1 ${darkMode ? 'text-sepia-500' : 'text-gray-500'}`}>Tags</span>
                      <div className="flex flex-wrap gap-1">
                        {item.tags.map(tag => (
                          <span
                            key={tag}
                            className={`px-2 py-0.5 rounded-full text-sm bg-accent-bg text-accent-strong`}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Take out for use: swaps current and intended location and
                      saves straight away. The point is that the item's proper
                      home stays recorded while the list stops claiming it's
                      still sitting there. */}
                  {canEdit && (item.current_location || item.intended_location) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdate({
                          ...item,
                          current_location: item.intended_location || '',
                          intended_location: item.current_location || ''
                        });
                      }}
                      title={`Swap: current becomes "${item.intended_location || '—'}", intended becomes "${item.current_location || '—'}"`}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded text-sm text-accent hover:bg-accent-bg ${
                        darkMode ? 'border border-sepia-600' : 'border border-gray-300'
                      }`}
                    >
                      <span aria-hidden="true">&#8646;</span>
                      Take out for use
                    </button>
                  )}

                  {/* Custom fields section */}
                  {customFields.length > 0 && item.custom_fields && Object.keys(item.custom_fields).some(key =>
                    customFields.some(cf => cf.key === key) &&
                    item.custom_fields![key] !== undefined &&
                    item.custom_fields![key] !== null &&
                    String(item.custom_fields![key]).trim() !== ''
                  ) && (
                    <div className={`grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 pt-2 border-t ${darkMode ? 'border-sepia-700' : 'border-gray-200'}`}>
                      {customFields.map(cf => {
                        const value = item.custom_fields?.[cf.key];
                        if (value === undefined || value === null || String(value).trim() === '') return null;
                        const displayValue = cf.type === 'date' && value
                          ? new Date(value as string).toLocaleDateString()
                          : String(value);
                        return (
                          <React.Fragment key={cf.key}>
                            <span className={`text-sm ${darkMode ? 'text-sepia-500' : 'text-gray-500'}`}>{cf.label}</span>
                            <span className={darkMode ? 'text-sepia-200' : ''}>{displayValue}</span>
                          </React.Fragment>
                        );
                      })}
                    </div>
                  )}

                  {/* Timestamps */}
                  {item.created_at && (
                    <p className={`text-xs pt-2 border-t ${darkMode ? 'text-sepia-500 border-sepia-700' : 'text-gray-400 border-gray-200'}`}>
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