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
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-[#D35400] rounded-lg p-6 max-w-2xl w-full">
        <div className="flex justify-between items-start mb-4">
          <h2 className="text-xl font-bold">{item.name}</h2>
          <div className="flex gap-2">
            <button onClick={() => setIsEditing(!isEditing)} className="text-gray-200 hover:text-white">
              {isEditing ? 'Cancel' : 'Edit'}
            </button>
            <button onClick={onClose} className="text-gray-200 hover:text-white">×</button>
          </div>
        </div>

        {isEditing ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
                <label className="block text-sm mb-1">Name</label>
                <input
                name="name"
                value={editedItem.name}
                onChange={handleChange}
                className="w-full p-2 rounded bg-gray-800 text-white"
                />
            </div>
            <div>
                <label className="block text-sm mb-1">Category</label>
                <input
                name="category"
                value={editedItem.category || ''}
                onChange={handleChange}
                className="w-full p-2 rounded bg-gray-800 text-white"
                />
            </div>
            <div>
                <label className="block text-sm mb-1">Current Location</label>
                <input
                name="current_location"
                value={editedItem.current_location || ''}
                onChange={handleChange}
                className="w-full p-2 rounded bg-gray-800 text-white"
                />
            </div>
            <div>
                <label className="block text-sm mb-1">Intended Location</label>
                <input
                name="intended_location"
                value={editedItem.intended_location || ''}
                onChange={handleChange}
                className="w-full p-2 rounded bg-gray-800 text-white"
                />
            </div>
            <div>
                <label className="block text-sm mb-1">Owner</label>
                <input
                name="owner"
                value={editedItem.owner || ''}
                onChange={handleChange}
                className="w-full p-2 rounded bg-gray-800 text-white"
                />
            </div>
            <div>
                <label className="block text-sm mb-1">Status</label>
                <select
                name="status"
                value={editedItem.status || ''}
                onChange={handleChange}
                className="w-full p-2 rounded bg-gray-800 text-white"
                >
                <option value="Keep">Keep</option>
                <option value="Sell">Sell</option>
                <option value="Discard">Discard</option>
                </select>
            </div>
            <div>
                <label className="block text-sm mb-1">Notes</label>
                <input
                name="notes"
                value={editedItem.notes || ''}
                onChange={handleChange}
                className="w-full p-2 rounded bg-gray-800 text-white"
                />
            </div>
            <button type="submit" className="w-full p-2 bg-gray-800 hover:bg-gray-700 rounded text-white">
                Save Changes
            </button>
            </form>
        ) : (
          <div className="space-y-2 text-sm">
            <p><span className="font-semibold">Location:</span> {item.current_location}</p>
            <p><span className="font-semibold">Category:</span> {item.category || 'N/A'}</p>
            <p><span className="font-semibold">Owner:</span> {item.owner || 'N/A'}</p>
            <p><span className="font-semibold">Intended Location:</span> {item.intended_location || 'N/A'}</p>
            <p><span className="font-semibold">Status:</span> {item.status || 'N/A'}</p>
            <p><span className="font-semibold">Notes:</span> {item.notes || 'N/A'}</p>
          </div>
        )}
      </div>
    </div>
  );
}