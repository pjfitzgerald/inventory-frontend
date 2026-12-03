import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { SearchBar } from './components/SearchBar';
import { ItemList, ItemListHandle, ROW_ACTIONS_WIDTH } from './components/ItemList';
import { BulkEditModal } from './components/BulkEditModal';
import { HelpModal } from './components/HelpModal';
import { ConfirmModal } from './components/ConfirmModal';
import { CustomFieldsModal } from './components/CustomFieldsModal';
import { TypeaheadInput } from './components/TypeaheadInput';
import { InventorySwitcher } from './components/InventorySwitcher';
import { ShareInventoryModal } from './components/ShareInventoryModal';
import { Toast, ToastState } from './components/Toast';
import { RecycleBinModal } from './components/RecycleBinModal';
import { SelectMenu } from './components/SelectMenu';
import { ScanPhotoModal } from './components/ScanPhotoModal';
import { ToolsView } from './components/ToolsView';
import { api, Item, NewItem, CustomFieldDefinition, setActiveInventoryId as setApiInventoryId } from './services/api';
import { missingToolFields } from './lib/toolFields';
import { Inventory, inventories as inventoriesApi } from './services/inventories';
import { User } from './services/auth';

// The inventory the user was last looking at, so a reload doesn't dump them
// back in their personal one mid-task.
const ACTIVE_INVENTORY_KEY = 'inventory-active-id';

interface AppProps {
  user: User;
  onLogout: () => void;
}

