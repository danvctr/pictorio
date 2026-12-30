import type { ArtworkResult } from '../types/primitive';

export function buildSvgMarkup(
  artwork: ArtworkResult,
  outputWidth?: number,
  outputHeight?: number
): string {
  const targetW = outputWidth ?? artwork.width;
  const targetH =
    outputHeight ?? Math.max(1, Math.round(artwork.height * (targetW / artwork.width)));

  const lines = [
    `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${targetW}" height="${targetH}" viewBox="0 0 ${artwork.width} ${artwork.height}">`,
    `  <rect x="0" y="0" width="${artwork.width}" height="${artwork.height}" fill="${artwork.bgColor}" />`,
    `  <g transform="translate(0.5 0.5)">`,
    ...artwork.shapes.map((s) => `    ${s}`),
    `  </g>`,
    `</svg>`,
  ];
  return lines.join('\n');
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSvg(
  artwork: ArtworkResult,
  baseName: string,
  outputWidth?: number,
  outputHeight?: number
): void {
  const svg = buildSvgMarkup(artwork, outputWidth, outputHeight);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, `${baseName}-pictorio-${artwork.shapes.length}shapes.svg`);
}
