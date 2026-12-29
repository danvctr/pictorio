import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import type { GifWorkerRequest, GifWorkerResponse } from '../types/primitive';
import { drawPrimitiveSvgShape } from '../lib/shapeCanvas';

function post(msg: GifWorkerResponse, transfer?: Transferable[]): void {
  if (transfer) {
    self.postMessage(msg, { transfer });
  } else {
    self.postMessage(msg);
  }
}

self.onmessage = (event: MessageEvent<GifWorkerRequest>) => {
  const msg = event.data;
  if (msg.type !== 'encode') return;

  try {
    if (typeof OffscreenCanvas === 'undefined') {
      post({
        type: 'error',
        message: 'OffscreenCanvas is not supported in this browser.',
      });
      return;
    }

    const {
      width,
      height,
      outputWidth,
      bgColor,
      shapes,
      frameDelayMs,
      finalHoldMs,
      maxFrames,
    } = msg;

    const aspect = height / width;
    const outW = Math.max(16, Math.round(outputWidth));
    const outH = Math.max(16, Math.round(outW * aspect));

    const canvas = new OffscreenCanvas(outW, outH);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      post({ type: 'error', message: 'Failed to initialize OffscreenCanvas 2D context.' });
      return;
    }

    // Choose which shape indices produce GIF frames so total frames stay <= maxFrames.
    // When there are more shapes than frames, use a gentle ease-in curve so early shapes
    // appear one-by-one while later fine details progress smoothly to the final frame.
    const totalShapes = shapes.length;
    const frameIndices: number[] = [0];
    if (totalShapes > 0) {
      if (totalShapes <= maxFrames - 1) {
        for (let i = 1; i <= totalShapes; i++) {
          frameIndices.push(i);
        }
      } else {
        const steps = maxFrames - 1;
        let lastIdx = 0;
        for (let k = 1; k <= steps; k++) {
          const t = k / steps;
          const curved = Math.round(totalShapes * Math.pow(t, 1.45));
          const nextIdx = Math.min(totalShapes, Math.max(lastIdx + 1, curved));
          if (nextIdx > lastIdx) {
            frameIndices.push(nextIdx);
            lastIdx = nextIdx;
          }
          if (lastIdx >= totalShapes) break;
        }
        if (frameIndices[frameIndices.length - 1] !== totalShapes) {
          frameIndices.push(totalShapes);
        }
      }
    }

    const totalFrames = frameIndices.length;
    const gif = GIFEncoder();

    // Base background frame
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, outW, outH);
    ctx.restore();

    const scaleX = outW / width;
    const scaleY = outH / height;

    let drawnCount = 0;

    for (let f = 0; f < totalFrames; f++) {
      const targetShapeCount = frameIndices[f];

      if (targetShapeCount > drawnCount) {
        ctx.save();
        ctx.scale(scaleX, scaleY);
        ctx.translate(0.5, 0.5);
        for (let s = drawnCount; s < targetShapeCount; s++) {
          drawPrimitiveSvgShape(ctx, shapes[s]);
        }
        ctx.restore();
        drawnCount = targetShapeCount;
      }

      const rgba = ctx.getImageData(0, 0, outW, outH).data;
      const palette = quantize(rgba, 256);
      const index = applyPalette(rgba, palette);

      const isLast = f === totalFrames - 1;
      const delay = isLast ? finalHoldMs : frameDelayMs;

      gif.writeFrame(index, outW, outH, {
        palette,
        delay,
        repeat: 0,
      });

      post({ type: 'progress', current: f + 1, total: totalFrames });
    }

    gif.finish();
    const bytes = gif.bytes();
    // Copy into a standalone ArrayBuffer for clean zero-copy transfer.
    const outBuffer = bytes.slice().buffer;
    post({ type: 'done', gifBuffer: outBuffer }, [outBuffer]);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    post({ type: 'error', message });
  }
};
