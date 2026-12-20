export interface CompressionOutcome {
  file: File;
  wasCompressed: boolean;
  originalSize: number;
  finalSize: number;
}

const MAX_DIMENSION_PX = 1800;
const JPEG_QUALITY = 0.82;
const SKIP_COMPRESSION_BELOW_BYTES = 220 * 1024; // Leave already tiny files untouched

/**
 * Compresses large marksheet camera images in the browser using HTML5 Canvas
 * while keeping text crisp and preserving PDFs untouched. Never throws: falls back
 * gracefully to the original file if decoding or canvas export fails.
 */
export async function compressMarksheetImageIfNeeded(
  file: File
): Promise<CompressionOutcome> {
  const base: CompressionOutcome = {
    file,
    wasCompressed: false,
    originalSize: file.size,
    finalSize: file.size,
  };

  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    !file.type.startsWith('image/') ||
    file.size <= SKIP_COMPRESSION_BELOW_BYTES
  ) {
    return base;
  }

  let objectUrl: string | null = null;
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = objectUrl!;
    });

    const srcWidth = img.naturalWidth || img.width;
    const srcHeight = img.naturalHeight || img.height;
    if (!srcWidth || !srcHeight) {
      return base;
    }

    const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(srcWidth, srcHeight));
    const targetWidth = Math.max(1, Math.round(srcWidth * scale));
    const targetHeight = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return base;
    }

    // Fill white background in case PNG has transparent regions
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const outputMime =
      file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, outputMime, JPEG_QUALITY)
    );

    if (!blob || blob.size >= file.size * 0.92) {
      return base;
    }

    const baseName = file.name.replace(/\.[^.]+$/, '');
    const ext = outputMime === 'image/webp' ? 'webp' : 'jpg';
    const compressedFile = new File([blob], `${baseName}.${ext}`, {
      type: outputMime,
      lastModified: Date.now(),
    });

    return {
      file: compressedFile,
      wasCompressed: true,
      originalSize: file.size,
      finalSize: compressedFile.size,
    };
  } catch {
    return base;
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
