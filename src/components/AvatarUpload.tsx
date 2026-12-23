import React, { useEffect, useId, useRef, useState } from 'react';
import { Camera, Trash2, User } from 'lucide-react';

interface AvatarUploadProps {
  value: string;
  onChange: (nextUrl: string) => void;
  fallbackLabel?: string;
  compact?: boolean;
}

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

async function resizeAvatarFile(file: File): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Please choose a PNG, JPG, WEBP, or GIF image.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image must be smaller than 5 MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Invalid image file.'));
    image.src = dataUrl;
  });

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return dataUrl;
  }

  const minSide = Math.min(img.width, img.height);
  const sx = Math.max(0, (img.width - minSide) / 2);
  const sy = Math.max(0, (img.height - minSide) / 2);
  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

  const compressed = canvas.toDataURL('image/jpeg', 0.82);
  if (compressed.length > 200_000) {
    return canvas.toDataURL('image/jpeg', 0.65);
  }
  return compressed;
}

function getInitials(label?: string) {
  if (!label) return '';
  const parts = label.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const AvatarUpload: React.FC<AvatarUploadProps> = ({
  value,
  onChange,
  fallbackLabel,
  compact = false,
}) => {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [imgError, setImgError] = useState(false);
  const [localError, setLocalError] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [value]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setLocalError('');
    setProcessing(true);
    try {
      const resized = await resizeAvatarFile(file);
      onChange(resized);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setProcessing(false);
    }
  };

  const initials = getInitials(fallbackLabel);
  const hasPreview = Boolean(value) && !imgError;

  if (compact) {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-[#2C2727] bg-slate-50/70 dark:bg-[#1E1A1A] px-3 py-1.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="relative w-9 h-9 rounded-full overflow-hidden border border-[#DFC4C8] dark:border-[#7F1D1D]/70 bg-[#FDF2F4] dark:bg-[#2F1418] text-[#8B0D1A] dark:text-[#FCA5A5] flex items-center justify-center shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
              aria-label="Upload optional profile picture"
              title="Upload optional profile picture"
            >
              {hasPreview ? (
                <img
                  src={value}
                  alt="Profile preview"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : initials ? (
                <span className="text-xs font-bold">{initials}</span>
              ) : (
                <User className="w-4 h-4" />
              )}
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-800 dark:text-stone-200 truncate">
                Profile Picture <span className="font-normal text-slate-500 dark:text-stone-400">(Optional)</span>
              </p>
              <p className="text-[10px] text-slate-500 dark:text-stone-400 truncate">
                {processing ? 'Processing photo...' : hasPreview ? 'Photo ready' : 'PNG, JPG or WEBP'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <label
              htmlFor={inputId}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-[#3A3333] bg-white dark:bg-[#141111] hover:bg-slate-100 dark:hover:bg-[#262121] text-[11px] font-medium text-slate-700 dark:text-stone-200 cursor-pointer"
            >
              <Camera className="w-3 h-3 text-[#8B0D1A] dark:text-[#F87171]" />
              <span>{hasPreview ? 'Change' : 'Upload'}</span>
            </label>
            {value && (
              <button
                type="button"
                onClick={() => {
                  setLocalError('');
                  onChange('');
                }}
                aria-label="Remove profile picture"
                title="Remove profile picture"
                className="p-1.5 rounded-md border border-slate-300 dark:border-[#3A3333] bg-white dark:bg-[#141111] hover:bg-red-50 dark:hover:bg-red-950/50 text-slate-500 dark:text-stone-400 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
          <input
            ref={fileInputRef}
            id={inputId}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleFileChange}
            className="sr-only"
          />
        </div>
        {localError && <p className="text-[11px] text-red-700 dark:text-red-400">{localError}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-[#DFC4C8] dark:border-[#7F1D1D]/70 bg-[#FDF2F4] dark:bg-[#2F1418] text-[#8B0D1A] dark:text-[#FCA5A5] flex items-center justify-center shrink-0 cursor-pointer hover:border-[#8B0D1A]/60 transition-colors"
          aria-label="Change profile picture"
          title="Change profile picture"
        >
          {hasPreview ? (
            <img
              src={value}
              alt="Profile picture"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : initials ? (
            <span className="text-base font-bold">{initials}</span>
          ) : (
            <User className="w-6 h-6" />
          )}
        </button>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor={inputId}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#3A3333] bg-white dark:bg-[#1E1A1A] hover:bg-slate-50 dark:hover:bg-[#282323] text-xs font-semibold text-slate-800 dark:text-stone-200 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-[#8B0D1A] dark:text-[#F87171]" />
              <span>{processing ? 'Optimizing...' : hasPreview ? 'Change Photo' : 'Upload Photo'}</span>
            </label>
            {value && (
              <button
                type="button"
                onClick={() => {
                  setLocalError('');
                  onChange('');
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-[#1E1A1A] hover:bg-red-50 dark:hover:bg-red-950/50 text-xs font-medium text-red-700 dark:text-red-400 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-stone-400">
            Optional profile picture (PNG, JPG, WEBP, GIF — automatically cropped &amp; optimized).
          </p>
        </div>

        <input
          ref={fileInputRef}
          id={inputId}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={handleFileChange}
          className="sr-only"
        />
      </div>
      {localError && <p className="text-xs text-red-700 dark:text-red-400">{localError}</p>}
    </div>
  );
};
