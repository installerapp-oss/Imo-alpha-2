export interface ResizedDimensions {
  width: number;
  height: number;
}

/**
 * Scales dimensions down proportionally so neither edge exceeds maxDimension.
 * Never upscales images that are already smaller than the limit.
 */
export function computeResizedDimensions(
  width: number,
  height: number,
  maxDimension: number
): ResizedDimensions {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  const safeMax = Math.max(16, Math.round(maxDimension));

  if (safeW <= safeMax && safeH <= safeMax) {
    return { width: safeW, height: safeH };
  }

  if (safeW >= safeH) {
    return {
      width: safeMax,
      height: Math.max(1, Math.round((safeH * safeMax) / safeW)),
    };
  }

  return {
    width: Math.max(1, Math.round((safeW * safeMax) / safeH)),
    height: safeMax,
  };
}

/**
 * Compresses an image File client-side into a compact JPEG data URL so avatar
 * and photo uploads succeed cleanly even when the backend upload endpoint is
 * unreachable (e.g., standalone Android APK without VITE_SERVER_URL).
 */
export async function compressImageToDataUrl(
  file: File,
  options: { maxDimension?: number; quality?: number } = {}
): Promise<string> {
  const maxDimension = options.maxDimension ?? 960;
  const quality = options.quality ?? 0.78;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image'));
      el.src = objectUrl;
    });

    const target = computeResizedDimensions(
      img.naturalWidth || img.width || 1,
      img.naturalHeight || img.height || 1,
      maxDimension
    );

    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, target.width, target.height);
    ctx.drawImage(img, 0, 0, target.width, target.height);

    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
