import React, { useEffect } from 'react';

export function ItemDetailsModal({ item, onClose }) {
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  if (!item) return null;

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4" onClick={handleBackdropClick}>
      <div className="bg-[#994105] rounded-lg p-6 max-w-2xl w-full">
        <div className="flex justify-between items-start mb-4">
          <h2 className="text-xl font-bold">{item.name}</h2>
          <button onClick={onClose} className="text-gray-200 hover:text-white">×</button>
        </div>
        <div className="space-y-2 text-sm">
          <p><span className="font-semibold">Location:</span> {item.current_location}</p>
          <p><span className="font-semibold">Category:</span> {item.category || 'N/A'}</p>
          <p><span className="font-semibold">Owner:</span> {item.owner || 'N/A'}</p>
          <p><span className="font-semibold">Intended Location:</span> {item.intended_location || 'N/A'}</p>
          <p><span className="font-semibold">Status:</span> {item.status || 'N/A'}</p>
          <p><span className="font-semibold">Tags:</span> {item.tags?.join(', ') || 'N/A'}</p>
          <p><span className="font-semibold">Notes:</span> {item.notes || 'N/A'}</p>
        </div>
      </div>
    </div>
  );
}