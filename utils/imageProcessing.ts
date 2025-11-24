import { Point, Rect } from "../types";

export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });
};

export const loadImage = (src: string): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = src;
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
  });
};

/**
 * Removes pixels similar to the target color, respecting a protection mask.
 */
export const removeColorWithProtection = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  targetPoint: Point,
  tolerance: number,
  maskCtx: CanvasRenderingContext2D | null
) => {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  // Get target color from the specific point clicked
  // Ensure point is within bounds
  const px = Math.floor(Math.max(0, Math.min(width - 1, targetPoint.x)));
  const py = Math.floor(Math.max(0, Math.min(height - 1, targetPoint.y)));
  const offset = (py * width + px) * 4;
  
  const tr = data[offset];
  const tg = data[offset + 1];
  const tb = data[offset + 2];

  // Get Mask Data if available
  const maskData = maskCtx ? maskCtx.getImageData(0, 0, width, height).data : null;

  for (let i = 0; i < data.length; i += 4) {
    // If masked (alpha > 0 in mask layer), skip modification
    if (maskData && maskData[i + 3] > 0) {
      continue;
    }

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];

    if (a === 0) continue; // Already transparent

    // Simple Euclidean distance or Chebychev distance. 
    // Using simple sum of absolute differences for speed/predictability in this context.
    const diff = Math.abs(r - tr) + Math.abs(g - tg) + Math.abs(b - tb);
    
    // Tolerance is 0-100. Max diff is 255*3 = 765. 
    // Scale tolerance to match diff range.
    const threshold = (tolerance / 100) * 200; // Adjusted multiplier for usability

    if (diff <= threshold) {
      data[i + 3] = 0;
    }
  }

  ctx.putImageData(imageData, 0, 0);
};

export const cropCanvas = (
  sourceCanvas: HTMLCanvasElement,
  rect: Rect
): ImageData | null => {
  const ctx = sourceCanvas.getContext('2d');
  if (!ctx) return null;
  
  // Ensure positive width/height
  const w = Math.abs(rect.w);
  const h = Math.abs(rect.h);
  const x = rect.w < 0 ? rect.x + rect.w : rect.x;
  const y = rect.h < 0 ? rect.y + rect.h : rect.y;

  if (w === 0 || h === 0) return null;

  return ctx.getImageData(x, y, w, h);
};

export const upscaleCanvas = (
  sourceCanvas: HTMLCanvasElement,
  scaleFactor: number = 2
): string => {
  const newWidth = Math.floor(sourceCanvas.width * scaleFactor);
  const newHeight = Math.floor(sourceCanvas.height * scaleFactor);

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = newWidth;
  tempCanvas.height = newHeight;
  const ctx = tempCanvas.getContext('2d');

  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sourceCanvas, 0, 0, newWidth, newHeight);
  }

  return tempCanvas.toDataURL('image/png');
};