export default function App({ user, onLogout }: AppProps) {
  const [items, setItems] = useState<Item[]>([]);
  // Inventories the account can reach, and which one is on screen. Null means
  // the personal inventory — the API's default when no inventory is named.
  const [inventoryList, setInventoryList] = useState<Inventory[]>([]);
  const [activeInventoryId, setActiveInventoryId] = useState<number | null>(() => {
    const saved = localStorage.getItem(ACTIVE_INVENTORY_KEY);
    return saved ? Number(saved) : null;
  });
  const [shareModalMode, setShareModalMode] = useState<'manage' | 'create' | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [selectedOwner, setSelectedOwner] = useState('');
  const [selectedIntendedLocation, setSelectedIntendedLocation] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [filteredItems, setFilteredItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [newItem, setNewItem] = useState({
    name: '',
    quantity: '',
    weight: '',
    current_location: '',
    sublocation: '',
    intended_location: '',
    owner: '',
    status: 'Keep',
    notes: '',
    location_notes: '',
    tags: [] as string[]
  });
  const [newItemTagInput, setNewItemTagInput] = useState('');
  // Sublocation is opt-in on the add form too — revealed by the
  // "+ Add sublocation" link once there's a location for it to sit under.
  const [showNewItemSublocation, setShowNewItemSublocation] = useState(false);
  const [isFiltersVisible, setIsFiltersVisible] = useState(false);
  const [isColumnsVisible, setIsColumnsVisible] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [selectionAnchor, setSelectionAnchor] = useState<number | null>(null);
  const [expandedFromSearch, setExpandedFromSearch] = useState(false);
  const [showBulkEdit, setShowBulkEdit] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showCustomFields, setShowCustomFields] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showRecycleBin, setShowRecycleBin] = useState(false);
  const [showScan, setShowScan] = useState(false);
  // 'tools' swaps the list for a photo grid of everything tagged `tool`.
  const [viewMode, setViewMode] = useState<'list' | 'tools'>(
    () => (localStorage.getItem('inventory-view-mode') === 'tools' ? 'tools' : 'list')
  );
  // The undo popup. One at a time: a second delete replaces the first toast,
  // which is the right call — its items are still in the bin either way.
  const [toast, setToast] = useState<ToastState | null>(null);
  const [showImportExportMenu, setShowImportExportMenu] = useState(false);
  const [customFields, setCustomFields] = useState<CustomFieldDefinition[]>(() => {
    const saved = localStorage.getItem('inventory-custom-fields');
    if (saved) {
      try {
        return JSON.parse(saved) as CustomFieldDefinition[];
      } catch {
        return [];
      }
    }
    return [];
  });
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('inventory-dark-mode');
    return saved === 'true';
  });
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    message: string;
    confirmText: string;
    confirmStyle: 'danger' | 'primary';
    onConfirm: () => void;
  } | null>(null);
  const [pendingImportFile, setPendingImportFile] = useState<File | null>(null);
  const [importAddModeInfo, setImportAddModeInfo] = useState<{
    source: 'csv' | 'json';
    file?: File;
    backup?: { items?: Partial<Item>[]; customFields?: CustomFieldDefinition[] };
    totalCount: number;
    duplicateCount: number;
    duplicateNames: string[];
    newNames: string[];
  } | null>(null);
  const [showDuplicatesList, setShowDuplicatesList] = useState(false);
  const [showNewItemsList, setShowNewItemsList] = useState(false);
  const [importProgress, setImportProgress] = useState<{ label: string; total: number; completed: number } | null>(null);
  const [sortField, setSortField] = useState<keyof Item>(() => {
    const saved = localStorage.getItem('inventory-sort-field');
    return (saved as keyof Item) || 'updated_at';
  });
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(() => {
    const saved = localStorage.getItem('inventory-sort-direction');
    return (saved as 'asc' | 'desc') || 'desc';
  });

  // Column configuration (name is always shown separately, not as a column)
  // Built-in columns + dynamic custom fields
  const builtInColumns: { key: keyof Item; label: string }[] = [
    { key: 'current_location', label: 'Location' },
    { key: 'updated_at', label: 'Updated' },
    { key: 'created_at', label: 'Added' },
    { key: 'quantity', label: 'Quantity' },
    { key: 'weight', label: 'Weight' },
    { key: 'owner', label: 'Owner' },
    { key: 'sublocation', label: 'Sublocation' },
    { key: 'intended_location', label: 'Intended Location' },
    { key: 'location_notes', label: 'Location Notes' },
    { key: 'status', label: 'Status' },
    { key: 'tags', label: 'Tags' },
    { key: 'notes', label: 'Notes' },
  ];

  // Combine built-in columns with custom fields
  const allColumns = useMemo(() => {
    const customCols = customFields.map(cf => ({
      key: cf.key as keyof Item,
      label: cf.label,
      isCustom: true
    }));
    return [...builtInColumns, ...customCols];
  }, [customFields]);
  const defaultColumns: (keyof Item)[] = ['current_location', 'updated_at'];
  const [visibleColumns, setVisibleColumns] = useState<(keyof Item)[]>(() => {
    const saved = localStorage.getItem('inventory-visible-columns');
    if (saved) {
      try {
        // Filter out deprecated columns
        const parsed = JSON.parse(saved) as (keyof Item)[];
        return parsed.filter(col => col !== 'name' && col !== 'category');
      } catch {
        return defaultColumns;
      }
    }
    return defaultColumns;
  });
  const [draggedColumn, setDraggedColumn] = useState<keyof Item | null>(null);
  const [scrollbarWidth, setScrollbarWidth] = useState(0);

  // Refs for keyboard navigation and layout
  const searchInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const itemListRef = useRef<ItemListHandle>(null);
  const addItemNameRef = useRef<HTMLInputElement>(null);
  const newItemSublocationRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const jsonFileInputRef = useRef<HTMLInputElement>(null);

  // Get unique values for filter dropdowns and typeahead suggestions
  const locations = useMemo(() => [...new Set(items.map(item => item.current_location).filter(Boolean))] as string[], [items]);
  const owners = useMemo(() => [...new Set(items.map(item => item.owner).filter(Boolean))] as string[], [items]);
  const sublocations = useMemo(() => [...new Set(items.map(item => item.sublocation).filter(Boolean))] as string[], [items]);
  const intendedLocations = useMemo(() => [...new Set(items.map(item => item.intended_location).filter(Boolean))] as string[], [items]);
  const allTags = useMemo(() => [...new Set(items.flatMap(item => item.tags || []))] as string[], [items]);
  const statuses = ['Keep', 'Sell', 'Discard'];

  const activeInventory = useMemo(
    () => inventoryList.find(inventory => inventory.id === activeInventoryId) ?? null,
    [inventoryList, activeInventoryId]
  );
  // Viewers can read everything in a shared inventory but change nothing.
  // Until the inventory list has loaded, assume edit access — the personal
  // inventory is the common case and the API is the real gate anyway.
  const canEdit = activeInventory ? activeInventory.role !== 'viewer' : true;

  // Point item requests at the selected inventory before anything fetches.
  // Null means the personal one, which is also the API's default.
  useEffect(() => {
    setApiInventoryId(activeInventoryId);
  }, [activeInventoryId]);

  // Load the inventory list once, and settle on which one is active: the one
  // remembered from last time if it is still reachable, otherwise personal.
  const loadInventories = useCallback(async (select?: Inventory | null) => {
    try {
      const list = await inventoriesApi.list();
      setInventoryList(list);

      const personalId = list.find(inventory => inventory.personal)?.id ?? null;

      setActiveInventoryId(current => {
        // An explicit choice wins; `null` means "back to personal", which is
        // where deleting or leaving an inventory lands you.
        if (select !== undefined) return select ? select.id : personalId;
        if (current !== null && list.some(inventory => inventory.id === current)) return current;
        // Either nothing chosen yet, or the remembered inventory is gone
        // (deleted, or access removed) — fall back to personal.
        return personalId;
      });
    } catch (error) {
      // Sharing is additive: if the list can't be fetched the app still works
      // against the personal inventory, which is what a null id means.
      console.error('Error fetching inventories:', error);
    }
  }, []);

  useEffect(() => {
    loadInventories();
  }, [loadInventories]);

  // Persist the selection, and refetch whenever it changes.
  useEffect(() => {
    if (activeInventoryId === null) {
      localStorage.removeItem(ACTIVE_INVENTORY_KEY);
    } else {
      localStorage.setItem(ACTIVE_INVENTORY_KEY, String(activeInventoryId));
    }
    fetchItems();
  }, [activeInventoryId]);
  
  useEffect(() => {
    let filtered = items;

    if (selectedTag) filtered = filtered.filter(item => item.tags?.includes(selectedTag));
    if (selectedLocation) filtered = filtered.filter(item => item.current_location === selectedLocation);
    if (selectedOwner) filtered = filtered.filter(item => item.owner === selectedOwner);
    if (selectedIntendedLocation) filtered = filtered.filter(item => item.intended_location === selectedIntendedLocation);
    if (selectedStatus) filtered = filtered.filter(item => item.status === selectedStatus);

    if (searchQuery) {
      // Check for field-specific search (e.g., "name:pouch" or "location:kitchen")
      const fieldSearchMatch = searchQuery.match(/^(\w+):(.+)$/);

      if (fieldSearchMatch) {
        const [, fieldName, searchValue] = fieldSearchMatch;
        const query = searchValue.toLowerCase().trim();
        const field = fieldName.toLowerCase();

        filtered = filtered.filter(item => {
          switch (field) {
            case 'name':
              return item.name.toLowerCase().includes(query);
            case 'location':
            case 'loc':
              return item.current_location?.toLowerCase().includes(query) ||
                item.sublocation?.toLowerCase().includes(query);
            case 'sublocation':
            case 'sub':
              return item.sublocation?.toLowerCase().includes(query);
            case 'tag':
            case 'tags':
              return item.tags?.some(t => t.toLowerCase().includes(query));
            case 'owner':
              return item.owner?.toLowerCase().includes(query);
            case 'status':
              return item.status?.toLowerCase().includes(query);
            case 'notes':
            case 'note':
              return item.notes?.toLowerCase().includes(query);
            case 'intended':
            case 'intended_location':
              return item.intended_location?.toLowerCase().includes(query);
            default:
              // If field not recognized, search all fields
              return item.name.toLowerCase().includes(query) ||
                item.current_location?.toLowerCase().includes(query) ||
                item.sublocation?.toLowerCase().includes(query) ||
                item.tags?.some(t => t.toLowerCase().includes(query)) ||
                item.notes?.toLowerCase().includes(query);
          }
        });
      } else {
        // General search across multiple fields including tags
        const query = searchQuery.toLowerCase();
        filtered = filtered.filter(item =>
          item.name.toLowerCase().includes(query) ||
          item.category?.toLowerCase().includes(query) ||
          item.current_location?.toLowerCase().includes(query) ||
          item.sublocation?.toLowerCase().includes(query) ||
          item.tags?.some(t => t.toLowerCase().includes(query)) ||
          item.notes?.toLowerCase().includes(query) ||
          // Custom fields too, so "T20" or "PZ" finds a bit by its Size / Drive.
          Object.values(item.custom_fields || {}).some(v => String(v).toLowerCase().includes(query))
        );
      }
    }

    // Sort the filtered results
    filtered = [...filtered].sort((a, b) => {
      const aRaw = a[sortField];
      const bRaw = b[sortField];

      // Handle different field types
      let aVal: string | number;
      let bVal: string | number;

      if (sortField === 'created_at' || sortField === 'updated_at') {
        aVal = aRaw ? String(aRaw) : '';
        bVal = bRaw ? String(bRaw) : '';
      } else if (sortField === 'quantity' || sortField === 'weight') {
        aVal = typeof aRaw === 'number' ? aRaw : 0;
        bVal = typeof bRaw === 'number' ? bRaw : 0;
      } else if (sortField === 'tags') {
        aVal = Array.isArray(aRaw) ? aRaw.join(', ').toLowerCase() : '';
        bVal = Array.isArray(bRaw) ? bRaw.join(', ').toLowerCase() : '';
      } else {
        aVal = (String(aRaw || '')).toLowerCase();
        bVal = (String(bRaw || '')).toLowerCase();
      }

      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    setFilteredItems(filtered);
  }, [searchQuery, items, selectedTag, selectedLocation, selectedOwner, selectedIntendedLocation, selectedStatus, sortField, sortDirection]);

  // Reset selection when filtered items change
  useEffect(() => {
    setSelectedIndex(0);
  }, [filteredItems.length]);

  // Measure scrollbar width for header alignment
  useEffect(() => {
    const measureScrollbar = () => {
      if (scrollContainerRef.current) {
        const width = scrollContainerRef.current.offsetWidth - scrollContainerRef.current.clientWidth;
        setScrollbarWidth(width);
      }
    };
    measureScrollbar();
    // Re-measure when items change (scrollbar may appear/disappear)
    window.addEventListener('resize', measureScrollbar);
    return () => window.removeEventListener('resize', measureScrollbar);
  }, [filteredItems.length]);

  // Persist column config to localStorage
  useEffect(() => {
    localStorage.setItem('inventory-visible-columns', JSON.stringify(visibleColumns));
  }, [visibleColumns]);

  useEffect(() => {
    localStorage.setItem('inventory-sort-field', sortField);
  }, [sortField]);

  useEffect(() => {
    localStorage.setItem('inventory-sort-direction', sortDirection);
  }, [sortDirection]);

  // Persist custom fields to localStorage
  useEffect(() => {
    localStorage.setItem('inventory-custom-fields', JSON.stringify(customFields));
  }, [customFields]);

  // Tool items carry Drive / Size / Length custom fields. Definitions are
  // per-browser, so add any this browser is missing once items use them.
  useEffect(() => {
    const missing = missingToolFields(items, customFields);
    if (missing.length > 0) setCustomFields(prev => [...prev, ...missing]);
  }, [items, customFields]);

  // Mirror the theme onto <html> as well as the app's root div. The root div
  // covers the viewport, but the page chrome outside it — scrollbars, the
  // overscroll area, the PWA status bar — reads from the document element, and
  // index.css hangs its palette tokens off `.dark`.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', darkMode ? '#1a1612' : '#f97316');
  }, [darkMode]);

  // Custom field handlers
  const addCustomField = (field: CustomFieldDefinition) => {
    setCustomFields(prev => [...prev, field]);
  };

  const deleteCustomField = (key: string) => {
    setCustomFields(prev => prev.filter(f => f.key !== key));
    // Also remove from visible columns if present
    setVisibleColumns(prev => prev.filter(col => col !== key));
  };

  // Submit the add-item form the same way the Add Item button does, so the
  // browser's own validation (name is required) still runs. Used by the
  // global Enter shortcut and by Enter inside the form's typeahead fields,
  // which swallow the keypress before it can reach the form.
  const submitAddItemForm = () => {
    const form = document.querySelector('form[data-add-item-form]') as HTMLFormElement | null;
    form?.requestSubmit();
  };

  // Keyboard navigation handler
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Don't handle shortcuts when typing in input fields (except for specific keys)
    const target = e.target as HTMLElement;
    const isInInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';
    const isInEditMode = itemListRef.current?.isEditing();

    // A confirm modal owns the keyboard while it's open: it handles
    // Enter/Space (confirm) and Tab (cycle buttons) itself, so nothing else
    // on the page should react. Escape still cancels from anywhere in case
    // focus somehow left the modal.
    if (confirmModal) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setConfirmModal(null);
      }
      return;
    }

    // Ctrl/Cmd + F: Focus search
    if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
      e.preventDefault();
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
      return;
    }

    // Full-screen modals own the keyboard while they're open. Without this,
    // 'd' typed over the recycle bin would delete whatever row happened to be
    // selected in the list behind it.
    if (showRecycleBin || showHelp || showCustomFields) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowRecycleBin(false);
        setShowHelp(false);
        setShowCustomFields(false);
      }
      return;
    }

    // The scan modal handles its own keys; the tools grid has no row
    // selection for the list shortcuts to act on.
    if (showScan) return;
    // Only the search box keeps its shortcuts there; the bit grid's own
    // inputs (and everything else) are left alone.
    if (viewMode === 'tools' && target !== searchInputRef.current) return;

    // Ctrl/Cmd + A: Select every item the current filters and search leave
    // on screen. Skipped while typing, where it still means "select the text".
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
      if (isInInput || isInEditMode) return;
      e.preventDefault();
      if (filteredItems.length === 0) return;
      // A second press with everything already selected clears it, so the
      // same keystroke gets you back out.
      const allSelected = filteredItems.every(item => selectedIds.has(item.id));
      setSelectedIds(allSelected ? new Set() : new Set(filteredItems.map(item => item.id)));
      setSelectionAnchor(allSelected ? null : 0);
      return;
    }

    // Ctrl/Cmd + Up/Down: Jump to top/bottom of list
    if ((e.ctrlKey || e.metaKey) && e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(0);
      setSelectedIds(new Set());
      setSelectionAnchor(null);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(Math.max(0, filteredItems.length - 1));
      setSelectedIds(new Set());
      setSelectionAnchor(null);
      return;
    }

    // Escape: Blur input, or close panels
    if (e.key === 'Escape') {
      // If in any input, just blur it first (exit input mode)
      if (isInInput) {
        (target as HTMLInputElement).blur();
        return;
      }

      // If bulk edit modal is open, close it first (keep selection)
      if (showBulkEdit) {
        setShowBulkEdit(false);
        return;
      }

      // If items are selected, clear selection
      if (selectedIds.size > 0) {
        setSelectedIds(new Set());
        setSelectionAnchor(null);
        return;
      }

      // If adding item (but not in input), close the form
      if (isAddingItem) {
        setIsAddingItem(false);
        return;
      }

      // If editing, close edit mode
      if (isInEditMode) {
        itemListRef.current?.closeAll();
        return;
      }

      // If expanded from search, re-focus search box
      if (expandedFromSearch && itemListRef.current?.isExpanded()) {
        searchInputRef.current?.focus();
        setExpandedFromSearch(false);
        return;
      }

      // If search has content, clear it
      if (searchQuery) {
        setSearchQuery('');
        return;
      }

      // Otherwise close any expanded items
      itemListRef.current?.closeAll();
      return;
    }

    // Enter: Save when in add/edit mode but not in an input field
    if (e.key === 'Enter' && !isInInput) {
      if (isAddingItem) {
        e.preventDefault();
        submitAddItemForm();
        return;
      }
      if (isInEditMode) {
        e.preventDefault();
        itemListRef.current?.saveEdit();
        return;
      }
    }

    // Don't process other shortcuts when in input/edit mode
    if (isInInput || isInEditMode) return;

    // Navigation: j/k or Arrow Up/Down (with Shift for multi-select)
    const key = e.key.toLowerCase();
    if (key === 'j' ||e.key === 'ArrowDown') {
      e.preventDefault();
      const newIndex = Math.min(selectedIndex + 1, filteredItems.length - 1);
      if (e.shiftKey) {
        const currentItem = filteredItems[selectedIndex];
        const newItem = filteredItems[newIndex];

        // Set anchor if not already set
        const anchor = selectionAnchor ?? selectedIndex;
        if (selectionAnchor === null) {
          setSelectionAnchor(selectedIndex);
        }

        setSelectedIds(prev => {
          const newSet = new Set(prev);
          // Always keep anchor selected
          const anchorItem = filteredItems[anchor];
          if (anchorItem) newSet.add(anchorItem.id);

          // Moving down (away from anchor if anchor is above, toward if anchor is below)
          if (selectedIndex >= anchor) {
            // Moving away from anchor - add items
            if (currentItem) newSet.add(currentItem.id);
            if (newItem) newSet.add(newItem.id);
          } else {
            // Moving toward anchor - remove the item we're leaving
            if (currentItem && selectedIndex !== anchor) {
              newSet.delete(currentItem.id);
            }
            if (newItem) newSet.add(newItem.id);
          }
          return newSet;
        });
      } else {
        // Clear selection and anchor when navigating without shift
        setSelectedIds(new Set());
        setSelectionAnchor(null);
      }
      setSelectedIndex(newIndex);
      return;
    }

    if (key === 'k' || e.key === 'ArrowUp') {
      e.preventDefault();
      const newIndex = Math.max(selectedIndex - 1, 0);
      if (e.shiftKey) {
        const currentItem = filteredItems[selectedIndex];
        const newItem = filteredItems[newIndex];

        // Set anchor if not already set
        const anchor = selectionAnchor ?? selectedIndex;
        if (selectionAnchor === null) {
          setSelectionAnchor(selectedIndex);
        }

        setSelectedIds(prev => {
          const newSet = new Set(prev);
          // Always keep anchor selected
          const anchorItem = filteredItems[anchor];
          if (anchorItem) newSet.add(anchorItem.id);

          // Moving up (away from anchor if anchor is below, toward if anchor is above)
          if (selectedIndex <= anchor) {
            // Moving away from anchor - add items
            if (currentItem) newSet.add(currentItem.id);
            if (newItem) newSet.add(newItem.id);
          } else {
            // Moving toward anchor - remove the item we're leaving
            if (currentItem && selectedIndex !== anchor) {
              newSet.delete(currentItem.id);
            }
            if (newItem) newSet.add(newItem.id);
          }
          return newSet;
        });
      } else {
        // Clear selection and anchor when navigating without shift
        setSelectedIds(new Set());
        setSelectionAnchor(null);
      }
      setSelectedIndex(newIndex);
      return;
    }

    // Space: Toggle expand details
    if (e.key === ' ') {
      e.preventDefault();
      itemListRef.current?.toggleExpand();
      return;
    }

    // e: Edit selected item(s) - bulk edit if multiple selected
    if (e.key === 'e') {
      e.preventDefault();
      const currentItem = filteredItems[selectedIndex];
      if (selectedIds.size > 0) {
        // Bulk edit mode - include current item if not already selected
        if (currentItem && !selectedIds.has(currentItem.id)) {
          setSelectedIds(prev => new Set([...prev, currentItem.id]));
        }
        setShowBulkEdit(true);
      } else {
        // Single item edit
        itemListRef.current?.toggleEdit();
      }
      return;
    }

    // t: Add tags to selected item
    if (e.key === 't') {
      e.preventDefault();
      itemListRef.current?.focusTags();
      return;
    }

    // d or Delete: Delete selected item (routes through requestDeleteItem,
    // which raises the confirmation — same path as the row Delete buttons)
    if (e.key === 'd' || e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      // With a multi-selection active, delete the selection rather than the
      // single item under the cursor — the same rule 'e' already follows.
      if (selectedIds.size > 0) {
        requestDeleteSelected();
      } else {
        itemListRef.current?.deleteSelected();
      }
      return;
    }

    // a: Toggle add item form (focus name field when opening)
    if (e.key === 'a') {
      e.preventDefault();
      if (!canEdit) return;
      if (isAddingItem) {
        setIsAddingItem(false);
      } else {
        setIsAddingItem(true);
        setTimeout(() => addItemNameRef.current?.focus(), 0);
      }
      return;
    }

    // c: Clear add item form (with confirmation if has data)
    if (e.key === 'c') {
      e.preventDefault();
      const hasData = newItem.name || newItem.current_location || newItem.sublocation ||
                      newItem.notes || newItem.location_notes || newItem.owner ||
                      newItem.quantity || newItem.weight || newItem.tags.length > 0;
      if (hasData) {
        setConfirmModal({
          title: 'Clear Form',
          message: 'Are you sure you want to clear all fields and abandon this item?',
          confirmText: 'Clear',
          confirmStyle: 'danger',
          onConfirm: () => {
            setNewItem({
              name: '', quantity: '', weight: '',
              current_location: '', sublocation: '', intended_location: '',
              owner: '', status: 'Keep', notes: '', location_notes: '', tags: []
            });
            setNewItemTagInput('');
    setShowNewItemSublocation(false);
            setConfirmModal(null);
          }
        });
      }
      return;
    }

    // f: Toggle filters pane
    if (e.key === 'f') {
      e.preventDefault();
      setIsFiltersVisible(prev => !prev);
      return;
    }

    // /: Focus search (vim-style)
    if (e.key === '/') {
      e.preventDefault();
      searchInputRef.current?.focus();
      return;
    }

    // ?: Show help
    if (e.key === '?') {
      e.preventDefault();
      setShowHelp(true);
      return;
    }
  }, [filteredItems, selectedIndex, searchQuery, isAddingItem, newItem, selectedIds, selectionAnchor, expandedFromSearch, showBulkEdit, confirmModal, canEdit, items, showRecycleBin, showHelp, showCustomFields, showScan, viewMode]);

  // Attach keyboard listener
  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const fetchItems = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.getAllItems();
      setItems(data);
    } catch (error) {
      setError('Failed to fetch items. Please try again later.');
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddItem = async (itemData: Partial<Item>) => {
    if (!canEdit) return;
    try {
      const createdItem = await api.createItem(itemData);
      setItems([createdItem, ...items]);
    } catch (error) {
      console.error('Error adding item:', error);
    }
  };

  // Deleting now moves the item to the recycle bin, so undo is a restore
  // rather than a re-create: the item comes back with the same id, history and
  // place in any shared inventory.
  const handleDeleteItem = async (id: number) => {
    if (!canEdit) return;
    const doomed = items.find(item => item.id === id);
    try {
      await api.deleteItem(id);
      setItems(prev => prev.filter(item => item.id !== id));
      setToast({
        message: doomed ? `Deleted "${doomed.name}"` : 'Item deleted',
        onUndo: async () => {
          const restored = await api.restoreItem(id);
          setItems(prev => (prev.some(i => i.id === restored.id) ? prev : [restored, ...prev]));
        }
      });
    } catch (error) {
      console.error('Error deleting item:', error);
    }
  };

  // Bulk delete, from the selection bar or Delete with a selection active.
  // One toast covers the whole batch and its undo restores all of them.
  const handleDeleteSelected = async () => {
    if (!canEdit) return;
    const doomed = items.filter(item => selectedIds.has(item.id));
    if (doomed.length === 0) return;

    const ids = doomed.map(item => item.id);
    setImportProgress({ label: 'Deleting items', total: ids.length, completed: 0 });
    let done = 0;
    const deleted: number[] = [];
    for (const id of ids) {
      try {
        await api.deleteItem(id);
        deleted.push(id);
      } catch (error) {
        console.error('Error deleting item:', error);
      } finally {
        done++;
        setImportProgress({ label: 'Deleting items', total: ids.length, completed: done });
      }
    }
    setImportProgress(null);

    setItems(prev => prev.filter(item => !deleted.includes(item.id)));
    setSelectedIds(new Set());
    setSelectionAnchor(null);
    setToast({
      message: `Deleted ${deleted.length} item${deleted.length === 1 ? '' : 's'}`,
      onUndo: async () => {
        const restored = await Promise.all(deleted.map(id => api.restoreItem(id)));
        setItems(prev => {
          const known = new Set(prev.map(i => i.id));
          return [...restored.filter(i => !known.has(i.id)), ...prev];
        });
      }
    });
  };

  // Confirmation for a bulk delete. Separate from requestDeleteItem because
  // the message has to name the count rather than the item.
  const requestDeleteSelected = () => {
    if (!canEdit || selectedIds.size === 0) return;
    const count = selectedIds.size;
    setConfirmModal({
      title: 'Delete Items',
      message: `Delete ${count} selected item${count === 1 ? '' : 's'}? They go to the recycle bin and can be restored.`,
      confirmText: `Delete ${count}`,
      confirmStyle: 'danger',
      onConfirm: () => {
        handleDeleteSelected();
        setConfirmModal(null);
      }
    });
  };

  // Single confirmation path for deleting one item — used by the row Delete
  // buttons (where a mis-tap on mobile was previously destructive with no way
  // back) and by the 'd' shortcut. The modal focuses Delete, so the keyboard
  // flow is d → Enter.
  const requestDeleteItem = (id: number) => {
    if (!canEdit) return;
    const item = items.find(i => i.id === id);
    setConfirmModal({
      title: 'Delete Item',
      message: item
        ? `Delete "${item.name}"? It goes to the recycle bin and can be restored.`
        : 'Delete this item? It goes to the recycle bin and can be restored.',
      confirmText: 'Delete',
      confirmStyle: 'danger',
      onConfirm: () => {
        handleDeleteItem(id);
        setConfirmModal(null);
      }
    });
  };

  const handleUpdateItem = async (updatedItem: Item) => {
    if (!canEdit) return;
    try {
      const updated = await api.updateItem(updatedItem.id, updatedItem);
      setItems(prev => prev.map(item => item.id === updated.id ? updated : item));
    } catch (error) {
      console.error('Error updating item:', error);
    }
  };

  // Photo changes come back as the whole item from the server.
  const handleItemReplaced = (updated: Item) =>
    setItems(prev => prev.map(item => (item.id === updated.id ? updated : item)));

  // From the bit grid: one new spot for a bit.
  const handleCreateItem = async (item: NewItem) => {
    const created = await api.createItem(item);
    setItems(prev => [created, ...prev]);
  };

  const handleScanSaved = (created: Item[]) => {
    setItems(prev => [...created, ...prev]);
    setShowScan(false);
    changeViewMode('tools');
    setToast({ message: `Added ${created.length} item${created.length === 1 ? '' : 's'} from the photo` });
  };

  const changeViewMode = (mode: 'list' | 'tools') => {
    setViewMode(mode);
    localStorage.setItem('inventory-view-mode', mode);
  };

  // From a tool card: back to the list with that row selected and open for
  // editing.
  const editInList = (item: Item) => {
    changeViewMode('list');
    const index = filteredItems.findIndex(i => i.id === item.id);
    if (index < 0) return;
    setSelectedIndex(index);
    setTimeout(() => itemListRef.current?.toggleEdit(), 0);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const itemToAdd = {
      ...newItem,
      quantity: newItem.quantity ? Number(newItem.quantity) : undefined,
      weight: newItem.weight ? Number(newItem.weight) : undefined,
      tags: newItem.tags.length > 0 ? newItem.tags : undefined
    };
    await handleAddItem(itemToAdd);
    setIsAddingItem(false);
    setNewItem({
      name: '',
      quantity: '',
      weight: '',
      current_location: '',
      sublocation: '',
      intended_location: '',
      owner: '',
      status: 'Keep',
      notes: '',
      location_notes: '',
      tags: []
    });
    setNewItemTagInput('');
    setShowNewItemSublocation(false);
  };

  const addNewItemTag = () => {
    if (!newItemTagInput.trim()) return;
    if (!newItem.tags.includes(newItemTagInput.trim())) {
      setNewItem({ ...newItem, tags: [...newItem.tags, newItemTagInput.trim()] });
    }
    setNewItemTagInput('');
    setShowNewItemSublocation(false);
  };

  const removeNewItemTag = (tagToRemove: string) => {
    setNewItem({ ...newItem, tags: newItem.tags.filter(t => t !== tagToRemove) });
  };

  const handleAddChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setNewItem({ ...newItem, [e.target.name]: e.target.value });
  };

  const handleToggleSelect = (id: number, index: number, ctrlKey: boolean) => {
    // Always set the clicked item as the current item
    setSelectedIndex(index);

    if (ctrlKey) {
      setSelectedIds(prev => {
        const newSet = new Set(prev);
        if (newSet.has(id)) {
          newSet.delete(id);
        } else {
          newSet.add(id);
          // When adding an item via Cmd+click, set it as the new anchor
          // for subsequent shift+navigation
          setSelectionAnchor(index);
        }
        return newSet;
      });
    } else {
      // Regular click (no Ctrl) - clear anchor since selection is cleared
      setSelectionAnchor(null);
    }
  };

  const handleSort = (field: keyof Item) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      // Default to descending for date fields, ascending for others
      setSortDirection(field === 'created_at' || field === 'updated_at' ? 'desc' : 'asc');
    }
  };

  const addColumn = (field: keyof Item) => {
    if (!visibleColumns.includes(field)) {
      setVisibleColumns([...visibleColumns, field]);
    }
  };

  const removeColumn = (field: keyof Item) => {
    if (visibleColumns.length > 1) {
      setVisibleColumns(visibleColumns.filter(col => col !== field));
      // If we're removing the sort field, reset to first visible column
      if (sortField === field) {
        setSortField(visibleColumns.filter(col => col !== field)[0]);
      }
    }
  };

  const handleDragStart = (field: keyof Item) => {
    setDraggedColumn(field);
  };

  const handleDragOver = (e: React.DragEvent, targetField: keyof Item) => {
    e.preventDefault();
    if (!draggedColumn || draggedColumn === targetField) return;

    const dragIndex = visibleColumns.indexOf(draggedColumn);
    const targetIndex = visibleColumns.indexOf(targetField);

    if (dragIndex === -1 || targetIndex === -1) return;

    const newColumns = [...visibleColumns];
    newColumns.splice(dragIndex, 1);
    newColumns.splice(targetIndex, 0, draggedColumn);
    setVisibleColumns(newColumns);
  };

  const handleDragEnd = () => {
    setDraggedColumn(null);
  };

  const resetColumns = () => {
    setVisibleColumns(defaultColumns);
    setSortField('updated_at');
    setSortDirection('desc');
  };

  const handleBulkEdit = async (changes: Partial<Record<keyof Item, { operation: string; value: string | number | string[] }>>) => {
    if (!canEdit) return;
    const selectedItems = items.filter(item => selectedIds.has(item.id));

    for (const item of selectedItems) {
      const updatedItem = { ...item };

      for (const [field, config] of Object.entries(changes)) {
        const key = field as keyof Item;

        switch (config.operation) {
          case 'set':
            (updatedItem as Record<string, unknown>)[key] = config.value;
            break;
          case 'add':
            if (key === 'tags') {
              const currentTags = (updatedItem.tags || []) as string[];
              const newTags = config.value as string[];
              (updatedItem as Record<string, unknown>)[key] = [...new Set([...currentTags, ...newTags])];
            }
            break;
          case 'remove':
            if (key === 'tags') {
              const currentTags = (updatedItem.tags || []) as string[];
              const tagsToRemove = config.value as string[];
              (updatedItem as Record<string, unknown>)[key] = currentTags.filter(t => !tagsToRemove.includes(t));
            }
            break;
          case 'clear':
            if (key === 'tags') {
              (updatedItem as Record<string, unknown>)[key] = [];
            } else {
              (updatedItem as Record<string, unknown>)[key] = null;
            }
            break;
        }
      }

      await handleUpdateItem(updatedItem);
    }

    setShowBulkEdit(false);
    setSelectedIds(new Set());
    setSelectionAnchor(null);
  };

  const exportToCsv = () => {
    // Custom field keys aren't fixed columns like the rest - collect every
    // key from current definitions plus any stray keys actually present on
    // items (covers fields whose definition didn't make it into this
    // browser's localStorage), so nothing in custom_fields gets dropped.
    const customFieldKeys = Array.from(
      new Set([
        ...customFields.map(cf => cf.key),
        ...filteredItems.flatMap(item => Object.keys(item.custom_fields || {}))
      ])
    );

    const headers = [
      'item',
      'quantity',
      'category',
      'tags',
      'current location',
      'sublocation',
      'weight',
      'owner',
      'intended location',
      'notes',
      'location notes',
      'status',
      'created_at',
      'updated_at',
      ...customFieldKeys
    ];

    const escapeField = (field: string | number | undefined | null): string => {
      if (field === undefined || field === null) return '';
      const str = String(field);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const rows = filteredItems.map(item => [
      escapeField(item.name),
      escapeField(item.quantity),
      escapeField(item.category),
      escapeField(item.tags?.join(', ')),
      escapeField(item.current_location),
      escapeField(item.sublocation),
      escapeField(item.weight),
      escapeField(item.owner),
      escapeField(item.intended_location),
      escapeField(item.notes),
      escapeField(item.location_notes),
      escapeField(item.status),
      escapeField(item.created_at),
      escapeField(item.updated_at),
      ...customFieldKeys.map(key => escapeField(item.custom_fields?.[key]))
    ].join(','));

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `inventory-export-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Full backup export: the complete (unfiltered) item list plus custom field
  // *definitions* (label + type), as native JSON - unlike CSV, nothing here
  // goes through text parsing/type coercion, so custom field types and labels
  // survive a round trip untouched.
  const exportToJson = () => {
    // Whitelist fields explicitly rather than spreading the item - the API
    // response carries internal columns (id, user_id) that don't belong in
    // a portable backup and would otherwise leak in via the rest spread
    // (the Item type doesn't declare them, but the runtime object has them).
    const backup = {
      version: 1,
      exportedAt: new Date().toISOString(),
      items: items.map(item => ({
        name: item.name,
        quantity: item.quantity,
        category: item.category,
        tags: item.tags,
        current_location: item.current_location,
        sublocation: item.sublocation,
        intended_location: item.intended_location,
        owner: item.owner,
        weight: item.weight,
        status: item.status,
        notes: item.notes,
        location_notes: item.location_notes,
        created_at: item.created_at,
        updated_at: item.updated_at,
        custom_fields: item.custom_fields,
      })),
      customFields,
    };
    const json = JSON.stringify(backup, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `inventory-backup-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Same name-based matching CSV import uses, applied to already-parsed backup items.
  // Case-sensitive (trimmed only) - two items whose names differ only by
  // letter case are treated as distinct, since real inventories can
  // legitimately contain both (e.g. "Yonex SV95" and "yonex sv95" as two
  // separate physical items).
  const analyzeItemsForDuplicates = (candidateItems: Partial<Item>[]): { totalCount: number; duplicateCount: number; duplicateNames: string[]; newNames: string[] } => {
    const existingNames = new Set(items.map(item => item.name.trim()));
    const duplicateNames: string[] = [];
    const newNames: string[] = [];

    for (const itemData of candidateItems) {
      const name = itemData.name?.trim();
      if (!name) continue;
      if (existingNames.has(name)) {
        duplicateNames.push(name);
      } else {
        newNames.push(name);
      }
    }

    return { totalCount: candidateItems.length, duplicateCount: duplicateNames.length, duplicateNames, newNames };
  };

  const importFromJson = async (backup: { items?: Partial<Item>[]; customFields?: CustomFieldDefinition[] }, skipDuplicates: boolean = false) => {
    if (!canEdit) return;
    const existingNames = skipDuplicates ? new Set(items.map(item => item.name.trim())) : null;
    const backupItems = backup.items || [];

    const createdItems: Item[] = [];
    let completed = 0;
    setImportProgress({ label: 'Importing items', total: backupItems.length, completed: 0 });
    try {
      for (const itemData of backupItems) {
        try {
          const name = itemData.name?.trim();
          if (existingNames && name && existingNames.has(name)) {
            continue;
          }
          try {
            const createdItem = await api.createItem(itemData);
            createdItems.push(createdItem);
          } catch (error) {
            console.error('Error creating item:', error, itemData);
          }
        } finally {
          completed++;
          setImportProgress({ label: 'Importing items', total: backupItems.length, completed });
        }
      }
    } finally {
      setImportProgress(null);
    }

    if (createdItems.length > 0) {
      setItems(prev => [...createdItems, ...prev]);
    }

    if (backup.customFields?.length) {
      setCustomFields(prev => {
        const existingKeys = new Set(prev.map(cf => cf.key));
        return [...prev, ...backup.customFields!.filter(cf => !existingKeys.has(cf.key))];
      });
    }
  };

  const handleJsonFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (jsonFileInputRef.current) jsonFileInputRef.current.value = '';
    if (!file) return;

    const text = await file.text();
    let backup: { items?: Partial<Item>[]; customFields?: CustomFieldDefinition[] };
    try {
      backup = JSON.parse(text);
    } catch {
      backup = {};
    }

    if (!Array.isArray(backup.items)) {
      setConfirmModal({
        title: 'Invalid Backup File',
        message: 'That file doesn\'t look like an inventory backup (expected a JSON file with an "items" array).',
        confirmText: 'OK',
        confirmStyle: 'danger',
        onConfirm: () => setConfirmModal(null),
      });
      return;
    }

    const analysis = analyzeItemsForDuplicates(backup.items);
    setImportAddModeInfo({
      source: 'json',
      backup,
      totalCount: analysis.totalCount,
      duplicateCount: analysis.duplicateCount,
      duplicateNames: analysis.duplicateNames,
      newNames: analysis.newNames,
    });
    setShowDuplicatesList(false);
    setShowNewItemsList(false);
  };

  // Helper to parse CSV and get item names for duplicate detection
  const parseCSVLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  };

  const analyzeCSVForDuplicates = async (file: File): Promise<{ totalCount: number; duplicateCount: number; duplicateNames: string[]; newNames: string[] }> => {
    const text = await file.text();
    const lines = text.split('\n').filter(line => line.trim());
    if (lines.length < 2) return { totalCount: 0, duplicateCount: 0, duplicateNames: [], newNames: [] };

    const headers = parseCSVLine(lines[0]).map(h => h.toLowerCase());
    const nameIndex = headers.findIndex(h => h === 'item' || h === 'name');
    if (nameIndex === -1) return { totalCount: lines.length - 1, duplicateCount: 0, duplicateNames: [], newNames: [] };

    const existingNames = new Set(items.map(item => item.name.trim()));
    const duplicateNames: string[] = [];
    const newNames: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVLine(lines[i]);
      if (values.length === 0 || (values.length === 1 && !values[0])) continue;
      const name = values[nameIndex]?.trim();
      if (name) {
        if (existingNames.has(name)) {
          duplicateNames.push(name);
        } else {
          newNames.push(name);
        }
      }
    }

    return {
      totalCount: lines.length - 1,
      duplicateCount: duplicateNames.length,
      duplicateNames,
      newNames
    };
  };

  const importFromCsv = async (file: File, mode: 'add' | 'replace', skipDuplicates: boolean = false) => {
    if (!canEdit) return;
    // If replace mode, delete all existing items first
    if (mode === 'replace') {
      let deleted = 0;
      setImportProgress({ label: 'Deleting existing items', total: items.length, completed: 0 });
      try {
        for (const item of items) {
          try {
            // Permanent: a replace import clears the whole inventory, and
            // burying the recycle bin under several hundred rows helps nobody.
            await api.deleteItem(item.id, true);
          } catch (error) {
            console.error('Error deleting item:', error);
          } finally {
            deleted++;
            setImportProgress({ label: 'Deleting existing items', total: items.length, completed: deleted });
          }
        }
      } finally {
        setImportProgress(null);
      }
      setItems([]);
    }

    // Get existing names for duplicate check
    const existingNames = skipDuplicates ? new Set(items.map(item => item.name.trim())) : null;

    const text = await file.text();
    const lines = text.split('\n').filter(line => line.trim());
    if (lines.length < 2) return; // Need header + at least one data row

    const headers = parseCSVLine(lines[0]).map(h => h.toLowerCase());

    // Map known column names to Item fields
    const knownColumnMap: Record<string, keyof Item> = {
      'item': 'name',
      'name': 'name',
      'quantity': 'quantity',
      'category': 'category',
      'tags': 'tags',
      'current location': 'current_location',
      'current_location': 'current_location',
      'location': 'current_location',
      'sublocation': 'sublocation',
      'sub location': 'sublocation',
      'sub_location': 'sublocation',
      'weight': 'weight',
      'owner': 'owner',
      'intended location': 'intended_location',
      'intended_location': 'intended_location',
      'notes': 'notes',
      'location notes': 'location_notes',
      'location_notes': 'location_notes',
      'status': 'status',
      'created_at': 'created_at',
      'updated_at': 'updated_at',
    };

    // Columns to skip (id is always assigned by the server)
    const skipColumns = ['id'];

    // Identify unknown columns (for custom fields)
    const unknownColumns: { index: number; header: string }[] = [];
    headers.forEach((header, index) => {
      if (!knownColumnMap[header] && !skipColumns.includes(header)) {
        unknownColumns.push({ index, header });
      }
    });

    // Create custom field definitions for unknown columns
    const newCustomFields: CustomFieldDefinition[] = [];
    for (const { header } of unknownColumns) {
      const key = header.toLowerCase().replace(/\s+/g, '_');
      // Check if this custom field already exists
      if (!customFields.some(cf => cf.key === key)) {
        newCustomFields.push({
          key,
          label: header.charAt(0).toUpperCase() + header.slice(1),
          type: 'text'
        });
      }
    }

    // Add new custom fields
    if (newCustomFields.length > 0) {
      setCustomFields(prev => [...prev, ...newCustomFields]);
    }

    // Parse data rows and create items
    const createdItems: Item[] = [];
    const totalRows = lines.length - 1;
    let completed = 0;
    setImportProgress({ label: 'Importing items', total: totalRows, completed: 0 });
    try {
      for (let i = 1; i < lines.length; i++) {
        try {
          const values = parseCSVLine(lines[i]);
          if (values.length === 0 || (values.length === 1 && !values[0])) continue;

          const itemData: Partial<Item> = {};
          const customFieldData: Record<string, string | number> = {};

          headers.forEach((header, index) => {
            const value = values[index] || '';

            if (skipColumns.includes(header)) return;

            const knownField = knownColumnMap[header];
            if (knownField) {
              if (knownField === 'tags') {
                // Parse comma-separated tags
                itemData.tags = value ? value.split(',').map(t => t.trim()).filter(Boolean) : [];
              } else if (knownField === 'quantity' || knownField === 'weight') {
                const num = parseFloat(value);
                if (!isNaN(num)) {
                  (itemData as Record<string, number>)[knownField] = num;
                }
              } else {
                (itemData as Record<string, string>)[knownField] = value;
              }
            } else {
              // Unknown column -> custom field
              const key = header.toLowerCase().replace(/\s+/g, '_');
              if (value) {
                customFieldData[key] = value;
              }
            }
          });

          // Add custom fields to item data
          if (Object.keys(customFieldData).length > 0) {
            itemData.custom_fields = customFieldData;
          }

          // Only create item if it has a name and passes duplicate check
          if (itemData.name) {
            // Skip if duplicate checking is enabled and name already exists
            if (existingNames && existingNames.has(itemData.name)) {
              continue;
            }
            try {
              const createdItem = await api.createItem(itemData);
              createdItems.push(createdItem);
            } catch (error) {
              console.error('Error creating item:', error, itemData);
            }
          }
        } finally {
          completed++;
          setImportProgress({ label: 'Importing items', total: totalRows, completed });
        }
      }
    } finally {
      setImportProgress(null);
    }

    // Add created items to state
    if (createdItems.length > 0) {
      setItems(prev => [...createdItems, ...prev]);
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPendingImportFile(file);
    }
    // Reset file input so same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleImportModeSelect = async (mode: 'add' | 'replace') => {
    if (!pendingImportFile) return;

    if (mode === 'replace') {
      setConfirmModal({
        title: 'Replace All Items',
        message: `This will delete all ${items.length} existing items and import the CSV data. This action cannot be undone.`,
        confirmText: 'Replace All',
        confirmStyle: 'danger',
        onConfirm: () => {
          importFromCsv(pendingImportFile, 'replace');
          setPendingImportFile(null);
          setConfirmModal(null);
        }
      });
    } else {
      // Analyze CSV for duplicates
      const analysis = await analyzeCSVForDuplicates(pendingImportFile);
      setImportAddModeInfo({
        source: 'csv',
        file: pendingImportFile,
        totalCount: analysis.totalCount,
        duplicateCount: analysis.duplicateCount,
        duplicateNames: analysis.duplicateNames,
        newNames: analysis.newNames
      });
      setShowDuplicatesList(false);
      setShowNewItemsList(false);
      setPendingImportFile(null);
    }
  };

  const handleAddModeSelect = (skipDuplicates: boolean) => {
    if (!importAddModeInfo) return;
    if (importAddModeInfo.source === 'csv' && importAddModeInfo.file) {
      importFromCsv(importAddModeInfo.file, 'add', skipDuplicates);
    } else if (importAddModeInfo.source === 'json' && importAddModeInfo.backup) {
      importFromJson(importAddModeInfo.backup, skipDuplicates);
    }
    setImportAddModeInfo(null);
    setShowDuplicatesList(false);
    setShowNewItemsList(false);
  };

  if (loading) return <div className="text-center p-4">Loading...</div>;
  if (error) return <div className="text-center text-red-500 p-4">{error}</div>;

  return (
    <div className={`h-screen p-4 flex flex-col ${darkMode ? 'dark bg-sepia-950 text-sepia-100' : 'bg-white text-gray-800'}`}>
      <div className="max-w-6xl mx-auto w-full flex flex-col flex-1 min-h-0">
        {/* Header Section */}
        <div className="mb-4 flex justify-between items-center flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {/* The wordmark carries the accent in both palettes, the way
                simple-gym's does — it was previously grey in light mode and
                beige in dark, so the app never showed its own colour. */}
            <h1 style={{ fontFamily: "'Pacifico', cursive" }} className="text-xl sm:text-2xl text-accent">
              inventory
            </h1>
            <InventorySwitcher
              inventories={inventoryList}
              activeInventory={activeInventory}
              darkMode={darkMode}
              onSelect={(inventory) => setActiveInventoryId(inventory.id)}
              onCreate={() => setShareModalMode('create')}
              onManage={() => setShareModalMode('manage')}
            />
          </div>

          {/* Hidden file input for CSV import */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={handleFileSelect}
            className="hidden"
          />

          {/* Hidden file input for backup (JSON) import */}
          <input
            ref={jsonFileInputRef}
            type="file"
            accept=".json"
            onChange={handleJsonFileSelect}
            className="hidden"
          />

          {/* Desktop navigation */}
          <div className="hidden sm:flex items-center gap-4">
            <button
              onClick={() => setShowHelp(true)}
              className="text-gray-600 hover:text-gray-800 dark:text-sepia-400 dark:hover:text-sepia-200"
              title="Keyboard shortcuts (press ?)"
            >
              Help
            </button>
            <button
              onClick={() => setIsColumnsVisible(!isColumnsVisible)}
              className="text-gray-600 hover:text-gray-800 dark:text-sepia-400 dark:hover:text-sepia-200"
            >
              Columns
            </button>
            <button
              onClick={() => setIsFiltersVisible(!isFiltersVisible)}
              className="flex items-center gap-2 text-gray-600 hover:text-gray-800 dark:text-sepia-400 dark:hover:text-sepia-200"
            >
              <span>Filters</span>
              {(selectedTag || selectedLocation || selectedOwner || selectedIntendedLocation || selectedStatus) && (
                <span className="bg-accent text-white px-2 py-0.5 rounded-full text-sm">
                  {[selectedTag, selectedLocation, selectedOwner, selectedIntendedLocation, selectedStatus]
                    .filter(Boolean).length}
                </span>
              )}
            </button>
            <button
              onClick={() => {
                const newValue = !darkMode;
                setDarkMode(newValue);
                localStorage.setItem('inventory-dark-mode', String(newValue));
              }}
              className="text-gray-600 hover:text-gray-800 dark:text-sepia-400 dark:hover:text-sepia-200"
            >
              {darkMode ? 'Light' : 'Dark'}
            </button>
            <div className="relative">
              <button
                onClick={() => setShowImportExportMenu(!showImportExportMenu)}
                className="p-1 text-gray-600 hover:text-gray-800 dark:text-sepia-400 dark:hover:text-sepia-200"
                title="Import / Export"
              >
                <span className="text-xl leading-none">&#9776;</span>
              </button>
              {showImportExportMenu && (
                <div className="absolute right-0 top-full mt-2 w-44 p-2 border rounded-lg shadow-lg bg-white dark:bg-sepia-900 dark:border-sepia-700 flex flex-col gap-1 z-10">
                  <button
                    onClick={() => {
                      fileInputRef.current?.click();
                      setShowImportExportMenu(false);
                    }}
                    className="text-left px-2 py-1.5 text-gray-600 hover:bg-gray-50 rounded dark:text-sepia-300 dark:hover:bg-sepia-800"
                  >
                    Import CSV
                  </button>
                  <button
                    onClick={() => {
                      exportToCsv();
                      setShowImportExportMenu(false);
                    }}
                    className="text-left px-2 py-1.5 text-gray-600 hover:bg-gray-50 rounded dark:text-sepia-300 dark:hover:bg-sepia-800"
                  >
                    Export CSV
                  </button>
                  <button
                    onClick={() => {
                      jsonFileInputRef.current?.click();
                      setShowImportExportMenu(false);
                    }}
                    className="text-left px-2 py-1.5 text-gray-600 hover:bg-gray-50 rounded dark:text-sepia-300 dark:hover:bg-sepia-800"
                    title="Restore items and custom fields from a full backup JSON file"
                  >
                    Import Backup
                  </button>
                  <button
                    onClick={() => {
                      exportToJson();
                      setShowImportExportMenu(false);
                    }}
                    className="text-left px-2 py-1.5 text-gray-600 hover:bg-gray-50 rounded dark:text-sepia-300 dark:hover:bg-sepia-800"
                    title="Download all items and custom field definitions as JSON"
                  >
                    Export Backup
                  </button>
                  {canEdit && (
                    <button
                      onClick={() => {
                        setShowRecycleBin(true);
                        setShowImportExportMenu(false);
                      }}
                      className="text-left px-2 py-1.5 border-t mt-1 pt-2 text-gray-600 hover:bg-gray-50 rounded dark:text-sepia-300 dark:hover:bg-sepia-800 dark:border-sepia-700"
                      title="Restore recently deleted items"
                    >
                      Recycle Bin
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="flex items-center gap-3 pl-4 border-l border-gray-200 dark:border-sepia-700">
              <span
                className="text-sm text-gray-500 dark:text-sepia-400 max-w-[12rem] truncate"
                title={user.email}
              >
                {user.name || user.email}
              </span>
              <button
                onClick={onLogout}
                className="text-gray-600 hover:text-gray-800 dark:text-sepia-400 dark:hover:text-sepia-200"
              >
                Log out
              </button>
            </div>
          </div>

          {/* Mobile hamburger menu */}
          <div className="sm:hidden relative">
            <button
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              className="p-2 text-gray-600 hover:text-gray-800 dark:text-sepia-400 dark:hover:text-sepia-200"
              title="Menu"
            >
              <span className="text-2xl">&#9776;</span>
            </button>
          </div>
        </div>

        {/* Mobile menu dropdown */}
        {showMobileMenu && (
          <div className="sm:hidden mb-4 p-3 border rounded-lg shadow-sm bg-white dark:bg-sepia-900 dark:border-sepia-700 flex-shrink-0">
            <div className="flex flex-col gap-2">
              <button
                onClick={() => {
                  setShowHelp(true);
                  setShowMobileMenu(false);
                }}
                className="text-left p-2 text-gray-600 hover:bg-gray-50 rounded dark:text-sepia-300 dark:hover:bg-sepia-800"
              >
                Help
              </button>
              <button
                onClick={() => {
                  fileInputRef.current?.click();
                  setShowMobileMenu(false);
                }}
                className="text-left p-2 text-gray-600 hover:bg-gray-50 rounded dark:text-sepia-300 dark:hover:bg-sepia-800"
              >
                Import CSV
              </button>
              <button
                onClick={() => {
                  exportToCsv();
                  setShowMobileMenu(false);
                }}
                className="text-left p-2 text-gray-600 hover:bg-gray-50 rounded dark:text-sepia-300 dark:hover:bg-sepia-800"
              >
                Export CSV
              </button>
              <button
                onClick={() => {
                  jsonFileInputRef.current?.click();
                  setShowMobileMenu(false);
                }}
                className="text-left p-2 text-gray-600 hover:bg-gray-50 rounded dark:text-sepia-300 dark:hover:bg-sepia-800"
              >
                Import Backup
              </button>
              <button
                onClick={() => {
                  exportToJson();
                  setShowMobileMenu(false);
                }}
                className="text-left p-2 text-gray-600 hover:bg-gray-50 rounded dark:text-sepia-300 dark:hover:bg-sepia-800"
              >
                Export Backup
              </button>
              <button
                onClick={() => {
                  setIsFiltersVisible(!isFiltersVisible);
                  setShowMobileMenu(false);
                }}
                className="text-left p-2 text-gray-600 hover:bg-gray-50 rounded flex justify-between items-center dark:text-sepia-300 dark:hover:bg-sepia-800"
              >
                <span>Filters</span>
                {(selectedTag || selectedLocation || selectedOwner || selectedIntendedLocation || selectedStatus) && (
                  <span className="bg-accent text-white px-2 py-0.5 rounded-full text-xs">
                    {[selectedTag, selectedLocation, selectedOwner, selectedIntendedLocation, selectedStatus]
                      .filter(Boolean).length}
                  </span>
                )}
              </button>
              <button
                onClick={() => {
                  setShowCustomFields(true);
                  setShowMobileMenu(false);
                }}
                className="text-left p-2 text-gray-600 hover:bg-gray-50 rounded dark:text-sepia-300 dark:hover:bg-sepia-800"
              >
                Custom Fields
              </button>
              {canEdit && (
                <button
                  onClick={() => {
                    setShowRecycleBin(true);
                    setShowMobileMenu(false);
                  }}
                  className="text-left p-2 text-gray-600 hover:bg-gray-50 rounded dark:text-sepia-300 dark:hover:bg-sepia-800"
                >
                  Recycle Bin
                </button>
              )}
              <button
                onClick={() => {
                  const newValue = !darkMode;
                  setDarkMode(newValue);
                  localStorage.setItem('inventory-dark-mode', String(newValue));
                  setShowMobileMenu(false);
                }}
                className="text-left p-2 text-gray-600 hover:bg-gray-50 rounded dark:text-sepia-300 dark:hover:bg-sepia-800"
              >
                {darkMode ? 'Light Mode' : 'Dark Mode'}
              </button>
              <div className="border-t border-gray-200 dark:border-sepia-700 mt-1 pt-2">
                <div
                  className="px-2 py-1 text-sm text-gray-400 dark:text-sepia-500 truncate"
                  title={user.email}
                >
                  {user.name || user.email}
                </div>
                <button
                  onClick={() => {
                    onLogout();
                    setShowMobileMenu(false);
                  }}
                  className="w-full text-left p-2 text-gray-600 hover:bg-gray-50 rounded dark:text-sepia-300 dark:hover:bg-sepia-800"
                >
                  Log out
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Collapsible Filters */}
        {isFiltersVisible && (
          <div className="mb-4 p-3 sm:p-4 border rounded-lg shadow-sm space-y-4 bg-gray-50 dark:bg-sepia-900 dark:border-sepia-700 flex-shrink-0">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label htmlFor="filter-location" className="block text-sm text-gray-600 dark:text-sepia-400 mb-1">Location</label>
                <SelectMenu
                  id="filter-location"
                  value={selectedLocation}
                  onChange={setSelectedLocation}
                  options={locations.map(loc => ({ value: loc, label: loc }))}
                  placeholder="All Locations"
                  darkMode={darkMode}
                />
              </div>
              <div>
                <label htmlFor="filter-status" className="block text-sm text-gray-600 dark:text-sepia-400 mb-1">Status</label>
                <SelectMenu
                  id="filter-status"
                  value={selectedStatus}
                  onChange={setSelectedStatus}
                  options={statuses.map(status => ({ value: status, label: status }))}
                  placeholder="All Statuses"
                  darkMode={darkMode}
                />
              </div>
            </div>
            {/* Reset Filters Button */}
            <div className="flex justify-end">
              <button
                onClick={() => {
                  setSelectedTag('');
                  setSelectedLocation('');
                  setSelectedOwner('');
                  setSelectedIntendedLocation('');
                  setSelectedStatus('');
                }}
                className="text-sm text-gray-600 hover:text-gray-800 dark:text-sepia-400 dark:hover:text-sepia-200"
              >
                Reset Filters
              </button>
            </div>
          </div>
        )}

        {/* Collapsible Columns Config - hidden on mobile */}
        {isColumnsVisible && (
          <div className="hidden sm:block mb-4 p-3 sm:p-4 border rounded-lg shadow-sm space-y-4 bg-gray-50 dark:bg-sepia-900 dark:border-sepia-700 flex-shrink-0">
            <div>
              <label className="block text-sm text-gray-600 dark:text-sepia-400 mb-2">Visible Columns (drag to reorder)</label>
              <div className="flex flex-wrap gap-2">
                {visibleColumns.map(colKey => {
                  const col = allColumns.find(c => c.key === colKey);
                  return (
                    <span
                      key={colKey}
                      draggable
                      onDragStart={() => handleDragStart(colKey)}
                      onDragOver={(e) => handleDragOver(e, colKey)}
                      onDragEnd={handleDragEnd}
                      className={`inline-flex items-center gap-1 px-3 py-1 bg-accent-bg text-accent-strong rounded-full text-sm cursor-move ${
                        draggedColumn === colKey ? 'opacity-50' : ''
                      }`}
                    >
                      {col?.label || colKey}
                      {visibleColumns.length > 1 && (
                        <button
                          onClick={() => removeColumn(colKey)}
                          className="text-accent hover:text-accent-hover font-bold ml-1"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="block text-sm text-gray-600 dark:text-sepia-400 mb-2">Add Column</label>
              <div className="flex flex-wrap gap-2">
                {allColumns
                  .filter(c => !visibleColumns.includes(c.key) && c.key !== 'id')
                  .map(col => (
                    <button
                      key={col.key}
                      onClick={() => addColumn(col.key)}
                      className="px-3 py-1 bg-gray-200 text-gray-700 dark:bg-sepia-800 dark:text-sepia-300 rounded-full text-sm hover:bg-gray-300 dark:hover:bg-sepia-700"
                    >
                      + {col.label}
                    </button>
                  ))
                }
                {allColumns.filter(c => !visibleColumns.includes(c.key) && c.key !== 'id').length === 0 && (
                  <span className="text-gray-500 dark:text-sepia-500 text-sm italic">All columns visible</span>
                )}
              </div>
            </div>
            <div className="flex justify-between items-center">
              <button
                onClick={() => setShowCustomFields(true)}
                className="text-sm text-accent hover:text-accent-hover"
              >
                + Manage Custom Fields
              </button>
              <button
                onClick={resetColumns}
                className="text-sm text-gray-600 hover:text-gray-800"
              >
                Reset to Default
              </button>
            </div>
          </div>
        )}

        {/* Search Bar */}
        <div className="mb-4 flex-shrink-0">
          <SearchBar
            ref={searchInputRef}
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder={`Search ${items.length} items...`}
            darkMode={darkMode}
            onEnter={() => {
              // Expand the first item and blur search
              if (filteredItems.length > 0) {
                itemListRef.current?.toggleExpand();
                setExpandedFromSearch(true);
                searchInputRef.current?.blur();
              }
            }}
          />
        </div>

        {/* View switch + photo scan */}
        <div className="mb-4 flex items-center justify-between gap-2 flex-shrink-0">
          <div className={`inline-flex rounded border overflow-hidden text-sm ${darkMode ? 'border-sepia-700' : 'border-gray-300'}`} role="tablist">
            {(['list', 'tools'] as const).map(mode => (
              <button
                key={mode}
                role="tab"
                aria-selected={viewMode === mode}
                onClick={() => changeViewMode(mode)}
                className={`px-3 py-1.5 ${
                  viewMode === mode
                    ? 'bg-accent text-white'
                    : darkMode ? 'text-sepia-300 hover:bg-sepia-800' : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                {mode === 'list' ? 'All items' : 'Tools'}
              </button>
            ))}
          </div>
          {canEdit && (
            <button
              onClick={() => setShowScan(true)}
              className="px-3 py-1.5 rounded text-sm text-white bg-accent hover:bg-accent-hover"
              title="Photograph a bit case or drawer and catalogue everything in it"
            >
              Scan photo
            </button>
          )}
        </div>

        {viewMode === 'tools' ? (
          <ToolsView
            items={filteredItems}
            darkMode={darkMode}
            canEdit={canEdit}
            onItemChange={handleItemReplaced}
            onEditInList={editInList}
            allItems={items}
            locationSuggestions={locations}
            sublocationSuggestions={sublocations}
            onCreate={handleCreateItem}
            onUpdate={handleUpdateItem}
            onDelete={requestDeleteItem}
          />
        ) : (
        <>
        {/* Item List */}
        <div className={`border rounded shadow-sm overflow-hidden divide-y flex-1 flex flex-col min-h-0 ${darkMode ? 'border-sepia-700 divide-sepia-700' : 'divide-gray-200'}`}>
          {/* Add New Item Section */}
          <div className="flex-shrink-0">
            {canEdit ? (
              <div
                className={`p-4 flex items-center cursor-pointer ${darkMode ? 'bg-sepia-900 hover:bg-sepia-800' : 'bg-white hover:bg-gray-50'}`}
                onClick={() => setIsAddingItem(!isAddingItem)}
              >
                <span className={`font-medium text-accent`}>+ Add New Item</span>
              </div>
            ) : (
              <div className={`p-4 text-sm ${darkMode ? 'bg-sepia-900 text-sepia-400' : 'bg-white text-gray-500'}`}>
                You have view-only access to{' '}
                <span className="font-medium">{activeInventory?.name}</span>. Ask{' '}
                {activeInventory?.owner.name || activeInventory?.owner.email} for edit access to
                make changes.
              </div>
            )}

            {isAddingItem && (
              <div className={`p-3 sm:p-4 ${darkMode ? 'bg-sepia-800' : 'bg-gray-50'}`}>
                <form
                  data-add-item-form
                  onSubmit={handleAddSubmit}
                  className="space-y-3 sm:space-y-4"
                >
                  <input
                    ref={addItemNameRef}
                    name="name"
                    value={newItem.name}
                    onChange={handleAddChange}
                    placeholder="Item Name"
                    className={`w-full p-2 border rounded focus:ring-2 focus:ring-accent focus:border-accent ${darkMode ? 'bg-sepia-900 border-sepia-600 text-sepia-100 placeholder-sepia-500' : ''}`}
                    required
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <input
                      name="quantity"
                      type="number"
                      value={newItem.quantity}
                      onChange={handleAddChange}
                      placeholder="Quantity"
                      className={`w-full p-2 border rounded focus:ring-2 focus:ring-accent focus:border-accent ${darkMode ? 'bg-sepia-900 border-sepia-600 text-sepia-100 placeholder-sepia-500' : ''}`}
                    />
                    <input
                      name="weight"
                      type="number"
                      step="0.01"
                      value={newItem.weight}
                      onChange={handleAddChange}
                      placeholder="Weight"
                      className={`w-full p-2 border rounded focus:ring-2 focus:ring-accent focus:border-accent ${darkMode ? 'bg-sepia-900 border-sepia-600 text-sepia-100 placeholder-sepia-500' : ''}`}
                    />
                    {/* Location pair, sharing a row so the swap control sits
                        between them and the sublocation field can appear
                        directly beneath the location it belongs to. */}
                    <div className="sm:col-span-2 space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <TypeaheadInput
                            name="current_location"
                            value={newItem.current_location}
                            onChange={(value) => setNewItem({ ...newItem, current_location: value })}
                            suggestions={locations}
                            placeholder="Current Location"
                            darkMode={darkMode}
                            submitOnSuggestionSelect={false}
                            onSubmit={submitAddItemForm}
                            onEmptyEnter={submitAddItemForm}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setNewItem({
                              ...newItem,
                              current_location: newItem.intended_location,
                              intended_location: newItem.current_location
                            })
                          }
                          title="Swap current and intended location"
                          aria-label="Swap current and intended location"
                          className={`shrink-0 px-2 py-2 rounded text-accent hover:bg-accent-bg ${
                            darkMode ? 'border border-sepia-600' : 'border border-gray-300'
                          }`}
                        >
                          &#8646;
                        </button>
                        <div className="flex-1 min-w-0">
                          <TypeaheadInput
                            name="intended_location"
                            value={newItem.intended_location}
                            onChange={(value) => setNewItem({ ...newItem, intended_location: value })}
                            suggestions={[...new Set([...locations, ...intendedLocations])]}
                            placeholder="Intended Location"
                            darkMode={darkMode}
                            submitOnSuggestionSelect={false}
                            onSubmit={submitAddItemForm}
                            onEmptyEnter={submitAddItemForm}
                          />
                        </div>
                      </div>
                      {/* Opt-in, so the form doesn't grow a field most items
                          will never use. */}
                      {newItem.current_location.trim() && !showNewItemSublocation ? (
                        <button
                          type="button"
                          onClick={() => {
                            setShowNewItemSublocation(true);
                            setTimeout(() => newItemSublocationRef.current?.focus(), 0);
                          }}
                          className="text-sm text-accent hover:text-accent-hover"
                        >
                          + Add sublocation
                        </button>
                      ) : null}
                      {showNewItemSublocation && (
                        <TypeaheadInput
                          name="sublocation"
                          inputRef={newItemSublocationRef}
                          value={newItem.sublocation}
                          onChange={(value) => setNewItem({ ...newItem, sublocation: value })}
                          suggestions={sublocations}
                          placeholder="Sublocation (e.g. top shelf)"
                          darkMode={darkMode}
                          submitOnSuggestionSelect={false}
                          onSubmit={submitAddItemForm}
                          onEmptyEnter={submitAddItemForm}
                        />
                      )}
                    </div>
                    <TypeaheadInput
                      name="owner"
                      value={newItem.owner}
                      onChange={(value) => setNewItem({ ...newItem, owner: value })}
                      suggestions={owners}
                      placeholder="Owner"
                      darkMode={darkMode}
                      submitOnSuggestionSelect={false}
                      onSubmit={submitAddItemForm}
                      onEmptyEnter={submitAddItemForm}
                    />
                  </div>
                  <select
                    name="status"
                    value={newItem.status}
                    onChange={handleAddChange}
                    className={`w-full p-2 border rounded focus:ring-2 focus:ring-accent focus:border-accent ${darkMode ? 'bg-sepia-900 border-sepia-600 text-sepia-100' : ''}`}
                  >
                    <option value="Keep">Keep</option>
                    <option value="Sell">Sell</option>
                    <option value="Discard">Discard</option>
                  </select>
                  <input
                    name="location_notes"
                    value={newItem.location_notes}
                    onChange={handleAddChange}
                    placeholder="Location notes (how to find it once you're there)"
                    className={`w-full p-2 border rounded focus:ring-2 focus:ring-accent focus:border-accent ${darkMode ? 'bg-sepia-900 border-sepia-600 text-sepia-100 placeholder-sepia-500' : ''}`}
                  />
                  <input
                    name="notes"
                    value={newItem.notes}
                    onChange={handleAddChange}
                    placeholder="Notes"
                    className={`w-full p-2 border rounded focus:ring-2 focus:ring-accent focus:border-accent ${darkMode ? 'bg-sepia-900 border-sepia-600 text-sepia-100 placeholder-sepia-500' : ''}`}
                  />
                  {/* Tags input */}
                  <div>
                    <div className="flex gap-2 mb-2">
                      <div className="flex-1">
                        <TypeaheadInput
                          value={newItemTagInput}
                          onChange={setNewItemTagInput}
                          suggestions={allTags.filter(t => !newItem.tags.includes(t))}
                          placeholder="Add tags (press Enter)"
                          darkMode={darkMode}
                          onSubmit={addNewItemTag}
                          onEmptyEnter={submitAddItemForm}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={addNewItemTag}
                        className={`px-3 py-2 rounded text-sm ${darkMode ? 'bg-sepia-700 text-sepia-200 hover:bg-sepia-600' : 'bg-gray-200 hover:bg-gray-300'}`}
                      >
                        Add
                      </button>
                    </div>
                    {newItem.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {newItem.tags.map(tag => (
                          <span
                            key={tag}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-sm bg-accent-bg text-accent-strong`}
                          >
                            {tag}
                            <button
                              type="button"
                              onClick={() => removeNewItemTag(tag)}
                              className={`font-bold text-accent hover:text-accent-hover`}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" className={`flex-1 p-2 rounded text-white bg-accent hover:bg-accent-hover`}>
                      Add Item
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddingItem(false)}
                      className={`p-2 ${darkMode ? 'text-sepia-400 hover:text-sepia-200' : 'text-gray-600 hover:text-gray-800'}`}
                    >
                      Cancel
                    </button>
                  </div>
                  <p className={`hidden sm:block text-xs text-center ${darkMode ? 'text-sepia-500' : 'text-gray-400'}`}>
                    <kbd className={`px-1 py-0.5 rounded ${darkMode ? 'bg-sepia-700 text-sepia-300' : 'bg-gray-200 text-gray-600'}`}>Esc</kbd> to exit field, then <kbd className={`px-1 py-0.5 rounded ${darkMode ? 'bg-sepia-700 text-sepia-300' : 'bg-gray-200 text-gray-600'}`}>a</kbd> to hide (keeps data) or <kbd className={`px-1 py-0.5 rounded ${darkMode ? 'bg-sepia-700 text-sepia-300' : 'bg-gray-200 text-gray-600'}`}>c</kbd> to clear
                  </p>
                </form>
              </div>
            )}
          </div>

          {/* Column Headers - outside scroll container with scrollbar offset, hidden on mobile */}
          <div
            className={`p-2 border-b hidden sm:flex justify-between items-center ${darkMode ? 'bg-sepia-800 border-sepia-700' : 'bg-gray-100'}`}
            style={{ paddingRight: scrollbarWidth > 0 ? `calc(0.5rem + ${scrollbarWidth}px)` : undefined }}
          >
            <div
              className="grid gap-4 flex-1 min-w-0"
              style={{
                gridTemplateColumns: `2fr ${visibleColumns.map(() => '1fr').join(' ')}`
              }}
            >
              {/* Name header (always first, wider, not draggable) */}
              <div className="flex items-center">
                <button
                  onClick={() => handleSort('name')}
                  className={`text-xs font-semibold uppercase text-left flex items-center gap-1 truncate ${
                    sortField === 'name'
                      ? 'text-accent'
                      : darkMode ? 'text-sepia-400 hover:text-sepia-200' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  Name
                  {sortField === 'name' && (
                    <span>{sortDirection === 'asc' ? '▲' : '▼'}</span>
                  )}
                </button>
              </div>
              {/* Other column headers */}
              {visibleColumns.map(colKey => {
                const col = allColumns.find(c => c.key === colKey);
                return (
                  <div
                    key={colKey}
                    draggable
                    onDragStart={() => handleDragStart(colKey)}
                    onDragOver={(e) => handleDragOver(e, colKey)}
                    onDragEnd={handleDragEnd}
                    className={`flex items-center cursor-move ${draggedColumn === colKey ? 'opacity-50' : ''}`}
                  >
                    <button
                      onClick={() => handleSort(colKey)}
                      className={`text-xs font-semibold uppercase text-left flex items-center gap-1 truncate ${
                        sortField === colKey
                          ? 'text-accent'
                          : darkMode ? 'text-sepia-400 hover:text-sepia-200' : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >
                      {col?.label || colKey}
                      {sortField === colKey && (
                        <span>{sortDirection === 'asc' ? '▲' : '▼'}</span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
            {/* Spacer matching the row action column, so headers line up with
                the cells beneath them whether or not a row is expanded. */}
            <div className="flex-shrink-0" style={{ width: canEdit ? ROW_ACTIONS_WIDTH : 0 }} />
          </div>

          {/* Scrollable Item List */}
          <div ref={scrollContainerRef} className="flex-1 overflow-y-auto min-h-0">
            {/* Item List */}
            <div className={`divide-y ${darkMode ? 'divide-sepia-800' : 'divide-gray-100'}`}>
              <ItemList
              ref={itemListRef}
              items={filteredItems}
              selectedIndex={selectedIndex}
              selectedIds={selectedIds}
              visibleColumns={visibleColumns}
              customFields={customFields}
              isAddingItem={isAddingItem}
              darkMode={darkMode}
              canEdit={canEdit}
              locationSuggestions={[...new Set([...locations, ...intendedLocations])]}
              sublocationSuggestions={sublocations}
              ownerSuggestions={owners}
              tagSuggestions={allTags}
              onDelete={requestDeleteItem}
              onUpdate={handleUpdateItem}
              onToggleSelect={handleToggleSelect}
              onItemChange={handleItemReplaced}
            />
            </div>
          </div>
        </div>
        </>
        )}

        {/* Selection indicator */}
        {selectedIds.size > 0 && (
          <div className={`mt-4 p-3 rounded flex justify-between items-center flex-shrink-0 ${darkMode ? 'bg-sepia-800 border border-sepia-600' : 'bg-green-50 border border-green-200'}`}>
            <span className={darkMode ? 'text-sepia-200' : 'text-green-700'}>
              {selectedIds.size} item{selectedIds.size !== 1 ? 's' : ''} selected
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setShowBulkEdit(true)}
                className={`px-3 py-1 rounded text-sm ${darkMode ? 'bg-sepia-600 text-sepia-100 hover:bg-sepia-500' : 'bg-green-500 text-white hover:bg-green-600'}`}
              >
                Edit Selected
              </button>
              <button
                onClick={requestDeleteSelected}
                className="px-3 py-1 rounded text-sm bg-red-600 text-white hover:bg-red-700"
              >
                Delete Selected
              </button>
              {!filteredItems.every(item => selectedIds.has(item.id)) && (
                <button
                  onClick={() => {
                    setSelectedIds(new Set(filteredItems.map(item => item.id)));
                    setSelectionAnchor(0);
                  }}
                  className={`px-3 py-1 text-sm ${darkMode ? 'text-sepia-300 hover:text-sepia-100' : 'text-gray-600 hover:text-gray-800'}`}
                >
                  Select All ({filteredItems.length})
                </button>
              )}
              <button
                onClick={() => {
                  setSelectedIds(new Set());
                  setSelectionAnchor(null);
                }}
                className={`px-3 py-1 text-sm ${darkMode ? 'text-sepia-400 hover:text-sepia-200' : 'text-gray-600 hover:text-gray-800'}`}
              >
                Clear Selection
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bulk Edit Modal */}
      {showBulkEdit && (
        <BulkEditModal
          selectedCount={selectedIds.size}
          onClose={() => setShowBulkEdit(false)}
          onApply={handleBulkEdit}
        />
      )}

      {/* Sharing & members */}
      {shareModalMode && (
        <ShareInventoryModal
          inventory={activeInventory}
          currentUserId={user.id}
          darkMode={darkMode}
          initialMode={shareModalMode}
          onClose={() => setShareModalMode(null)}
          onChanged={(select) => loadInventories(select)}
        />
      )}

      {/* Recycle Bin */}
      {showRecycleBin && (
        <RecycleBinModal
          darkMode={darkMode}
          onClose={() => setShowRecycleBin(false)}
          onRestored={fetchItems}
          onConfirmPurge={(count, purge) =>
            setConfirmModal({
              title: 'Empty Recycle Bin',
              message: `Permanently delete ${count} item${count === 1 ? '' : 's'}? This one really cannot be undone.`,
              confirmText: 'Delete permanently',
              confirmStyle: 'danger',
              onConfirm: () => {
                purge();
                setConfirmModal(null);
              }
            })
          }
        />
      )}

      {/* Undo popup for deletes */}
      {toast && (
        <Toast
          message={toast.message}
          onUndo={toast.onUndo}
          darkMode={darkMode}
          onDismiss={() => setToast(null)}
        />
      )}

      {/* Help Modal */}
      {showScan && (
        <ScanPhotoModal
          existingItems={items}
          locationSuggestions={locations}
          sublocationSuggestions={sublocations}
          darkMode={darkMode}
          onClose={() => setShowScan(false)}
          onSaved={handleScanSaved}
        />
      )}

      {showHelp && (
        <HelpModal onClose={() => setShowHelp(false)} darkMode={darkMode} />
      )}

      {/* Custom Fields Modal */}
      {showCustomFields && (
        <CustomFieldsModal
          customFields={customFields}
          onAdd={addCustomField}
          onDelete={deleteCustomField}
          onClose={() => setShowCustomFields(false)}
        />
      )}

      {/* Confirm Modal */}
      {confirmModal && (
        <ConfirmModal
          title={confirmModal.title}
          message={confirmModal.message}
          confirmText={confirmModal.confirmText}
          confirmStyle={confirmModal.confirmStyle}
          darkMode={darkMode}
          onConfirm={confirmModal.onConfirm}
          onCancel={() => setConfirmModal(null)}
        />
      )}

      {/* Import Progress Modal */}
      {importProgress && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-sepia-900 rounded-lg shadow-xl max-w-sm w-full mx-4 p-6">
            <p className="text-gray-700 dark:text-sepia-200 mb-3 text-center">
              {importProgress.label}… ({importProgress.completed} / {importProgress.total})
            </p>
            <div className="w-full bg-gray-200 dark:bg-sepia-800 rounded-full h-2.5 overflow-hidden">
              <div
                className="bg-accent h-2.5 rounded-full transition-all duration-150"
                style={{
                  width: `${importProgress.total > 0 ? Math.min(100, Math.round((importProgress.completed / importProgress.total) * 100)) : 100}%`
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Import Mode Modal */}
      {pendingImportFile && !confirmModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
            <div className="p-4 border-b">
              <h2 className="text-lg font-semibold">Import CSV</h2>
            </div>
            <div className="p-4 space-y-4">
              <p className="text-gray-600">
                How would you like to import "{pendingImportFile.name}"?
              </p>
              <div className="space-y-2">
                <button
                  onClick={() => handleImportModeSelect('add')}
                  className="w-full p-3 text-left border rounded hover:bg-gray-50 flex justify-between items-center"
                >
                  <div>
                    <div className="font-medium">Add to existing items</div>
                    <div className="text-sm text-gray-500">Import as new items alongside your current {items.length} items</div>
                  </div>
                </button>
                <button
                  onClick={() => handleImportModeSelect('replace')}
                  className="w-full p-3 text-left border border-red-200 rounded hover:bg-red-50 flex justify-between items-center"
                >
                  <div>
                    <div className="font-medium text-red-600">Replace all items</div>
                    <div className="text-sm text-gray-500">Delete all existing items and import only the CSV data</div>
                  </div>
                </button>
              </div>
            </div>
            <div className="p-4 border-t bg-gray-50">
              <button
                onClick={() => setPendingImportFile(null)}
                className="w-full p-2 text-gray-600 hover:text-gray-800"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Add Mode Modal (duplicate handling) */}
      {importAddModeInfo && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 max-h-[90vh] flex flex-col">
            <div className="p-4 border-b flex-shrink-0">
              <h2 className="text-lg font-semibold">Handle Duplicates</h2>
            </div>
            <div className="p-4 space-y-4 overflow-y-auto flex-1">
              <p className="text-gray-600">
                Found {importAddModeInfo.totalCount} items to import.
                {importAddModeInfo.duplicateCount > 0 ? (
                  <span className="block mt-1 text-amber-600">
                    {importAddModeInfo.duplicateCount} item{importAddModeInfo.duplicateCount !== 1 ? 's have' : ' has'} the same name as existing items.
                  </span>
                ) : (
                  <span className="block mt-1 text-green-600">
                    No duplicates found.
                  </span>
                )}
              </p>
              <div className="space-y-2">
                <button
                  onClick={() => handleAddModeSelect(false)}
                  className="w-full p-3 text-left border rounded hover:bg-gray-50"
                >
                  <div className="font-medium">Add all items</div>
                  <div className="text-sm text-gray-500">
                    Import all {importAddModeInfo.totalCount} items, even if names match existing items
                  </div>
                </button>
                <button
                  onClick={() => handleAddModeSelect(true)}
                  className={`w-full p-3 text-left border rounded hover:bg-gray-50 ${
                    importAddModeInfo.duplicateCount === 0 ? 'opacity-50' : ''
                  }`}
                >
                  <div className="font-medium">Skip duplicates</div>
                  <div className="text-sm text-gray-500">
                    {importAddModeInfo.duplicateCount > 0 ? (
                      <>Import only {importAddModeInfo.totalCount - importAddModeInfo.duplicateCount} new items, skip {importAddModeInfo.duplicateCount} with matching names</>
                    ) : (
                      <>All items are new, nothing to skip</>
                    )}
                  </div>
                </button>
              </div>

              {/* Toggleable item lists */}
              <div className="space-y-2 pt-2 border-t">
                {/* Duplicates list */}
                <div>
                  <button
                    onClick={() => setShowDuplicatesList(!showDuplicatesList)}
                    className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-800"
                    disabled={importAddModeInfo.duplicateCount === 0}
                  >
                    <span className={`transform transition-transform ${showDuplicatesList ? 'rotate-90' : ''}`}>
                      ▶
                    </span>
                    <span className={importAddModeInfo.duplicateCount === 0 ? 'text-gray-400' : ''}>
                      Matching/duplicate items ({importAddModeInfo.duplicateCount})
                    </span>
                  </button>
                  {showDuplicatesList && importAddModeInfo.duplicateCount > 0 && (
                    <div className="mt-2 ml-5 p-2 bg-amber-50 border border-amber-200 rounded max-h-32 overflow-y-auto">
                      <ul className="text-sm text-gray-700 space-y-1">
                        {importAddModeInfo.duplicateNames.map((name, idx) => (
                          <li key={idx} className="truncate">{name}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* New items list */}
                <div>
                  <button
                    onClick={() => setShowNewItemsList(!showNewItemsList)}
                    className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-800"
                    disabled={importAddModeInfo.newNames.length === 0}
                  >
                    <span className={`transform transition-transform ${showNewItemsList ? 'rotate-90' : ''}`}>
                      ▶
                    </span>
                    <span className={importAddModeInfo.newNames.length === 0 ? 'text-gray-400' : ''}>
                      New items to import ({importAddModeInfo.newNames.length})
                    </span>
                  </button>
                  {showNewItemsList && importAddModeInfo.newNames.length > 0 && (
                    <div className="mt-2 ml-5 p-2 bg-green-50 border border-green-200 rounded max-h-32 overflow-y-auto">
                      <ul className="text-sm text-gray-700 space-y-1">
                        {importAddModeInfo.newNames.map((name, idx) => (
                          <li key={idx} className="truncate">{name}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="p-4 border-t bg-gray-50 flex-shrink-0">
              <button
                onClick={() => setImportAddModeInfo(null)}
                className="w-full p-2 text-gray-600 hover:text-gray-800"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

}