import { FileArchive, Lock, Upload, X } from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';
import { formatBytes } from '@/lib/format';

const ACCEPT = '.zip,.txt,application/zip,text/plain';

const fileKey = (f: File) => `${f.name}|${f.size}|${f.lastModified}`;

function isSupported(file: File): boolean {
  return /\.(zip|txt)$/i.test(file.name);
}

/**
 * Tela inicial de importação.
 * Por enquanto só lista os arquivos escolhidos; o processamento entra na Etapa 2.
 */
export function ImportPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const incoming = Array.from(list).filter(isSupported);
    setFiles((prev) => {
      const known = new Set(prev.map(fileKey));
      return [...prev, ...incoming.filter((f) => !known.has(fileKey(f)))];
    });
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer.files);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Suas conversas do WhatsApp</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">
        Abra um ou vários arquivos <code>.zip</code> exportados do WhatsApp e veja todas as
        conversas juntas, com fotos, áudios, vídeos e figurinhas.
      </p>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`mt-6 flex flex-col items-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
          dragging
            ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/30'
            : 'border-slate-300 bg-white dark:border-white/15 dark:bg-panel-dark'
        }`}
      >
        <Upload className="size-10 text-brand-600" aria-hidden />
        <p className="mt-3 font-medium">Arraste os arquivos .zip aqui</p>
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
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {files.length > 0 && (
        <ul className="mt-6 divide-y divide-slate-200 overflow-hidden rounded-2xl bg-white dark:divide-white/10 dark:bg-panel-dark">
          {files.map((file) => (
            <li key={fileKey(file)} className="flex items-center gap-3 p-4">
              <FileArchive className="size-6 shrink-0 text-slate-400" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{file.name}</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {formatBytes(file.size)} · aguardando processamento
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFiles((prev) => prev.filter((f) => f !== file))}
                className="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
                aria-label={`Remover ${file.name}`}
              >
                <X className="size-5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-6 flex items-start gap-2 text-sm text-slate-500 dark:text-slate-400">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
        Seus arquivos são processados e guardados apenas neste dispositivo. Nada é enviado para
        servidores.
      </p>
    </div>
  );
}
