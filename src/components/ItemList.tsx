import React, { useState } from 'react';
import { ItemDetailsModal } from './ItemDetailsModal';

export function ItemList({ items, onDelete, onUpdate }) {
  const [selectedItem, setSelectedItem] = useState(null);

  return (
    <div className="divide-y divide-gray-200">
      {items.map((item) => (
        <div 
          key={item.id}
          className="p-4 bg-white hover:bg-gray-50 flex justify-between items-center cursor-pointer shadow-sm"
          onClick={() => setSelectedItem(item)}
        >
          <div className="flex items-center gap-4">
            <span className="font-medium">{item.name}</span>
            <span className="text-gray-500 text-sm">
              {item.current_location}
              {item.category && ` • ${item.category}`}
            </span>
          </div>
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
      ))}

      {selectedItem && (
        <ItemDetailsModal 
          item={selectedItem} 
          onClose={() => setSelectedItem(null)} 
          onUpdate={onUpdate}
        />
      )}
    </div>
  );
}