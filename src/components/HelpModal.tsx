import React from 'react';

interface HelpModalProps {
  onClose: () => void;
  darkMode?: boolean;
}

const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform);
const modKey = isMac ? '⌘' : 'Ctrl';

export const HelpModal: React.FC<HelpModalProps> = ({ onClose, darkMode = false }) => {
  const shortcuts = [
    { key: 'j / ↓', description: 'Move selection down' },
    { key: 'k / ↑', description: 'Move selection up' },
    { key: `${modKey} + ↑`, description: 'Jump to top of list' },
    { key: `${modKey} + ↓`, description: 'Jump to bottom of list' },
    { key: 'Shift + j/k', description: 'Multi-select items while navigating' },
    { key: 'Click', description: 'Select item' },
    { key: `${modKey} + Click`, description: 'Toggle item in multi-selection' },
    { key: `${modKey} + A`, description: 'Select every item currently shown (again to clear)' },
    { key: 'Space', description: 'Expand/collapse selected item details' },
    { key: 'e', description: 'Edit selected item (or bulk edit if multiple selected)' },
    { key: 't', description: 'Add tags to selected item' },
    { key: 'd / Delete', description: 'Delete the selected item — or the whole selection, if several are selected (Enter confirms, Esc cancels)' },
    { key: 'Enter', description: 'In add/edit form: save the item. In the tags field: add the tag, then Enter again to save' },
    { key: 'a', description: 'Toggle add new item form' },
    { key: 'c', description: 'Clear add item form (with confirmation)' },
    { key: 'f', description: 'Toggle filters panel' },
    { key: `${modKey} + F`, description: 'Focus search box' },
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
      description: `Select multiple items using Shift+navigation, ${modKey}+click, or ${modKey}+A to take everything currently shown. Press "e" to open the bulk edit modal (set, add, remove, or clear values across all of them), or "d" / Delete Selected to bin the lot in one go.`
    },
    {
      title: 'Undo and the recycle bin',
      description: 'Deleting an item moves it to a per-inventory recycle bin rather than destroying it. An undo popup appears straight after, and the bin itself (in the ☰ menu) lists everything deleted in the last 30 days with a Restore button and a countdown. Emptying the bin is the only delete that is genuinely permanent.'
    },
    {
      title: 'Take out for use',
      description: 'The ⇆ button on an expanded item swaps its current and intended location. Use it when you take something out: the list stops claiming it is still in its cupboard, but where it belongs is still recorded so it can go back.'
    },
    {
      title: 'Sublocation',
      description: 'Items can carry an optional sublocation under their location — "top shelf" within "garage". Once a location is filled in, an "+ Add sublocation" link appears beneath it in the add and edit forms. It is searchable, exportable, and available as a column.'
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
      title: 'Photos',
      description: 'Expand an item and use "+ Photo" to attach pictures (on a phone this opens the camera). Photos are shrunk before upload. Removing a photo that several items share only removes it from that item.'
    },
    {
      title: 'Scan photo & Tools',
      description: 'Click "Scan photo", set where the holder lives, and photograph it (labels facing the camera). The app lists every bit it can see with its drive, size and length, reading the holder\'s labels where there are some. Untick anything wrong; anything already recorded at that same spot starts unticked. Save them all at once, sharing the photo; they land in the Bits grid. The Model menu picks which AI reads the photo (it remembers your choice), and the review screen says which one did. "Tools" shows everything tagged "tool" as photo cards, filterable by type and drive; search also matches drive and size, so "T20" or "PZ2" finds a bit.'
    },
    {
      title: 'Bits grid',
      description: 'At the top of Tools, "Bits" shows a column per drive (Phillips, Pozidriv, Flathead, Torx, Hex, Square) and a cell per size; owned sizes are highlighted with a count. Tap a cell to see every spot that bit lives, add another spot, change counts or remove one. Each spot is an ordinary item, so it also shows in the list and search. Search never hides an owned bit in the grid.'
    },
    {
      title: 'CSV Export',
      description: 'Click "Export CSV" to download the currently filtered and sorted items as a CSV file.'
    },
    {
      title: 'Backup Export/Import',
      description: 'Click "Export Backup" to download every item plus your custom field definitions (labels and types) as a JSON file - unlike CSV, nothing is filtered and no data is lost in the round trip. Use "Import Backup" to add the contents of a backup file back in (e.g. when moving to a new server); existing items are left untouched.'
    },
    {
      title: 'Command-line client',
      description: 'There is a standalone CLI for the same inventory - a single Ruby script with no dependencies, so it just needs downloading and marking executable. Useful for scripting, bulk edits, and piping items into other tools.',
      link: {
        href: 'https://github.com/pjfitzgerald/inventory-api#the-inventory-cli',
        label: 'Setup and usage guide'
      }
    },
  ];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className={`rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto ${darkMode ? 'bg-sepia-900' : 'bg-white'}`}>
        <div className={`p-4 border-b flex justify-between items-center sticky top-0 ${darkMode ? 'bg-sepia-900 border-sepia-700' : 'bg-white'}`}>
          <h2 className={`text-lg font-semibold ${darkMode ? 'text-sepia-100' : ''}`}>
            <span className="hidden sm:inline">Keyboard Shortcuts & Features</span>
            <span className="sm:hidden">Features</span>
          </h2>
          <button onClick={onClose} className={`text-xl ${darkMode ? 'text-sepia-400 hover:text-sepia-200' : 'text-gray-500 hover:text-gray-700'}`}>
            &times;
          </button>
        </div>

        <div className="p-4 space-y-6">
          {/* Keyboard Shortcuts - hidden on mobile */}
          <div className="hidden sm:block">
            <h3 className={`font-semibold mb-3 ${darkMode ? 'text-sepia-200' : 'text-gray-700'}`}>Keyboard Shortcuts</h3>
            <div className="grid gap-2">
              {shortcuts.map(({ key, description }) => (
                <div key={key} className="flex items-center gap-4">
                  <kbd className={`px-2 py-1 border rounded text-sm font-mono min-w-[100px] text-center ${darkMode ? 'bg-sepia-800 border-sepia-600 text-sepia-200' : 'bg-gray-100'}`}>
                    {key}
                  </kbd>
                  <span className={darkMode ? 'text-sepia-300' : 'text-gray-600'}>{description}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Features */}
          <div>
            <h3 className={`font-semibold mb-3 ${darkMode ? 'text-sepia-200' : 'text-gray-700'}`}>Features</h3>
            <div className="space-y-4">
              {features.map(({ title, description, link }) => (
                <div key={title}>
                  <h4 className={`font-medium ${darkMode ? 'text-sepia-100' : 'text-gray-800'}`}>{title}</h4>
                  <p className={`text-sm ${darkMode ? 'text-sepia-400' : 'text-gray-600'}`}>{description}</p>
                  {link && (
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noreferrer"
                      className={`text-sm underline text-accent hover:text-accent-hover`}
                    >
                      {link.label} &rarr;
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className={`p-4 border-t ${darkMode ? 'bg-sepia-800 border-sepia-700' : 'bg-gray-50'}`}>
          <button
            onClick={onClose}
            className={`w-full p-2 rounded text-white bg-accent hover:bg-accent-hover`}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
