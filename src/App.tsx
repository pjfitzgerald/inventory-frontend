import React, { useState, useEffect } from 'react';
import { SearchBar } from './components/SearchBar';
import { ItemList } from './components/ItemList';
import { api } from './services/api';
import { AddItemModal } from './components/AddItemModal';


export default function App() {
  const [items, setItems] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [selectedOwner, setSelectedOwner] = useState('');
  const [selectedIntendedLocation, setSelectedIntendedLocation] = useState('');
  const [selectedStatus, setSelectedStatus] = useState(''); // for sell/discard
  const [filteredItems, setFilteredItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);


  // Get unique categories from items
  const categories = [...new Set(items.map(item => item.category).filter(Boolean))];
  const tags = [...new Set(items.flatMap(item => item.tags || []))];
  const locations = [...new Set(items.map(item => item.current_location).filter(Boolean))];
  const owners = [...new Set(items.map(item => item.owner).filter(Boolean))];
  const intendedLocations = [...new Set(items.map(item => item.intended_location).filter(Boolean))];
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

  const handleAddItem = async (itemData) => {
    try {
      const newItem = await api.createItem(itemData);
      setItems([newItem, ...items]);
    } catch (error) {
      console.error('Error adding item:', error);
    }
  };

  const handleDeleteItem = async (id) => {
    try {
      await api.deleteItem(id);
      setItems(items.filter(item => item.id !== id));
    } catch (error) {
      console.error('Error deleting item:', error);
      // Handle error (show notification, etc.)
    }
  };

  const handleUpdateItem = async (updatedItem) => {
    try {
      const updated = await api.updateItem(updatedItem.id, updatedItem);
      setItems(items.map(item => item.id === updated.id ? updated : item));
    } catch (error) {
      console.error('Error updating item:', error);
    }
  };


  if (loading) return <div className="text-center p-4">Loading...</div>;
  if (error) return <div className="text-center text-red-500 p-4">{error}</div>;

  return (
    <div className="min-h-screen bg-white text-gray-800 p-4">
      <div className="max-w-4xl mx-auto">
        {/* Stats and Filters Container */}
        <div className="mb-4">
          {/* Stats */}
          <div className="mb-4 p-3 bg-white border rounded shadow-sm">
            <span className="font-medium">Total Items: {items.length}</span>
          </div>
          
          {/* Filters Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-4">
            {[
              { value: selectedCategory, setter: setSelectedCategory, options: categories, label: "Category" },
              { value: selectedTag, setter: setSelectedTag, options: tags, label: "Tag" },
              { value: selectedLocation, setter: setSelectedLocation, options: locations, label: "Location" },
              { value: selectedOwner, setter: setSelectedOwner, options: owners, label: "Owner" },
              { value: selectedIntendedLocation, setter: setSelectedIntendedLocation, options: intendedLocations, label: "Intended Location" },
              { value: selectedStatus, setter: setSelectedStatus, options: statuses, label: "Status" }
            ].map(filter => (
              <select 
                key={filter.label}
                value={filter.value}
                onChange={(e) => filter.setter(e.target.value)}
                className="p-3 bg-white border rounded shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              >
                <option value="">{filter.label}</option>
                {filter.options.map(option => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            ))}
          </div>

          <SearchBar value={searchQuery} onChange={setSearchQuery} />
        </div>

        {/* Item List with Add Item Button */}
        <div className="border rounded shadow-sm overflow-hidden divide-y divide-gray-200">
          <div 
            onClick={() => setShowAddModal(true)}
            className="p-4 bg-white hover:bg-gray-50 flex items-center cursor-pointer"
          >
            <span className="text-blue-500 font-medium">+ Add New Item</span>
          </div>
          <ItemList items={filteredItems} onDelete={handleDeleteItem} onUpdate={handleUpdateItem} />
        </div>

        {showAddModal && (
          <AddItemModal
            onClose={() => setShowAddModal(false)}
            onAdd={handleAddItem}
            categories={categories}
            locations={locations}
            owners={owners}
          />
        )}
      </div>
    </div>
  );

}