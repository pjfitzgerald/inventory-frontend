// src/App.jsx
import React, { useState, useEffect } from 'react';
import { SearchBar } from './components/SearchBar';
import { ItemList } from './components/ItemList';

export default function App() {
  const [items, setItems] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredItems, setFilteredItems] = useState([]);

  useEffect(() => {
    fetchItems();
  }, []);

  useEffect(() => {
    if (searchQuery) {
      const filtered = items.filter(item => 
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.category?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.current_location?.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredItems(filtered);
    } else {
      setFilteredItems(items);
    }
  }, [searchQuery, items]);

  const fetchItems = async () => {
    try {
      const response = await fetch('http://localhost:3000/api/v1/items');
      const data = await response.json();
      setItems(data);
    } catch (error) {
      console.error('Error fetching items:', error);
    }
  };

  return (
    <div className="min-h-screen bg-black bg-opacity-50 text-white p-4">
      <SearchBar value={searchQuery} onChange={setSearchQuery} />
      <ItemList items={filteredItems} />
    </div>
  );
}


