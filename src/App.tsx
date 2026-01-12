import React, { useState, useEffect } from 'react';
import { SearchBar } from './components/SearchBar';
import { ItemList } from './components/ItemList';
import { api, Item } from './services/api';

export default function App() {
  const [items, setItems] = useState<Item[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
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
    category: '',
    current_location: '',
    intended_location: '',
    owner: '',
    status: 'Keep',
    notes: ''
  });
  const [isFiltersVisible, setIsFiltersVisible] = useState(false);


  // Get unique values for filter dropdowns
  const categories = [...new Set(items.map(item => item.category).filter(Boolean))];
  // const tags = [...new Set(items.flatMap(item => item.tags || []))]; // TODO: Add tag filter UI
  const locations = [...new Set(items.map(item => item.current_location).filter(Boolean))];
  // const owners = [...new Set(items.map(item => item.owner).filter(Boolean))]; // TODO: Add owner filter UI
  // const intendedLocations = [...new Set(items.map(item => item.intended_location).filter(Boolean))]; // TODO: Add intended location filter UI
  const statuses = ['Keep', 'Sell', 'Discard'];

    useEffect(() => {
    fetchItems();
  }, []);
  
  useEffect(() => {
    let filtered = items;
    
    if (selectedCategory) filtered = filtered.filter(item => item.category === selectedCategory);
    if (selectedTag) filtered = filtered.filter(item => item.tags?.includes(selectedTag));
    if (selectedLocation) filtered = filtered.filter(item => item.current_location === selectedLocation);
    if (selectedOwner) filtered = filtered.filter(item => item.owner === selectedOwner);
    if (selectedIntendedLocation) filtered = filtered.filter(item => item.intended_location === selectedIntendedLocation);
    if (selectedStatus) filtered = filtered.filter(item => item.status === selectedStatus);
    
    if (searchQuery) {
      filtered = filtered.filter(item =>
        item.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    
    setFilteredItems(filtered);
  }, [searchQuery, items, selectedCategory, selectedTag, selectedLocation, selectedOwner, selectedIntendedLocation, selectedStatus]);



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
    try {
      const createdItem = await api.createItem(itemData);
      setItems([createdItem, ...items]);
    } catch (error) {
      console.error('Error adding item:', error);
    }
  };

  const handleDeleteItem = async (id: number) => {
    try {
      await api.deleteItem(id);
      setItems(items.filter(item => item.id !== id));
    } catch (error) {
      console.error('Error deleting item:', error);
    }
  };

  const handleUpdateItem = async (updatedItem: Item) => {
    try {
      const updated = await api.updateItem(updatedItem.id, updatedItem);
      setItems(items.map(item => item.id === updated.id ? updated : item));
    } catch (error) {
      console.error('Error updating item:', error);
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const itemToAdd = {
      ...newItem,
      quantity: newItem.quantity ? Number(newItem.quantity) : undefined,
      weight: newItem.weight ? Number(newItem.weight) : undefined
    };
    await handleAddItem(itemToAdd);
    setIsAddingItem(false);
    setNewItem({
      name: '',
      quantity: '',
      weight: '',
      category: '',
      current_location: '',
      intended_location: '',
      owner: '',
      status: 'Keep',
      notes: ''
    });
  };

  const handleAddChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setNewItem({ ...newItem, [e.target.name]: e.target.value });
  };

  if (loading) return <div className="text-center p-4">Loading...</div>;
  if (error) return <div className="text-center text-red-500 p-4">{error}</div>;

  return (
    <div className="min-h-screen bg-white text-gray-800 p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header Section */}
        <div className="mb-4 flex justify-between items-center">
          <div className="font-medium">
            Total Items: {items.length}
          </div>
          <button
            onClick={() => setIsFiltersVisible(!isFiltersVisible)}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-800"
          >
            <span>Filters</span>
            {/* Show number of active filters if any */}
            {(selectedCategory || selectedTag || selectedLocation || selectedOwner || selectedIntendedLocation || selectedStatus) && (
              <span className="bg-blue-500 text-white px-2 py-0.5 rounded-full text-sm">
                {[selectedCategory, selectedTag, selectedLocation, selectedOwner, selectedIntendedLocation, selectedStatus]
                  .filter(Boolean).length}
              </span>
            )}
          </button>
        </div>

        {/* Collapsible Filters */}
        {isFiltersVisible && (
          <div className="mb-4 p-4 border rounded-lg shadow-sm space-y-4 bg-gray-50">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">Category</label>
                <select 
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
                >
                  <option value="">All Categories</option>
                  {categories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">Location</label>
                <select 
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                  className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
                >
                  <option value="">All Locations</option>
                  {locations.map(loc => (
                    <option key={loc} value={loc}>{loc}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">Status</label>
                <select 
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
                >
                  <option value="">All Statuses</option>
                  {statuses.map(status => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </div>
            </div>
            {/* Reset Filters Button */}
            <div className="flex justify-end">
              <button
                onClick={() => {
                  setSelectedCategory('');
                  setSelectedTag('');
                  setSelectedLocation('');
                  setSelectedOwner('');
                  setSelectedIntendedLocation('');
                  setSelectedStatus('');
                }}
                className="text-sm text-gray-600 hover:text-gray-800"
              >
                Reset Filters
              </button>
            </div>
          </div>
        )}

        {/* Search Bar */}
        <div className="mb-4">
          <SearchBar value={searchQuery} onChange={setSearchQuery} />
        </div>

        {/* Item List */}
        <div className="border rounded shadow-sm overflow-hidden divide-y divide-gray-200">
          {/* Add New Item Section */}
          <div>
            <div 
              className="p-4 bg-white hover:bg-gray-50 flex items-center cursor-pointer"
              onClick={() => setIsAddingItem(!isAddingItem)}
            >
              <span className="text-blue-500 font-medium">+ Add New Item</span>
            </div>

            {isAddingItem && (
              <div className="p-4 bg-gray-50">
                <form onSubmit={handleAddSubmit} className="space-y-4">
                  <input
                    name="name"
                    value={newItem.name}
                    onChange={handleAddChange}
                    placeholder="Item Name"
                    className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <input
                      name="quantity"
                      type="number"
                      value={newItem.quantity}
                      onChange={handleAddChange}
                      placeholder="Quantity"
                      className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <input
                      name="weight"
                      type="number"
                      step="0.01"
                      value={newItem.weight}
                      onChange={handleAddChange}
                      placeholder="Weight"
                      className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <input
                      name="category"
                      value={newItem.category}
                      onChange={handleAddChange}
                      placeholder="Category"
                      className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <input
                      name="current_location"
                      value={newItem.current_location}
                      onChange={handleAddChange}
                      placeholder="Current Location"
                      className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <input
                      name="intended_location"
                      value={newItem.intended_location}
                      onChange={handleAddChange}
                      placeholder="Intended Location"
                      className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <input
                      name="owner"
                      value={newItem.owner}
                      onChange={handleAddChange}
                      placeholder="Owner"
                      className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <select
                    name="status"
                    value={newItem.status}
                    onChange={handleAddChange}
                    className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="Keep">Keep</option>
                    <option value="Sell">Sell</option>
                    <option value="Discard">Discard</option>
                  </select>
                  <input
                    name="notes"
                    value={newItem.notes}
                    onChange={handleAddChange}
                    placeholder="Notes"
                    className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                  <div className="flex gap-2">
                    <button type="submit" className="flex-1 p-2 bg-blue-500 hover:bg-blue-600 text-white rounded">
                      Add Item
                    </button>
                    <button 
                      type="button" 
                      onClick={() => setIsAddingItem(false)}
                      className="p-2 text-gray-600 hover:text-gray-800"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>

          <ItemList items={filteredItems} onDelete={handleDeleteItem} onUpdate={handleUpdateItem} />
        </div>
      </div>
    </div>
  );

}