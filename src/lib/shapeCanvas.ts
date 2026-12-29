type Canvas2DContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function getAttr(tag: string, name: string): string | null {
  const re = new RegExp(`\\b${name}="([^"]*)"`);
  const match = re.exec(tag);
  return match ? match[1] : null;
}

function getNumAttr(tag: string, name: string, fallback = 0): number {
  const v = getAttr(tag, name);
  if (v === null) return fallback;
  const n = Number.parseFloat(v);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Draws a single SVG shape string emitted by fogleman/primitive onto a 2D canvas context.
 * Assumes the context already has scale(scaleX, scaleY) and translate(0.5, 0.5) applied.
 */
export function drawPrimitiveSvgShape(ctx: Canvas2DContext, svgFragment: string): void {
  ctx.save();

  // Check for rotated wrapper: <g transform="translate(tx ty) rotate(deg) scale(sx sy)">...</g>
  let inner = svgFragment;
  if (svgFragment.startsWith('<g ')) {
    const transform = getAttr(svgFragment, 'transform');
    if (transform) {
      const tMatch = /translate\(\s*([-\d.eE]+)\s+([-\d.eE]+)\s*\)/.exec(transform);
      const rMatch = /rotate\(\s*([-\d.eE]+)\s*\)/.exec(transform);
      const sMatch = /scale\(\s*([-\d.eE]+)\s+([-\d.eE]+)\s*\)/.exec(transform);

      if (tMatch) {
        ctx.translate(Number.parseFloat(tMatch[1]), Number.parseFloat(tMatch[2]));
      }
      if (rMatch) {
        ctx.rotate((Number.parseFloat(rMatch[1]) * Math.PI) / 180);
      }
      if (sMatch) {
        ctx.scale(Number.parseFloat(sMatch[1]), Number.parseFloat(sMatch[2]));
      }
    }
    const innerStart = svgFragment.indexOf('>') + 1;
    const innerEnd = svgFragment.lastIndexOf('</g>');
    if (innerStart > 0 && innerEnd > innerStart) {
      inner = svgFragment.slice(innerStart, innerEnd);
    }
  }

  if (inner.startsWith('<polygon')) {
    const fill = getAttr(inner, 'fill') ?? '#000000';
    const opacity = getNumAttr(inner, 'fill-opacity', 1);
    const pointsAttr = getAttr(inner, 'points') ?? '';
    const coords = pointsAttr
      .trim()
      .split(/[\s,]+/)
      .map(Number.parseFloat)
      .filter((n) => Number.isFinite(n));

    if (coords.length >= 4) {
      ctx.globalAlpha = opacity;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(coords[0], coords[1]);
      for (let i = 2; i + 1 < coords.length; i += 2) {
        ctx.lineTo(coords[i], coords[i + 1]);
      }
      ctx.closePath();
      ctx.fill();
    }
  } else if (inner.startsWith('<rect')) {
    const fill = getAttr(inner, 'fill') ?? '#000000';
    const opacity = getNumAttr(inner, 'fill-opacity', 1);
    const x = getNumAttr(inner, 'x');
    const y = getNumAttr(inner, 'y');
    const w = getNumAttr(inner, 'width');
    const h = getNumAttr(inner, 'height');
    ctx.globalAlpha = opacity;
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  } else if (inner.startsWith('<ellipse')) {
    const fill = getAttr(inner, 'fill') ?? '#000000';
    const opacity = getNumAttr(inner, 'fill-opacity', 1);
    const cx = getNumAttr(inner, 'cx');
    const cy = getNumAttr(inner, 'cy');
    const rx = Math.abs(getNumAttr(inner, 'rx'));
    const ry = Math.abs(getNumAttr(inner, 'ry'));
    if (rx > 0 && ry > 0) {
      ctx.globalAlpha = opacity;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (inner.startsWith('<path')) {
    const stroke = getAttr(inner, 'stroke') ?? '#000000';
    const opacity = getNumAttr(inner, 'stroke-opacity', 1);
    const lineWidth = getNumAttr(inner, 'stroke-width', 1);
    const d = getAttr(inner, 'd') ?? '';
    const match =
      /M\s*([-\d.eE]+)\s+([-\d.eE]+)\s+Q\s*([-\d.eE]+)\s+([-\d.eE]+),?\s*([-\d.eE]+)\s+([-\d.eE]+)/.exec(
        d
      );
    if (match) {
      ctx.globalAlpha = opacity;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Number.parseFloat(match[1]), Number.parseFloat(match[2]));
      ctx.quadraticCurveTo(
        Number.parseFloat(match[3]),
        Number.parseFloat(match[4]),
        Number.parseFloat(match[5]),
        Number.parseFloat(match[6])
      );
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Renders the background and full list of primitive shapes onto a 2D canvas at outputWidth x outputHeight.
 */
export function renderArtworkToCanvas(
  ctx: Canvas2DContext,
  sourceWidth: number,
  sourceHeight: number,
  outputWidth: number,
  outputHeight: number,
  bgColor: string,
  shapes: string[]
): void {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, outputWidth, outputHeight);

  const scaleX = outputWidth / sourceWidth;
  const scaleY = outputHeight / sourceHeight;
  ctx.scale(scaleX, scaleY);
  ctx.translate(0.5, 0.5);

  for (let i = 0; i < shapes.length; i++) {
    drawPrimitiveSvgShape(ctx, shapes[i]);
  }
  ctx.restore();
}
