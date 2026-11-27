import { ApiError } from './api';

/**
 * Gets a receipt photo ready to send to the AI.
 * Phone cameras take photos of several MB; this shrinks them to at most 1280px,
 * lifts the contrast a little and re-encodes as JPEG (q=0.80), which keeps the
 * upload small, fast to transfer, and well under the server's size limit. If the
 * browser can't decode the file (a PDF, or a HEIC photo on Android), the original
 * file is sent as it is.
 */
export async function prepareReceiptImage(file: File): Promise<{ data: string; mimeType: string }> {
  if (file.type.startsWith('image/')) {
    try {
      return { data: await resizeToJpeg(file), mimeType: 'image/jpeg' };
    } catch {
      /* fall through to the original file */
    }
  }
  return { data: await readAsBase64(file), mimeType: file.type || 'image/jpeg' };
}

function drawResizedToJpeg(
  source: CanvasImageSource,
  naturalW: number,
  naturalH: number
): string {
  const MAX_DIM = 1280;
  let w = naturalW;
  let h = naturalH;
  if (!w || !h) throw new Error('Image has no size');
  if (w > MAX_DIM || h > MAX_DIM) {
    const ratio = Math.min(MAX_DIM / w, MAX_DIM / h);
    w = Math.round(w * ratio);
    h = Math.round(h * ratio);
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');
  ctx.filter = 'contrast(1.15) brightness(1.05)';
  ctx.drawImage(source, 0, 0, w, h);
  const base64 = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
  if (!base64) throw new Error('Could not encode image');
  return base64;
}

async function resizeToJpeg(file: File): Promise<string> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      try {
        return drawResizedToJpeg(bitmap, bitmap.width, bitmap.height);
      } finally {
        bitmap.close?.();
      }
    } catch {
      /* fall through to HTMLImageElement decoder */
    }
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const src = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        resolve(drawResizedToJpeg(img, w, h));
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(src);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(src);
      reject(new Error('Failed to load image'));
    };
    img.src = src;
  });
}

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || '').split(',')[1] || '');
    reader.onerror = () => reject(reader.error || new Error('Could not read the file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Turns a scan failure into a message the person can act on.
 * Server problems (not set up, signed out, too large, too many scans) get their own
 * message; anything else means the AI couldn't read the receipt.
 */
export function receiptScanErrorMessage(err: unknown, language: 'en' | 'es' | string): string | null {
  if (!(err instanceof ApiError)) return null;
  const es = language === 'es';
  switch (err.status) {
    case 0:
      return es ? 'Se perdió la conexión con Mango mientras leía el documento. Revisa tu conexión (o apaga la VPN) e inténtalo de nuevo.'
                : 'The connection to Mango dropped while it was reading. Check your connection (or turn off a VPN) and try again.';
    case 401:
      return es ? 'Tu sesión expiró. Inicia sesión de nuevo para escanear recibos.'
                : 'Your session expired. Sign in again to scan receipts.';
    case 413:
      return es ? 'La foto es demasiado grande. Intenta con una foto más pequeña.'
                : 'That photo is too large. Try a smaller photo.';
    case 429:
      return es ? 'Demasiados escaneos seguidos. Espera un minuto e inténtalo de nuevo.'
                : 'Too many scans in a row. Wait a minute and try again.';
    case 503:
      return es ? 'El escaneo de recibos aún no está activado en el servidor de Mango.'
                : "Receipt scanning isn't switched on yet. Mango's server is still missing its setup keys.";
    case 502:
      return es ? `El servicio de IA no pudo leer el documento. (${err.message})`
                : `The AI service couldn't read the document. ${err.message}`;
    default:
      return es ? 'El servidor de Mango no pudo escanear el recibo ahora. Inténtalo más tarde.'
                : "Mango's server couldn't scan the receipt right now. Try again later.";
  }
}
