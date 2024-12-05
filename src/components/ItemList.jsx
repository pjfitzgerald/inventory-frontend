import React, { useState } from 'react';
import { ItemDetailsModal } from './ItemDetailsModal';

export function ItemList({ items, onDelete }) {
  const [selectedItem, setSelectedItem] = useState(null);

  return (
    <div className="space-y-0">
      {items.map((item) => (
        <div 
          key={item.id}
          className="pl-2 pt-1 pb-1 pr-2 bg-gray-800 hover:bg-gray-700 flex justify-between items-center border-b border-gray-700"
        >
          <div className="flex items-center gap-4">
            <span className="font-bold text-sm">{item.name}</span>
            <span className="text-gray-400 text-xs">
              {item.current_location}
              {item.category && ` • ${item.category}`}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setSelectedItem(item)}
              className="px-2 py-1 bg-blue-600 hover:bg-blue-700 rounded text-xs"
            >
              Details
            </button>
            <button
              onClick={() => onDelete(item.id)}
              className="px-2 py-1 bg-red-600 hover:bg-red-700 rounded text-xs"
            >
              Delete
            </button>
          </div>
        </div>
      ))}

      {selectedItem && (
        <ItemDetailsModal 
          item={selectedItem} 
          onClose={() => setSelectedItem(null)} 
        />
      )}
    </div>
  );
}