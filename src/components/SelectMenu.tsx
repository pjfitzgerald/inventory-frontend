import { useEffect, useMemo, useRef, useState } from 'react';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectMenuProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  // Shown when nothing is chosen; also the label of the "clear" option, which
  // is always first in the list.
  placeholder: string;
  darkMode?: boolean;
  // Above this many options the menu grows a filter box. Long location lists
  // are the reason this component exists, so the threshold is low.
  filterThreshold?: number;
  id?: string;
}

// A themed replacement for a native <select>. Native option lists are drawn by
// the OS, so they ignore the app's palette entirely — in dark mode the filter
// dropdowns opened as white system menus. This also gets keyboard selection
// and, on long lists, a filter box, neither of which a native select offers.
export function SelectMenu({
  value,
  options,
  onChange,
  placeholder,
  darkMode = false,
  filterThreshold = 8,
  id
}: SelectMenuProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlighted, setHighlighted] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const filterRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // The clear option is part of the list rather than a separate control, so
  // "All Locations" behaves like any other choice for keyboard and mouse.
  const allOptions = useMemo<SelectOption[]>(
    () => [{ value: '', label: placeholder }, ...options],
    [options, placeholder]
  );

  const showFilter = options.length > filterThreshold;

  const visible = useMemo(() => {
    if (!query.trim()) return allOptions;
    const q = query.toLowerCase();
    // The clear option stays reachable no matter what is typed.
    return allOptions.filter(o => o.value === '' || o.label.toLowerCase().includes(q));
  }, [allOptions, query]);

  const selectedLabel = options.find(o => o.value === value)?.label ?? placeholder;

  // Open with the current selection highlighted, so arrowing starts from
  // where the user already is.
  const openMenu = () => {
    const index = Math.max(0, allOptions.findIndex(o => o.value === value));
    setQuery('');
    setHighlighted(index);
    setOpen(true);
    if (showFilter) setTimeout(() => filterRef.current?.focus(), 0);
  };

  const close = (refocus = true) => {
    setOpen(false);
    setQuery('');
    if (refocus) buttonRef.current?.focus();
  };

  const commit = (option: SelectOption) => {
    onChange(option.value);
    close();
  };

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        close(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [open]);

  // Keep the highlighted row in view when arrowing past the visible window.
  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>('[data-highlighted="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [highlighted, open]);

  // Filtering can leave the highlight past the end of the list.
  useEffect(() => {
    setHighlighted(h => Math.min(h, Math.max(0, visible.length - 1)));
  }, [visible.length]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // The app binds single letters ('f', 'd', '/') as global shortcuts, so
    // anything typed in here has to stay in here.
    e.stopPropagation();

    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        close();
        break;
      case 'ArrowDown':
        e.preventDefault();
        setHighlighted(h => Math.min(h + 1, visible.length - 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlighted(h => Math.max(h - 1, 0));
        break;
      case 'Home':
        e.preventDefault();
        setHighlighted(0);
        break;
      case 'End':
        e.preventDefault();
        setHighlighted(visible.length - 1);
        break;
      case 'Enter':
        e.preventDefault();
        if (visible[highlighted]) commit(visible[highlighted]);
        break;
      case 'Tab':
        close(false);
        break;
    }
  };

  const surface = darkMode
    ? 'bg-sepia-800 border-sepia-600 text-sepia-100'
    : 'bg-white border-gray-300 text-gray-800';

  return (
    <div ref={containerRef} className="relative" onKeyDown={handleKeyDown}>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => (open ? close() : openMenu())}
        className={`w-full flex items-center justify-between gap-2 p-2 border rounded text-left outline-none focus:ring-2 focus:ring-accent focus:border-accent ${surface}`}
      >
        <span className={`truncate ${value ? '' : darkMode ? 'text-sepia-400' : 'text-gray-500'}`}>
          {selectedLabel}
        </span>
        <span
          aria-hidden="true"
          className={`shrink-0 text-accent transition-transform ${open ? 'rotate-180' : ''}`}
        >
          &#9662;
        </span>
      </button>

      {open && (
        <div
          className={`absolute z-50 w-full mt-1 border rounded shadow-lg overflow-hidden ${
            darkMode ? 'bg-sepia-800 border-sepia-600' : 'bg-white border-gray-200'
          }`}
        >
          {showFilter && (
            <div className={`p-2 border-b ${darkMode ? 'border-sepia-700' : 'border-gray-200'}`}>
              <input
                ref={filterRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlighted(0);
                }}
                placeholder="Type to filter…"
                autoComplete="off"
                className={`w-full px-2 py-1 text-sm border rounded outline-none focus:ring-2 focus:ring-accent ${surface}`}
              />
            </div>
          )}
          <ul ref={listRef} role="listbox" className="max-h-60 overflow-y-auto py-1">
            {visible.length === 0 && (
              <li className={`px-3 py-2 text-sm ${darkMode ? 'text-sepia-500' : 'text-gray-400'}`}>
                No matches
              </li>
            )}
            {visible.map((option, index) => {
              const isSelected = option.value === value;
              const isHighlighted = index === highlighted;
              return (
                <li
                  key={option.value || '__all__'}
                  role="option"
                  aria-selected={isSelected}
                  data-highlighted={isHighlighted}
                  onMouseEnter={() => setHighlighted(index)}
                  onClick={() => commit(option)}
                  className={`px-3 py-2 text-sm cursor-pointer flex items-center justify-between gap-2 ${
                    isHighlighted
                      ? 'bg-accent-bg text-accent-strong'
                      : darkMode
                        ? 'text-sepia-200'
                        : 'text-gray-700'
                  } ${option.value === '' ? (darkMode ? 'text-sepia-400' : 'text-gray-500') : ''}`}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected && <span className="text-accent shrink-0">&#10003;</span>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
