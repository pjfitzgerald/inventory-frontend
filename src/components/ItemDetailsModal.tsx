import React, { useEffect, useState } from 'react';

interface Item {
  name: string;
  category?: string;
  current_location?: string;
  intended_location?: string;
  owner?: string;
  status?: string;
  notes?: string;
}

interface ItemDetailsModalProps {
  item: Item;
  onClose: () => void;
  onUpdate: (item: Item) => void;
}

export function ItemDetailsModal({ item, onClose, onUpdate }: ItemDetailsModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedItem, setEditedItem] = useState(item);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdate(editedItem);
    setIsEditing(false);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setEditedItem({ ...editedItem, [e.target.name]: e.target.value });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-25 flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-lg shadow-lg p-6 max-w-2xl w-full">
        <div className="flex justify-between items-start mb-4">
          <h2 className="text-xl font-bold text-gray-800">{item.name}</h2>
          <div className="flex gap-2">
            <button onClick={() => setIsEditing(!isEditing)} className="text-orange-500 hover:text-orange-600">
              {isEditing ? 'Cancel' : 'Edit'}
            </button>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">×</button>
          </div>
        </div>

        {isEditing ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              name="name"
              value={editedItem.name}
              onChange={handleChange}
              className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            />
            <input
              name="category"
              value={editedItem.category || ''}
              onChange={handleChange}
              className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            />
            <input
              name="current_location"
              value={editedItem.current_location || ''}
              onChange={handleChange}
              className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            />
            <input
              name="intended_location"
              value={editedItem.intended_location || ''}
              onChange={handleChange}
              className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            />
            <input
              name="owner"
              value={editedItem.owner || ''}
              onChange={handleChange}
              className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            />
            <select
              name="status"
              value={editedItem.status || ''}
              onChange={handleChange}
              className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            >
              <option value="Keep">Keep</option>
              <option value="Sell">Sell</option>
              <option value="Discard">Discard</option>
            </select>
            <input
              name="notes"
              value={editedItem.notes || ''}
              onChange={handleChange}
              className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            />
            <button type="submit" className="w-full p-2 bg-orange-500 hover:bg-orange-600 text-white rounded">
              Save Changes
            </button>
          </form>
        ) : (
          <div className="space-y-2 text-gray-600">
            {Object.entries({
              Location: item.current_location,
              Category: item.category,
              Owner: item.owner,
              "Intended Location": item.intended_location,
              Status: item.status,
              Notes: item.notes
            }).filter(([_, value]) => value && value.trim() !== '').length === 0 ? (
              <p className="text-gray-500 italic">No additional details available for this item.</p>
            ) : (
              Object.entries({
                Location: item.current_location,
                Category: item.category,
                Owner: item.owner,
                "Intended Location": item.intended_location,
                Status: item.status,
                Notes: item.notes
              }).map(([label, value]) => 
                value && value.trim() !== '' ? (
                  <p key={label}><span className="font-semibold">{label}:</span> {value}</p>
                ) : null
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}