import React, { useState, useRef, useEffect } from 'react';

interface TypeaheadInputProps {
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  placeholder?: string;
  darkMode?: boolean;
  name?: string;
  className?: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onSubmit?: () => void; // Called when Enter is pressed (after selecting suggestion or if no suggestions)
}

export const TypeaheadInput: React.FC<TypeaheadInputProps> = ({
  value,
  onChange,
  suggestions,
  placeholder,
  darkMode = false,
  name,
  className,
  inputRef,
  onSubmit
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const internalInputRef = useRef<HTMLInputElement>(null);
  const actualInputRef = inputRef || internalInputRef;

  // Filter suggestions based on current input
  const filteredSuggestions = value.trim()
    ? suggestions.filter(s =>
        s.toLowerCase().includes(value.toLowerCase()) &&
        s.toLowerCase() !== value.toLowerCase()
      )
    : [];

  // Reset highlighted index when suggestions change
  useEffect(() => {
    setHighlightedIndex(0);
  }, [filteredSuggestions.length]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Handle Enter key specially - for tag inputs or form submission
    if (e.key === 'Enter') {
      e.preventDefault();
      if (isOpen && filteredSuggestions.length > 0 && filteredSuggestions[highlightedIndex]) {
        // Select the highlighted suggestion
        onChange(filteredSuggestions[highlightedIndex]);
        setIsOpen(false);
        onSubmit?.();
      } else if (value.trim()) {
        // No suggestions open, call onSubmit with current value (for tag adding)
        onSubmit?.();
      }
      return;
    }

    if (e.key === 'Escape') {
      if (isOpen) {
        setIsOpen(false);
      } else {
        // Let the event bubble up for blur handling
        return;
      }
      e.preventDefault();
      return;
    }

    if (!isOpen || filteredSuggestions.length === 0) {
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex(prev =>
          prev < filteredSuggestions.length - 1 ? prev + 1 : prev
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex(prev => prev > 0 ? prev - 1 : 0);
        break;
      case 'Tab':
        // Select on tab if there's a highlighted suggestion
        if (filteredSuggestions[highlightedIndex]) {
          onChange(filteredSuggestions[highlightedIndex]);
        }
        setIsOpen(false);
        break;
    }
  };

  const handleSelect = (suggestion: string) => {
    onChange(suggestion);
    setIsOpen(false);
    actualInputRef.current?.focus();
  };

  const baseInputClass = `w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500 ${
    darkMode ? 'bg-sepia-900 border-sepia-600 text-sepia-100 placeholder-sepia-500' : ''
  }`;

  return (
    <div ref={containerRef} className="relative">
      <input
        ref={actualInputRef}
        type="text"
        name={name}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={className || baseInputClass}
        autoComplete="off"
      />
      {isOpen && filteredSuggestions.length > 0 && (
        <ul className={`absolute z-50 w-full mt-1 max-h-48 overflow-y-auto border rounded shadow-lg ${
          darkMode
            ? 'bg-sepia-800 border-sepia-600'
            : 'bg-white border-gray-200'
        }`}>
          {filteredSuggestions.slice(0, 10).map((suggestion, index) => (
            <li
              key={suggestion}
              onClick={() => handleSelect(suggestion)}
              className={`px-3 py-2 cursor-pointer ${
                index === highlightedIndex
                  ? darkMode
                    ? 'bg-sepia-700 text-sepia-100'
                    : 'bg-orange-50 text-orange-800'
                  : darkMode
                    ? 'text-sepia-200 hover:bg-sepia-700'
                    : 'text-gray-700 hover:bg-gray-50'
              }`}
            >
              {suggestion}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
