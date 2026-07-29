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
  onSubmit?: () => void; // Enter with text in the field (commit this value)
  onEmptyEnter?: () => void; // Enter with the field empty — used for the tags
                             // field's "double Enter saves the item"
  // Whether adopting a highlighted suggestion with Enter should also commit.
  // True for the tag inputs (pick a tag, it's added). False for plain fields,
  // where Enter means "save the item" and shouldn't fire on suggestion pick.
  submitOnSuggestionSelect?: boolean;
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
  onSubmit,
  onEmptyEnter,
  submitOnSuggestionSelect = true
}) => {
  const [isOpen, setIsOpen] = useState(false);
  // -1 means "nothing highlighted": Enter commits exactly what was typed
  // rather than silently swapping in the first suggestion. Arrow keys (or
  // Tab) opt into a suggestion explicitly.
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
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
    setHighlightedIndex(-1);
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
      const highlighted = isOpen && highlightedIndex >= 0
        ? filteredSuggestions[highlightedIndex]
        : undefined;

      if (highlighted) {
        // User explicitly arrowed onto a suggestion — adopt it
        onChange(highlighted);
        setIsOpen(false);
        if (submitOnSuggestionSelect) onSubmit?.();
      } else if (value.trim()) {
        // Commit the value exactly as typed
        setIsOpen(false);
        onSubmit?.();
      } else {
        onEmptyEnter?.();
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
        // Arrowing back past the first suggestion releases the highlight and
        // returns to whatever the user typed
        setHighlightedIndex(prev => prev > -1 ? prev - 1 : -1);
        break;
      case 'Tab':
        // Tab is the "accept the suggestion" key — with nothing explicitly
        // highlighted it completes to the first (best) match
        {
          const suggestion = filteredSuggestions[highlightedIndex >= 0 ? highlightedIndex : 0];
          if (suggestion) onChange(suggestion);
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
