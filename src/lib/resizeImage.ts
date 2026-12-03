// Shrinks a photo in the browser before upload: longest side 1600px, JPEG.
// A phone photo goes from 3-8 MB to a few hundred KB, which keeps uploads
// fast on mobile data and means the server never needs an image library.
// If the browser can't decode the file (HEIC outside Safari, say), the
// original is sent unchanged and the server decides.
const MAX_SIDE = 1600;
const QUALITY = 0.85;

export interface PreparedPhoto {
  blob: Blob;
  filename: string;
}

export async function resizeImage(file: File): Promise<PreparedPhoto> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return { blob: file, filename: file.name || 'photo' };
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    return { blob: file, filename: file.name || 'photo' };
  }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
  if (!blob) return { blob: file, filename: file.name || 'photo' };

  const base = (file.name || 'photo').replace(/\.[^.]+$/, '');
  return { blob, filename: `${base}.jpg` };
}
