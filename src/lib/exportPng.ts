import type { ArtworkResult } from '../types/primitive';
import { renderArtworkToCanvas } from './shapeCanvas';
import { triggerBlobDownload } from './exportSvg';

export function computeScaledDimensions(
  originalWidth: number,
  originalHeight: number,
  maxEdge: number
): { width: number; height: number } {
  const longest = Math.max(originalWidth, originalHeight);
  if (longest <= 0) return { width: maxEdge, height: maxEdge };
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(originalWidth * scale)),
    height: Math.max(1, Math.round(originalHeight * scale)),
  };
}

export async function downloadPng(
  artwork: ArtworkResult,
  baseName: string,
  targetWidth: number,
  targetHeight: number
): Promise<void> {
  const outWidth = Math.max(1, Math.round(targetWidth));
  const outHeight = Math.max(1, Math.round(targetHeight));

  const canvas = document.createElement('canvas');
  canvas.width = outWidth;
  canvas.height = outHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire Canvas 2D context for PNG export.');
  }

  renderArtworkToCanvas(
    ctx,
    artwork.width,
    artwork.height,
    outWidth,
    outHeight,
    artwork.bgColor,
    artwork.shapes
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode PNG image.'))),
      'image/png'
    );
  });

  triggerBlobDownload(
    blob,
    `${baseName}-pictorio-${artwork.shapes.length}shapes-${outWidth}x${outHeight}.png`
  );
}
