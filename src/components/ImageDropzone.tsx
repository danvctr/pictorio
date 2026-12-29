import { useRef, useState } from 'react';
import { Upload, Image as ImageIcon } from 'lucide-react';
import { SAMPLE_PHOTOS, type SamplePhoto } from '../lib/samples';

interface ImageDropzoneProps {
  compact?: boolean;
  onSelectFile: (file: File) => void;
  onSelectSample: (sample: SamplePhoto) => void;
  disabled?: boolean;
}

export function ImageDropzone({
  compact = false,
  onSelectFile,
  onSelectSample,
  disabled = false,
}: ImageDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!file.type.startsWith('image/')) return;
    onSelectFile(file);
  };

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-surface-800 hover:bg-[#3B00C8]/30 text-slate-100 border border-surface-700 hover:border-[#3BC6F5]/50 transition-colors cursor-pointer disabled:opacity-50"
        >
          <Upload className="w-3.5 h-3.5 text-[#3BC6F5]" />
          Choose Another Photo
        </button>

        <div className="flex items-center gap-1.5 ml-auto">
          <span className="text-xs text-slate-400 hidden sm:inline">Samples:</span>
          {SAMPLE_PHOTOS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectSample(sample)}
              title={`Try ${sample.label}`}
              className="group relative w-9 h-7 rounded-md overflow-hidden border border-surface-700 hover:border-[#3BC6F5] transition-all cursor-pointer disabled:opacity-50"
            >
              <img
                src={sample.url}
                alt={sample.label}
                className="w-full h-full object-cover group-hover:scale-110 transition-transform"
              />
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto space-y-8 py-6">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (!disabled) handleFiles(e.dataTransfer.files);
        }}
        onClick={() => !disabled && inputRef.current?.click()}
        className={`relative rounded-2xl border-2 border-dashed p-10 sm:p-14 text-center transition-all cursor-pointer ${
          isDragging
            ? 'border-[#3BC6F5] bg-[#3B00C8]/20 scale-[1.01] shadow-[0_0_32px_rgba(59,198,245,0.2)]'
            : 'border-surface-700 bg-surface-900/75 hover:border-[#3BC6F5]/75 hover:bg-surface-900/95 hover:shadow-[0_0_28px_rgba(59,0,200,0.25)]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#3B00C8]/25 border border-[#3BC6F5]/40 flex items-center justify-center mb-4 shadow-[0_0_20px_rgba(59,0,200,0.3)]">
          <Upload className="w-7 h-7 text-[#3BC6F5]" />
        </div>
        <h2 className="text-xl font-semibold text-white">
          Drop a photo here, or click to choose one
        </h2>
        <p className="text-sm text-slate-400 mt-2 max-w-md mx-auto">
          Works with JPG, PNG, and WebP photos, or paste one with{' '}
          <kbd className="px-1.5 py-0.5 rounded bg-surface-800 border border-surface-700 text-[#3BC6F5] text-xs">
            Ctrl+V
          </kbd>
          . Your photo never leaves your device.
        </p>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-400">
          <ImageIcon className="w-3.5 h-3.5 text-[#E5A002]" />
          <span>Or try a sample photo</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {SAMPLE_PHOTOS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectSample(sample)}
              className="group relative rounded-xl overflow-hidden border border-surface-700 hover:border-[#3BC6F5] bg-surface-900 aspect-[4/3] transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#3BC6F5] disabled:opacity-50"
            >
              <img
                src={sample.url}
                alt={sample.label}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-surface-950/95 via-surface-950/55 to-transparent px-2.5 py-2 text-left">
                <span className="text-xs font-medium text-white group-hover:text-[#3BC6F5] transition-colors">
                  {sample.label}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
