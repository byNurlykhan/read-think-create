const MAX_SIDE = 1200;
const MAX_BYTES = 900 * 1024;
const QUALITIES = [0.8, 0.7, 0.6, 0.5, 0.42];

export interface CompressedImage {
  blob: Blob;
  width: number;
  height: number;
  originalBytes: number;
  compressedBytes: number;
}

function loadWithImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Суретті ашу мүмкін болмады. Басқа сурет таңдап көріңіз.'));
    };
    image.src = url;
  });
}

async function loadSource(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
}> {
  if ('createImageBitmap' in window) {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      };
    } catch {
      // Some browsers cannot decode HEIC/WebP via createImageBitmap; try <img>.
    }
  }
  const image = await loadWithImageElement(file);
  return {
    source: image,
    width: image.naturalWidth,
    height: image.naturalHeight,
    release: () => undefined,
  };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/jpeg' | 'image/png',
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Суретті өңдеу мүмкін болмады.'));
      },
      mimeType,
      quality,
    );
  });
}

/**
 * Суретті максимум 1200 px етіп кішірейтіп, JPEG/PNG форматына қайта кодтайды.
 * Бұл EXIF/GPS метадеректерін де жояды. Ақпарат ескертуін интерфейс көрсетеді.
 */
export async function compressImage(file: File): Promise<CompressedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Тек сурет файлдарын жүктеуге болады.');
  }
  if (file.size > 35 * 1024 * 1024) {
    throw new Error('Сурет тым үлкен. 35 МБ-тан кіші сурет таңдаңыз.');
  }
  const loaded = await loadSource(file);
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(loaded.width, loaded.height));
    const width = Math.max(1, Math.round(loaded.width * scale));
    const height = Math.max(1, Math.round(loaded.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Браузер суретті өңдеуге мүмкіндік бермеді.');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.drawImage(loaded.source, 0, 0, width, height);

    const candidates: Blob[] = [];
    const targetBytes = Math.max(1, Math.min(MAX_BYTES, file.size - 1));
    for (const quality of QUALITIES) {
      const jpeg = await canvasToBlob(canvas, 'image/jpeg', quality);
      candidates.push(jpeg);
      if (jpeg.size <= targetBytes) break;
    }
    // Flat-colored PNG/GIF drawings often become smaller as PNG than as JPEG.
    // Re-encoding through canvas still removes EXIF/GPS metadata.
    if (/image\/(png|gif|webp)/.test(file.type)) {
      try {
        candidates.push(await canvasToBlob(canvas, 'image/png'));
      } catch {
        // PNG encoding is only an optimization; JPEG result is always available.
      }
    }
    const blob = candidates.reduce((smallest, current) =>
      current.size < smallest.size ? current : smallest,
    );
    return {
      blob,
      width,
      height,
      originalBytes: file.size,
      compressedBytes: blob.size,
    };
  } finally {
    loaded.release();
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Файлды оқу мүмкін болмады.'));
    reader.readAsDataURL(blob);
  });
}
