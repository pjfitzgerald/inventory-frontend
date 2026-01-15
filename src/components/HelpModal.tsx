import React from 'react';

interface HelpModalProps {
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ onClose }) => {
  const shortcuts = [
    { key: 'j / ↓', description: 'Move selection down' },
    { key: 'k / ↑', description: 'Move selection up' },
    { key: 'Ctrl/Cmd + ↑', description: 'Jump to top of list' },
    { key: 'Ctrl/Cmd + ↓', description: 'Jump to bottom of list' },
    { key: 'Shift + j/k', description: 'Multi-select items while navigating' },
    { key: 'Click', description: 'Select item' },
    { key: 'Ctrl/Cmd + Click', description: 'Toggle item in multi-selection' },
    { key: 'Space', description: 'Expand/collapse selected item details' },
    { key: 'e', description: 'Edit selected item (or bulk edit if multiple selected)' },
    { key: 't', description: 'Add tags to selected item' },
    { key: 'd / Delete', description: 'Delete selected item' },
    { key: 'a', description: 'Toggle add new item form' },
    { key: 'c', description: 'Clear add item form (with confirmation)' },
    { key: 'f', description: 'Toggle filters panel' },
    { key: 'Ctrl/Cmd + F', description: 'Focus search box' },
    { key: '/', description: 'Focus search box (vim-style)' },
    { key: '?', description: 'Show this help' },
    { key: 'Esc', description: 'Close modal / Clear selection / Exit input / Clear search' },
  ];

  const features = [
    {
      title: 'Search',
      description: 'Search across name, location, tags, and notes. Use field-specific search with "field:value" syntax (e.g., "name:pouch", "tag:electronics", "location:kitchen").'
    },
    {
      title: 'Bulk Editing',
      description: 'Select multiple items using Shift+navigation or Ctrl/Cmd+click, then press "e" to open the bulk edit modal. You can set, add, remove, or clear values for multiple items at once.'
    },
    {
      title: 'Column Customization',
      description: 'Click "Columns" in the header to add, remove, or reorder columns. Drag column headers or chips to reorder. Your column preferences are saved automatically.'
    },
    {
      title: 'Sorting',
      description: 'Click any column header to sort by that field. Click again to reverse the sort order. The sort indicator (▲/▼) shows the current sort.'
    },
    {
      title: 'Filtering',
      description: 'Click "Filters" to filter items by category, location, or status. Active filters are shown with a count badge.'
    },
    {
      title: 'Tags',
      description: 'Press "t" to quickly add tags to an item. Tags are saved immediately when added. In bulk edit, you can add, remove, or replace tags across multiple items.'
    },
    {
      title: 'CSV Export',
      description: 'Click "Export CSV" to download the currently filtered and sorted items as a CSV file.'
    },
  ];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="p-4 border-b flex justify-between items-center sticky top-0 bg-white">
          <h2 className="text-lg font-semibold">
            <span className="hidden sm:inline">Keyboard Shortcuts & Features</span>
            <span className="sm:hidden">Features</span>
          </h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-xl">
            &times;
          </button>
        </div>

        <div className="p-4 space-y-6">
          {/* Keyboard Shortcuts - hidden on mobile */}
          <div className="hidden sm:block">
            <h3 className="font-semibold text-gray-700 mb-3">Keyboard Shortcuts</h3>
            <div className="grid gap-2">
              {shortcuts.map(({ key, description }) => (
                <div key={key} className="flex items-center gap-4">
                  <kbd className="px-2 py-1 bg-gray-100 border rounded text-sm font-mono min-w-[100px] text-center">
                    {key}
                  </kbd>
                  <span className="text-gray-600">{description}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Features */}
          <div>
            <h3 className="font-semibold text-gray-700 mb-3">Features</h3>
            <div className="space-y-4">
              {features.map(({ title, description }) => (
                <div key={title}>
                  <h4 className="font-medium text-gray-800">{title}</h4>
                  <p className="text-gray-600 text-sm">{description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 border-t bg-gray-50">
          <button
            onClick={onClose}
            className="w-full p-2 bg-blue-500 hover:bg-blue-600 text-white rounded"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
