import { ImageOff, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ResilientImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  emptyLabel?: string;
  errorLabel?: string;
  fallbackInitials?: string;
}

export function ResilientImage({
  src,
  alt,
  className = 'w-full h-40 object-cover rounded-lg',
  emptyLabel = 'ยังไม่มีรูปภาพประกอบ',
  errorLabel = 'ไม่สามารถโหลดรูปภาพได้',
  fallbackInitials,
}: ResilientImageProps) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(
    src ? 'loading' : 'error'
  );

  useEffect(() => {
    if (!src) {
      setStatus('error');
    } else {
      setStatus('loading');
    }
  }, [src]);

  if (!src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 border border-slate-200 text-slate-500 text-xs select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        {fallbackInitials ? (
          <span className="font-semibold text-sm text-slate-700">{fallbackInitials}</span>
        ) : (
          <>
            <ImageOff className="w-4 h-4 mb-1 text-slate-400" />
            <span className="px-2 text-center">{emptyLabel}</span>
          </>
        )}
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 border border-slate-200 text-slate-600 text-xs p-2 text-center ${className}`}
        role="img"
        aria-label={`${alt} (${errorLabel})`}
      >
        {fallbackInitials ? (
          <span className="font-semibold text-sm text-slate-700">{fallbackInitials}</span>
        ) : (
          <>
            <ImageOff className="w-4 h-4 mb-1 text-red-500" />
            <span className="font-medium text-slate-700">{errorLabel}</span>
          </>
        )}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-slate-100 ${className}`}>
      {status === 'loading' && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100 text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" />
        </div>
      )}
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={() => setStatus('loaded')}
        onError={() => setStatus('error')}
        className={`w-full h-full object-cover transition-opacity duration-200 ${
          status === 'loaded' ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
