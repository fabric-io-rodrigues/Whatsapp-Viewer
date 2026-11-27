import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowRight, Lock } from 'lucide-react';
import { Link } from 'react-router';
import { Dropzone } from '@/components/Dropzone';
import { ImportQueueList } from '@/components/ImportQueueList';
import { MePicker } from '@/components/MePicker';
import { db } from '@/core/db';
import { plural } from '@/lib/format';
import { useImportQueue } from '@/state/importQueue';

/** Tela de importação: fila de arquivos com progresso individual. */
export function ImportPage() {
  const addFiles = useImportQueue((s) => s.addFiles);
  const busy = useImportQueue((s) =>
    s.items.some((it) => it.status === 'queued' || it.status === 'processing'),
  );
  const chatCount = useLiveQuery(() => db.chats.count(), []) ?? 0;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
        {chatCount > 0 ? 'Adicionar conversas' : 'Suas conversas do WhatsApp'}
      </h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">
        Abra um ou vários arquivos <code>.zip</code> exportados do WhatsApp e veja todas as
        conversas juntas, com fotos, áudios, vídeos e figurinhas.
      </p>

      <div className="mt-6">
        <Dropzone onFiles={addFiles} />
      </div>

      <ImportQueueList />
      <MePicker />

      {chatCount > 0 && (
        <div className="mt-6 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-end">
          {busy && (
            <p className="text-sm text-slate-500 sm:mr-auto dark:text-slate-400">
              A importação continua enquanto você navega.
            </p>
          )}
          <Link
            to="/conversas"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-600 px-6 py-3 font-medium text-white hover:bg-brand-700"
          >
            Visualizar {plural(chatCount, 'conversa', 'conversas')}
            <ArrowRight className="size-5" aria-hidden />
          </Link>
        </div>
      )}

      <p className="mt-6 flex items-start gap-2 text-sm text-slate-500 dark:text-slate-400">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
        Seus arquivos são processados e guardados apenas neste dispositivo. Nada é enviado para
        servidores.
      </p>
    </div>
  );
}
