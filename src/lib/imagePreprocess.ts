import type { SourceImage } from '../types/primitive';

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode the selected image.'));
    img.src = src;
  });
}

export function computeWorkingDimensions(
  originalWidth: number,
  originalHeight: number,
  maxEdge: number
): { width: number; height: number } {
  const longest = Math.max(originalWidth, originalHeight);
  if (longest <= maxEdge) {
    return { width: Math.max(1, originalWidth), height: Math.max(1, originalHeight) };
  }
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(originalWidth * scale)),
    height: Math.max(1, Math.round(originalHeight * scale)),
  };
}

/**
 * Loads an image from a File/Blob or URL, keeps a browser-friendly preview URL,
 * and pre-resizes pixel data to workingSize via Canvas to keep WASM memory low.
 */
export async function preprocessImageSource(
  input: File | { url: string; name: string },
  workingSize: number
): Promise<SourceImage> {
  let objectUrl: string | null = null;
  let previewUrl: string;
  let name: string;

  if (input instanceof File) {
    objectUrl = URL.createObjectURL(input);
    previewUrl = objectUrl;
    name = input.name.replace(/\.[^.]+$/, '') || 'image';
  } else {
    previewUrl = input.url;
    name = input.name;
  }

  try {
    const img = await loadImageElement(previewUrl);
    const originalWidth = img.naturalWidth || img.width;
    const originalHeight = img.naturalHeight || img.height;

    const { width: workingWidth, height: workingHeight } = computeWorkingDimensions(
      originalWidth,
      originalHeight,
      workingSize
    );

    const canvas = document.createElement('canvas');
    canvas.width = workingWidth;
    canvas.height = workingHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable in this browser.');
    }

    // Fill solid white behind transparent PNGs so average color & blending stay clean.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, workingWidth, workingHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, workingWidth, workingHeight);

    const imageData = ctx.getImageData(0, 0, workingWidth, workingHeight);

    return {
      name,
      previewUrl,
      originalWidth,
      originalHeight,
      workingWidth,
      workingHeight,
      rgba: imageData.data,
    };
  } catch (err) {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
    throw err;
  }
}

/**
 * Re-extracts RGBA pixels at a new workingSize from an existing loaded previewUrl.
 */
export async function resizeExistingSource(
  source: SourceImage,
  workingSize: number
): Promise<SourceImage> {
  const img = await loadImageElement(source.previewUrl);
  const { width: workingWidth, height: workingHeight } = computeWorkingDimensions(
    source.originalWidth,
    source.originalHeight,
    workingSize
  );

  const canvas = document.createElement('canvas');
  canvas.width = workingWidth;
  canvas.height = workingHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable in this browser.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, workingWidth, workingHeight);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, workingWidth, workingHeight);

  return {
    ...source,
    workingWidth,
    workingHeight,
    rgba: ctx.getImageData(0, 0, workingWidth, workingHeight).data,
  };
}
