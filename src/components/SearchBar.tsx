// src/components/SearchBar.jsx
export function SearchBar({ value, onChange }) {
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Search items..."
      className="w-full p-2 rounded bg-gray-800 text-white mb-4"
    />
  );
}
