import React, { useRef, useState } from 'react';
import { api, Item, photoUrl } from '../services/api';
import { resizeImage } from '../lib/resizeImage';

interface PhotoStripProps {
  item: Item;
  canEdit: boolean;
  darkMode: boolean;
  size?: 'sm' | 'lg';
  // Called with the item as the server returns it after a photo change.
  onChange: (item: Item) => void;
}

// An item's photos as thumbnails, each opening full size in a new tab, plus
// "Add photo" (camera on phones) and a remove button for editors. Removing a
// photo shared with other items (one scan photo) only detaches it here.
export const PhotoStrip: React.FC<PhotoStripProps> = ({ item, canEdit, darkMode, size = 'sm', onChange }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const photos = item.photos || [];
  const thumb = size === 'lg' ? 'h-40 w-40' : 'h-20 w-20';

  if (!canEdit && photos.length === 0) return null;

  const run = async (action: () => Promise<Item>) => {
    setBusy(true);
    setError(null);
    try {
      onChange(await action());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files) return;
    for (const file of Array.from(files)) {
      await run(async () => {
        const { blob, filename } = await resizeImage(file);
        return api.uploadPhoto(item.id, blob, filename);
      });
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div onClick={e => e.stopPropagation()}>
      <div className="flex flex-wrap gap-2 items-center">
        {photos.map(photo => (
          <div key={photo.id} className={`relative ${thumb} group`}>
            <a href={photoUrl(photo.url)} target="_blank" rel="noreferrer" title={photo.filename}>
              <img
                src={photoUrl(photo.url)}
                alt={item.name}
                loading="lazy"
                className={`${thumb} object-cover rounded border ${darkMode ? 'border-sepia-700' : 'border-gray-200'}`}
              />
            </a>
            {canEdit && (
              <button
                type="button"
                disabled={busy}
                onClick={() => run(() => api.removePhoto(item.id, photo.id))}
                title="Remove this photo from the item"
                aria-label="Remove photo"
                className="absolute top-1 right-1 h-6 w-6 rounded-full bg-black/60 text-white text-sm leading-none opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
              >
                &times;
              </button>
            )}
          </div>
        ))}
        {canEdit && (
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className={`${thumb} rounded border border-dashed text-sm flex items-center justify-center text-center px-1 ${
              darkMode ? 'border-sepia-600 text-sepia-400 hover:text-sepia-200' : 'border-gray-300 text-gray-500 hover:text-gray-700'
            }`}
          >
            {busy ? 'Saving…' : '+ Photo'}
          </button>
        )}
      </div>
      {error && <p className="text-sm text-red-600 mt-1">{error}</p>}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={e => handleFiles(e.target.files)}
      />
    </div>
  );
};
