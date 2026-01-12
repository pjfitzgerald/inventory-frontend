import React, { useState } from 'react';
import { Item } from '../services/api';

interface ItemListProps {
  items: Item[];
  onDelete: (id: number) => void;
  onUpdate: (item: Item) => void;
}

export function ItemList({ items, onDelete, onUpdate }: ItemListProps) {
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editedItem, setEditedItem] = useState<Item | null>(null);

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
      // Cancel editing
      setEditingId(null);
    } else {
      // Start editing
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
    }
  };

  return (
    <>
      {items.map((item) => (
        <div key={item.id} className="divide-y divide-gray-100">
          <div 
            className="p-2 bg-white hover:bg-gray-50 flex justify-between items-center cursor-pointer"
            onClick={() => handleExpand(item)}
          >
            <div className="flex items-center gap-4">
              <span className="font-medium">{item.name}</span>
              <span className="text-gray-500 text-sm">
                {item.current_location}
                {item.category && ` • ${item.category}`}
              </span>
            </div>
            <div className="flex items-center gap-2">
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

          {/* Expanded Details Section */}
          {expandedId === item.id && (
            <div className="p-4 bg-gray-50">
              {editingId === item.id && editedItem ? (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <input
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
                  <button type="submit" className="w-full p-2 bg-blue-500 hover:bg-blue-600 text-white rounded">
                    Save Changes
                  </button>
                </form>
              ) : (
                <div className="space-y-2 text-gray-600">
                  {Object.entries({
                    Quantity: item.quantity,
                    Weight: item.weight,
                    Location: item.current_location,
                    Category: item.category,
                    Owner: item.owner,
                    "Intended Location": item.intended_location,
                    Status: item.status,
                    Notes: item.notes
                  }).filter(([_, value]) => value !== undefined && value !== null && String(value).trim() !== '').length === 0 ? (
                    <p className="text-gray-500 italic">No additional details available for this item.</p>
                  ) : (
                    Object.entries({
                      Quantity: item.quantity,
                      Weight: item.weight,
                      Location: item.current_location,
                      Category: item.category,
                      Owner: item.owner,
                      "Intended Location": item.intended_location,
                      Status: item.status,
                      Notes: item.notes
                    }).map(([label, value]) =>
                      value !== undefined && value !== null && String(value).trim() !== '' ? (
                        <p key={label}><span className="font-semibold">{label}:</span> {value}</p>
                      ) : null
                    )
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </>
  );
}