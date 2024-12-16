// src/components/SearchBar.tsx
export function SearchBar({ value, onChange }) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      onChange(''); // Clear the input by passing empty string
    }
  };

  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={handleKeyDown}
      placeholder="Search items..."
      className="w-full p-2 rounded bg-gray-800 text-white mb-4"
    />
  );
}