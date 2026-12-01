import { ImagePlus, Loader2, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  compressImageFile,
  formatBytes,
  type CompressedImageResult,
} from '../utils/imageCompressor';
import { ResilientImage } from './ResilientImage';

interface ImageUploadCompressorProps {
  value: CompressedImageResult | null;
  existingImageUrl?: string | null;
  onChange: (result: CompressedImageResult | null) => void;
  compact?: boolean;
}

export function ImageUploadCompressor({
  value,
  existingImageUrl,
  onChange,
  compact = false,
}: ImageUploadCompressorProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 960,
        targetMaxBytes: 120 * 1024,
      });
      onChange(compressed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถประมวลผลรูปภาพได้';
      setError(msg);
      onChange(null);
    } finally {
      setCompressing(false);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const previewUrl = value?.dataUrl ?? existingImageUrl ?? null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-slate-700">
          แนบรูปภาพหน้างาน (อัปโหลดไฟล์และบีบอัดอัตโนมัติ)
        </label>
        {previewUrl && (
          <button
            type="button"
            onClick={() => {
              onChange(null);
              setError(null);
              if (inputRef.current) inputRef.current.value = '';
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            ลบรูปภาพ
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={(e) => void handleFileSelected(e.target.files?.[0])}
        className="hidden"
      />

      {!previewUrl ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={compressing}
          className={`w-full border border-dashed border-slate-300 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors flex flex-col items-center justify-center text-center px-4 ${
            compact ? 'py-4' : 'py-6'
          } disabled:opacity-60`}
        >
          {compressing ? (
            <>
              <Loader2 className="w-5 h-5 text-blue-600 animate-spin mb-1.5" />
              <span className="text-sm font-medium text-slate-700">
                กำลังบีบอัดไฟล์ภาพให้ขนาดเล็กที่สุด...
              </span>
              <span className="text-xs text-slate-500 mt-0.5">
                ลดขนาดอัตโนมัติเพื่อประหยัดพื้นที่ Storage
              </span>
            </>
          ) : (
            <>
              <ImagePlus className="w-5 h-5 text-slate-500 mb-1.5" />
              <span className="text-sm font-medium text-slate-700">
                คลิกเพื่ออัปโหลดรูปภาพหน้างาน
              </span>
              <span className="text-xs text-slate-500 mt-0.5">
                รองรับ JPG, PNG, WebP · บีบอัดอัตโนมัติเหลือ ~50–120 KB
              </span>
            </>
          )}
        </button>
      ) : (
        <div className="border border-slate-200 rounded-lg bg-white p-2.5 space-y-2">
          <ResilientImage
            src={previewUrl}
            alt="ภาพประกอบใบแจ้งซ่อม"
            className={compact ? 'w-full h-32 rounded-md' : 'w-full h-44 rounded-md'}
            errorLabel="ไม่สามารถโหลดรูปภาพตัวอย่างได้"
          />
          {value && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pt-1 border-t border-slate-100">
              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                บีบอัดแล้ว ({value.width}×{value.height}px)
              </span>
              <span className="font-mono tabular-nums text-slate-600">
                {formatBytes(value.originalSize)} → {formatBytes(value.compressedSize)} (-
                {value.savedPercent}%)
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={compressing}
            className="w-full py-1.5 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
          >
            เปลี่ยนรูปภาพใหม่
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
