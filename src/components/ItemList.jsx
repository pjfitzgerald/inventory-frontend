// src/components/ItemList.jsx
export function ItemList({ items }) {
  return (
    <div className="space-y-2">
      {items.map((item) => (
        <div 
          key={item.id}
          className="p-4 rounded bg-gray-800 hover:bg-gray-700"
        >
          <h3 className="font-bold">{item.name}</h3>
          <p className="text-gray-400">
            Location: {item.current_location}
            {item.category && ` • Category: ${item.category}`}
          </p>
        </div>
      ))}
    </div>
  );
}