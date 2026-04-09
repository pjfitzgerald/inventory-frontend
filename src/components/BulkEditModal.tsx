import React, { useState } from 'react';
import { Item } from '../services/api';

type Operation = 'set' | 'add' | 'remove' | 'clear';

interface FieldConfig {
  operation: Operation;
  value: string | number | string[];
}

interface BulkEditModalProps {
  selectedCount: number;
  onClose: () => void;
  onApply: (changes: Partial<Record<keyof Item, FieldConfig>>) => void;
}

const EDITABLE_FIELDS: { key: keyof Item; label: string; type: 'text' | 'number' | 'select' | 'tags' }[] = [
  { key: 'category', label: 'Category', type: 'text' },
  { key: 'current_location', label: 'Current Location', type: 'text' },
  { key: 'intended_location', label: 'Intended Location', type: 'text' },
  { key: 'owner', label: 'Owner', type: 'text' },
  { key: 'status', label: 'Status', type: 'select' },
  { key: 'tags', label: 'Tags', type: 'tags' },
  { key: 'notes', label: 'Notes', type: 'text' },
];

export const BulkEditModal: React.FC<BulkEditModalProps> = ({ selectedCount, onClose, onApply }) => {
  const [enabledFields, setEnabledFields] = useState<Set<keyof Item>>(new Set());
  const [fieldConfigs, setFieldConfigs] = useState<Partial<Record<keyof Item, FieldConfig>>>({});
  const [tagInput, setTagInput] = useState('');

  const toggleField = (field: keyof Item) => {
    const newEnabled = new Set(enabledFields);
    if (newEnabled.has(field)) {
      newEnabled.delete(field);
      const newConfigs = { ...fieldConfigs };
      delete newConfigs[field];
      setFieldConfigs(newConfigs);
    } else {
      newEnabled.add(field);
      const fieldDef = EDITABLE_FIELDS.find(f => f.key === field);
      setFieldConfigs({
        ...fieldConfigs,
        [field]: {
          operation: 'set',
          value: fieldDef?.type === 'tags' ? [] : ''
        }
      });
    }
    setEnabledFields(newEnabled);
  };

  const updateFieldConfig = (field: keyof Item, updates: Partial<FieldConfig>) => {
    setFieldConfigs({
      ...fieldConfigs,
      [field]: { ...fieldConfigs[field]!, ...updates }
    });
  };

  const addTag = (field: keyof Item) => {
    if (!tagInput.trim()) return;
    const currentTags = (fieldConfigs[field]?.value as string[]) || [];
    if (!currentTags.includes(tagInput.trim())) {
      updateFieldConfig(field, { value: [...currentTags, tagInput.trim()] });
    }
    setTagInput('');
  };

  const removeTag = (field: keyof Item, tagToRemove: string) => {
    const currentTags = (fieldConfigs[field]?.value as string[]) || [];
    updateFieldConfig(field, { value: currentTags.filter(t => t !== tagToRemove) });
  };

  const handleApply = () => {
    const activeChanges: Partial<Record<keyof Item, FieldConfig>> = {};
    enabledFields.forEach(field => {
      if (fieldConfigs[field]) {
        activeChanges[field] = fieldConfigs[field];
      }
    });
    onApply(activeChanges);
  };

  const getOperationsForField = (type: string): Operation[] => {
    if (type === 'tags') {
      return ['set', 'add', 'remove', 'clear'];
    }
    return ['set', 'clear'];
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="p-4 border-b flex justify-between items-center">
          <h2 className="text-lg font-semibold">
            Bulk Edit {selectedCount} Item{selectedCount !== 1 ? 's' : ''}
          </h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-xl">
            &times;
          </button>
        </div>

        <div className="p-4 space-y-4">
          <p className="text-sm text-gray-600">
            Select fields to edit. Changes will be applied to all selected items.
          </p>

          {EDITABLE_FIELDS.map(({ key, label, type }) => (
            <div key={key} className="border rounded p-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enabledFields.has(key)}
                  onChange={() => toggleField(key)}
                  className="w-4 h-4"
                />
                <span className="font-medium">{label}</span>
              </label>

              {enabledFields.has(key) && (
                <div className="mt-3 pl-6 space-y-2">
                  <div className="flex gap-2">
                    <select
                      value={fieldConfigs[key]?.operation || 'set'}
                      onChange={(e) => updateFieldConfig(key, { operation: e.target.value as Operation })}
                      className="p-2 border rounded bg-white"
                    >
                      {getOperationsForField(type).map(op => (
                        <option key={op} value={op}>
                          {op === 'set' ? 'Set to' : op === 'add' ? 'Add' : op === 'remove' ? 'Remove' : 'Clear'}
                        </option>
                      ))}
                    </select>

                    {fieldConfigs[key]?.operation !== 'clear' && (
                      <>
                        {type === 'select' && key === 'status' && (
                          <select
                            value={fieldConfigs[key]?.value as string || ''}
                            onChange={(e) => updateFieldConfig(key, { value: e.target.value })}
                            className="flex-1 p-2 border rounded bg-white"
                          >
                            <option value="">Select status...</option>
                            <option value="Keep">Keep</option>
                            <option value="Sell">Sell</option>
                            <option value="Discard">Discard</option>
                          </select>
                        )}

                        {type === 'text' && (
                          <input
                            type="text"
                            value={fieldConfigs[key]?.value as string || ''}
                            onChange={(e) => updateFieldConfig(key, { value: e.target.value })}
                            placeholder={`Enter ${label.toLowerCase()}...`}
                            className="flex-1 p-2 border rounded"
                          />
                        )}

                        {type === 'number' && (
                          <input
                            type="number"
                            value={fieldConfigs[key]?.value as number || ''}
                            onChange={(e) => updateFieldConfig(key, { value: Number(e.target.value) })}
                            placeholder={`Enter ${label.toLowerCase()}...`}
                            className="flex-1 p-2 border rounded"
                          />
                        )}

                        {type === 'tags' && (
                          <div className="flex-1">
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={tagInput}
                                onChange={(e) => setTagInput(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    addTag(key);
                                  }
                                }}
                                placeholder="Type tag and press Enter..."
                                className="flex-1 p-2 border rounded"
                              />
                              <button
                                type="button"
                                onClick={() => addTag(key)}
                                className="px-3 py-2 bg-orange-500 text-white rounded hover:bg-orange-600"
                              >
                                Add
                              </button>
                            </div>
                            {((fieldConfigs[key]?.value as string[]) || []).length > 0 && (
                              <div className="flex flex-wrap gap-2 mt-2">
                                {((fieldConfigs[key]?.value as string[]) || []).map(tag => (
                                  <span
                                    key={tag}
                                    className="inline-flex items-center gap-1 px-2 py-1 bg-orange-100 text-orange-800 rounded-full text-sm"
                                  >
                                    {tag}
                                    <button
                                      type="button"
                                      onClick={() => removeTag(key, tag)}
                                      className="text-orange-600 hover:text-orange-800 font-bold"
                                    >
                                      &times;
                                    </button>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="p-4 border-t flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-600 hover:text-gray-800"
          >
            Cancel
          </button>
          <button
            onClick={handleApply}
            disabled={enabledFields.size === 0}
            className="px-4 py-2 bg-orange-500 text-white rounded hover:bg-orange-600 disabled:bg-gray-300 disabled:cursor-not-allowed"
          >
            Apply to {selectedCount} Item{selectedCount !== 1 ? 's' : ''}
          </button>
        </div>
      </div>
    </div>
  );
};
