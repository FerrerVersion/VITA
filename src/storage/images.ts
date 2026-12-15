/** Compresión y miniaturas de imágenes en el navegador mediante canvas. */

async function loadBitmap(blob: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(blob, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    } catch {
      /* continúa con <img> */
    }
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e);
    };
    img.src = url;
  });
}

async function renderTo(source: ImageBitmap | HTMLImageElement, maxSide: number, type: string, quality: number): Promise<{ blob: Blob; width: number; height: number }> {
  const w = 'naturalWidth' in source ? source.naturalWidth : source.width;
  const h = 'naturalHeight' in source ? source.naturalHeight : source.height;
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const width = Math.max(1, Math.round(w * scale));
  const height = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas no disponible');
  ctx.drawImage(source, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, type, quality));
  if (!blob) throw new Error('No se pudo procesar la imagen');
  return { blob, width, height };
}

export interface ProcessedImage {
  blob: Blob;
  thumb: Blob;
  width: number;
  height: number;
}

const COMPRESSIBLE = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/bmp'];

export function isCompressibleImage(type: string) {
  return COMPRESSIBLE.includes(type);
}

/**
 * Reduce fotografías grandes (máx. 2048 px, JPEG/WebP) y genera una miniatura de 480 px.
 * Las imágenes pequeñas se conservan tal cual.
 */
export async function processImage(file: Blob): Promise<ProcessedImage> {
  const bitmap = await loadBitmap(file);
  const outType = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
  const full = await renderTo(bitmap, 2048, outType, 0.86);
  const thumb = await renderTo(bitmap, 480, 'image/webp', 0.78);
  const keepOriginal = file.size <= full.blob.size;
  if ('close' in bitmap) bitmap.close();
  return { blob: keepOriginal ? file : full.blob, thumb: thumb.blob, width: full.width, height: full.height };
}
