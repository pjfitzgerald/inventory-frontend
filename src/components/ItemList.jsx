import React, { useState } from 'react';
import { ItemDetailsModal } from './ItemDetailsModal';

export function ItemList({ items, onDelete, onUpdate }) {
  const [selectedItem, setSelectedItem] = useState(null);

  return (
    <div className="space-y-0">
      {items.map((item) => (
        <div 
          key={item.id}
          className="p-2 bg-gray-800 hover:bg-gray-700 flex justify-between items-center border-b border-gray-700 cursor-pointer"
          onClick={() => setSelectedItem(item)}
        >
          <div className="flex items-center gap-4">
            <span className="font-bold text-sm">{item.name}</span>
            <span className="text-gray-400 text-xs">
              {item.current_location}
              {item.category && ` • ${item.category}`}
            </span>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(item.id);
            }}
            className="px-2 py-1 bg-red-600 hover:bg-red-700 rounded text-xs"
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