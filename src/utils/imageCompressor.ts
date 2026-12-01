export interface CompressedImageResult {
  blob: Blob;
  dataUrl: string;
  fileName: string;
  mimeType: string;
  originalSize: number;
  compressedSize: number;
  savedPercent: number;
  width: number;
  height: number;
}

/**
 * บีบอัดภาพฝั่ง Client ด้วย HTML5 Canvas ให้มีขนาดเล็กที่สุด (เป้าหมาย <= 140KB)
 * เพื่อประหยัดพื้นที่ Storage และลดเวลาอัปโหลดบนมือถือช่างภาคสนาม
 */
export async function compressImageFile(
  file: File,
  options: { maxDimension?: number; targetMaxBytes?: number } = {}
): Promise<CompressedImageResult> {
  const maxDimension = options.maxDimension ?? 960;
  const targetMaxBytes = options.targetMaxBytes ?? 140 * 1024;

  if (!file.type.startsWith('image/')) {
    throw new Error('กรุณาเลือกไฟล์รูปภาพเท่านั้น (JPG, PNG, WEBP)');
  }

  const imageUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ภาพได้ กรุณาลองไฟล์อื่น'));
      el.src = imageUrl;
    });

    let targetWidth = img.naturalWidth || img.width;
    let targetHeight = img.naturalHeight || img.height;

    if (targetWidth > maxDimension || targetHeight > maxDimension) {
      const ratio = Math.min(maxDimension / targetWidth, maxDimension / targetHeight);
      targetWidth = Math.max(1, Math.round(targetWidth * ratio));
      targetHeight = Math.max(1, Math.round(targetHeight * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('เบราว์เซอร์ไม่รองรับการบีบอัดภาพ Canvas');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    // ตรวจสอบว่าเบราว์เซอร์รองรับ WebP หรือไม่ ถ้าไม่ให้ใช้ JPEG
    const testWebp = canvas.toDataURL('image/webp');
    const mimeType = testWebp.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
    const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';

    let quality = 0.72;
    let blob: Blob | null = null;

    // ลด quality ทีละขั้นจนกว่าจะเล็กกว่าเป้าหมาย หรือถึงขั้นต่ำ 0.35
    for (let attempt = 0; attempt < 5; attempt++) {
      blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), mimeType, quality)
      );
      if (blob && blob.size <= targetMaxBytes) {
        break;
      }
      quality = Math.max(0.35, quality - 0.1);
    }

    // ถ้าขนาดยังเกิน targetMaxBytes ให้ลดขนาด pixel ลงอีก 25% แล้วบีบซ้ำ
    if (blob && blob.size > targetMaxBytes && targetWidth > 480) {
      const smallerCanvas = document.createElement('canvas');
      smallerCanvas.width = Math.round(targetWidth * 0.75);
      smallerCanvas.height = Math.round(targetHeight * 0.75);
      const sCtx = smallerCanvas.getContext('2d');
      if (sCtx) {
        sCtx.fillStyle = '#ffffff';
        sCtx.fillRect(0, 0, smallerCanvas.width, smallerCanvas.height);
        sCtx.drawImage(canvas, 0, 0, smallerCanvas.width, smallerCanvas.height);
        const smallerBlob = await new Promise<Blob | null>((resolve) =>
          smallerCanvas.toBlob((b) => resolve(b), mimeType, 0.55)
        );
        if (smallerBlob && smallerBlob.size < blob.size) {
          blob = smallerBlob;
          targetWidth = smallerCanvas.width;
          targetHeight = smallerCanvas.height;
        }
      }
    }

    if (!blob) {
      throw new Error('ไม่สามารถบีบอัดรูปภาพได้');
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('ไม่สามารถแปลงไฟล์ภาพที่บีบอัดแล้วได้'));
        }
      };
      reader.onerror = () => reject(new Error('เกิดข้อผิดพลาดในการอ่านไฟล์ภาพ'));
      reader.readAsDataURL(blob);
    });

    const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
    const savedPercent =
      file.size > 0
        ? Math.max(0, Math.round(((file.size - blob.size) / file.size) * 1000) / 10)
        : 0;

    return {
      blob,
      dataUrl,
      fileName: `${baseName || 'ticket'}_${Date.now()}.${ext}`,
      mimeType,
      originalSize: file.size,
      compressedSize: blob.size,
      savedPercent,
      width: targetWidth,
      height: targetHeight,
    };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
