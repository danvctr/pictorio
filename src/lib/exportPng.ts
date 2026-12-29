import type { ArtworkResult } from '../types/primitive';
import { renderArtworkToCanvas } from './shapeCanvas';
import { triggerBlobDownload } from './exportSvg';

export async function downloadPng(
  artwork: ArtworkResult,
  baseName: string,
  targetWidth: number
): Promise<void> {
  const aspect = artwork.height / artwork.width;
  const outWidth = Math.max(1, Math.round(targetWidth));
  const outHeight = Math.max(1, Math.round(outWidth * aspect));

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
    `${baseName}-pictorio-${artwork.shapes.length}shapes-${outWidth}w.png`
  );
}
