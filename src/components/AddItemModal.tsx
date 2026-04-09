import React, { useState, useEffect } from 'react';

interface AddItemModalProps {
  onClose: () => void;
  onAdd: (item: any) => void;
  categories: string[];
  locations: string[];
  owners: string[];
}

export function AddItemModal({ onClose, onAdd, categories, locations, owners }: AddItemModalProps) {
  
  const [formData, setFormData] = useState({
    name: '',
    category: '',
    current_location: '',
    intended_location: '',
    owner: '',
    status: 'Keep',
    description: '',
    tags: '',
    notes: ''
  });

  useEffect(() => {
    const handleEscKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleEscKey);

    return () => {
      document.removeEventListener('keydown', handleEscKey);
    };
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAdd({
      ...formData,
      tags: formData.tags.split(',').map(tag => tag.trim()).filter(Boolean)
    });
    onClose();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-25 flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-lg shadow-lg p-6 max-w-2xl w-full">
        <div className="flex justify-between items-start mb-4">
          <h2 className="text-xl font-bold text-gray-800">Add New Item</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">×</button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            name="name"
            value={formData.name}
            onChange={handleChange}
            placeholder="Item Name"
            className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            required
          />
          <select
            name="category"
            value={formData.category}
            onChange={handleChange}
            className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
          >
            <option value="">Select Category</option>
            {categories.map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
          <select
            name="current_location"
            value={formData.current_location}
            onChange={handleChange}
            className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
          >
            <option value="">Select Location</option>
            {locations.map(loc => (
              <option key={loc} value={loc}>{loc}</option>
            ))}
          </select>
          <input
            name="intended_location"
            value={formData.intended_location}
            onChange={handleChange}
            placeholder="Intended Location"
            className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
          />
          <select
            name="owner"
            value={formData.owner}
            onChange={handleChange}
            className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
          >
            <option value="">Select Owner</option>
            {owners.map(owner => (
              <option key={owner} value={owner}>{owner}</option>
            ))}
          </select>
          <select
            name="status"
            value={formData.status}
            onChange={handleChange}
            className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
          >
            <option value="Keep">Keep</option>
            <option value="Sell">Sell</option>
            <option value="Discard">Discard</option>
          </select>
          <input
            name="tags"
            value={formData.tags}
            onChange={handleChange}
            placeholder="Tags (comma-separated)"
            className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
          />
          <textarea
            name="notes"
            value={formData.notes}
            onChange={handleChange}
            placeholder="notes"
            className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500 h-24"
          />
          <button type="submit" className="w-full p-2 bg-orange-500 hover:bg-orange-600 text-white rounded">
            Add Item
          </button>
        </form>
      </div>
    </div>
  );
}