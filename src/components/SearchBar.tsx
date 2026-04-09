import { forwardRef } from 'react';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onEnter?: () => void;
  darkMode?: boolean;
}

export const SearchBar = forwardRef<HTMLInputElement, SearchBarProps>(
  ({ value, onChange, placeholder = "Search items...", onEnter, darkMode }, ref) => {
    return (
      <input
        ref={ref}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onEnter) {
            e.preventDefault();
            onEnter();
          }
        }}
        placeholder={placeholder}
        className={`w-full p-3 border rounded shadow-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none ${
          darkMode
            ? 'bg-sepia-900 border-sepia-700 text-sepia-100 placeholder-sepia-500'
            : 'bg-white'
        }`}
      />
    );
  }
);