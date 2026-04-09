import React, { useState } from 'react';
import { CustomFieldDefinition } from '../services/api';

interface CustomFieldsModalProps {
  customFields: CustomFieldDefinition[];
  onAdd: (field: CustomFieldDefinition) => void;
  onDelete: (key: string) => void;
  onClose: () => void;
}

export const CustomFieldsModal: React.FC<CustomFieldsModalProps> = ({
  customFields,
  onAdd,
  onDelete,
  onClose
}) => {
  const [newField, setNewField] = useState<{ label: string; type: 'text' | 'number' | 'date' }>({ label: '', type: 'text' });
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const generateKey = (label: string): string => {
    return `custom_${label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}`;
  };

  const handleAdd = () => {
    if (!newField.label.trim()) {
      setError('Please enter a field name');
      return;
    }

    const key = generateKey(newField.label);

    if (customFields.some(f => f.key === key)) {
      setError('A field with this name already exists');
      return;
    }

    onAdd({
      key,
      label: newField.label.trim(),
      type: newField.type
    });

    setNewField({ label: '', type: 'text' });
    setError(null);
  };

  const handleDeleteClick = (key: string) => {
    setDeleteConfirm(key);
  };

  const confirmDelete = (key: string) => {
    onDelete(key);
    setDeleteConfirm(null);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-lg w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="p-4 border-b flex justify-between items-center sticky top-0 bg-white">
          <h2 className="text-lg font-semibold">Manage Custom Fields</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-xl">
            &times;
          </button>
        </div>

        <div className="p-4 space-y-6">
          {/* Add new field */}
          <div>
            <h3 className="font-medium text-gray-700 mb-3">Add New Field</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newField.label}
                onChange={(e) => {
                  setNewField({ ...newField, label: e.target.value });
                  setError(null);
                }}
                placeholder="Field name (e.g., Serial Number)"
                className="flex-1 p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAdd();
                  }
                }}
              />
              <select
                value={newField.type}
                onChange={(e) => setNewField({ ...newField, type: e.target.value as 'text' | 'number' | 'date' })}
                className="p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
              >
                <option value="text">Text</option>
                <option value="number">Number</option>
                <option value="date">Date</option>
              </select>
              <button
                onClick={handleAdd}
                className="px-4 py-2 bg-orange-500 text-white rounded hover:bg-orange-600"
              >
                Add
              </button>
            </div>
            {error && (
              <p className="text-red-500 text-sm mt-1">{error}</p>
            )}
          </div>

          {/* Existing custom fields */}
          <div>
            <h3 className="font-medium text-gray-700 mb-3">
              Custom Fields ({customFields.length})
            </h3>
            {customFields.length === 0 ? (
              <p className="text-gray-500 text-sm italic">
                No custom fields defined. Add one above to get started.
              </p>
            ) : (
              <div className="space-y-2">
                {customFields.map(field => (
                  <div
                    key={field.key}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded border"
                  >
                    <div>
                      <span className="font-medium">{field.label}</span>
                      <span className="text-gray-500 text-sm ml-2">({field.type})</span>
                    </div>
                    {deleteConfirm === field.key ? (
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-red-600">Delete this field?</span>
                        <button
                          onClick={() => confirmDelete(field.key)}
                          className="px-2 py-1 bg-red-500 text-white text-sm rounded hover:bg-red-600"
                        >
                          Yes
                        </button>
                        <button
                          onClick={() => setDeleteConfirm(null)}
                          className="px-2 py-1 text-gray-600 text-sm hover:text-gray-800"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleDeleteClick(field.key)}
                        className="text-red-500 hover:text-red-700 text-sm"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Info note */}
          <div className="text-sm text-gray-500 bg-orange-50 p-3 rounded">
            <strong>Note:</strong> Custom fields are added to all items and can be shown as columns.
            Deleting a field removes it from the column options but preserves any data already saved on items.
          </div>
        </div>

        <div className="p-4 border-t bg-gray-50">
          <button
            onClick={onClose}
            className="w-full p-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
