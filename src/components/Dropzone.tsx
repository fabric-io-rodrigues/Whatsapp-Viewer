import { Upload } from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';

const ACCEPT = '.zip,.txt,application/zip,text/plain';

interface DropzoneProps {
  onFiles: (files: File[]) => void;
  compact?: boolean;
}

/** Área de arrastar e soltar + seletor de arquivos (vários .zip/.txt). */
export function Dropzone({ onFiles, compact = false }: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    onFiles(Array.from(e.dataTransfer.files));
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={`flex flex-col items-center rounded-2xl border-2 border-dashed text-center transition-colors ${
        compact ? 'px-4 py-5' : 'px-6 py-10'
      } ${
        dragging
          ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/30'
          : 'border-slate-300 bg-white dark:border-white/15 dark:bg-panel-dark'
      }`}
    >
      {!compact && <Upload className="size-10 text-brand-600" aria-hidden />}
      <p className={compact ? 'text-sm font-medium' : 'mt-3 font-medium'}>
        Arraste os arquivos .zip aqui
      </p>
      <p className="text-sm text-slate-500 dark:text-slate-400">ou</p>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="mt-2 rounded-full bg-brand-600 px-5 py-2.5 font-medium text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
      >
        Selecionar arquivos
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        data-testid="file-input"
        onChange={(e) => {
          onFiles(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
    </div>
  );
}
