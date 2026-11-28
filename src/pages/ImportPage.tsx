import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowRight, Lock, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Dropzone } from '@/components/Dropzone';
import { ImportQueueList } from '@/components/ImportQueueList';
import { MePicker } from '@/components/MePicker';
import { db } from '@/core/db';
import { plural } from '@/lib/format';
import { useImportQueue } from '@/state/importQueue';

/** Conversa inventada, servida pelo próprio site (public/demo, gerada por `npm run demo`). */
const DEMO_URL = `${import.meta.env.BASE_URL}demo/conversas-exemplo.zip`;
const DEMO_NAME = 'conversas-exemplo.zip';
// Data fixa: importar o exemplo de novo é reconhecido como "já importado".
const DEMO_MODIFIED = Date.UTC(2026, 9, 20);

/** Tela de importação: fila de arquivos com progresso individual. */
export function ImportPage() {
  const addFiles = useImportQueue((s) => s.addFiles);
  const busy = useImportQueue((s) =>
    s.items.some((it) => it.status === 'queued' || it.status === 'processing'),
  );
  const chatCount = useLiveQuery(() => db.chats.count(), []) ?? 0;
  const [params, setParams] = useSearchParams();
  const [demoState, setDemoState] = useState<'idle' | 'loading' | 'error'>('idle');
  const autoDemo = useRef(false);

  const loadDemo = async () => {
    setDemoState('loading');
    try {
      const res = await fetch(DEMO_URL);
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      addFiles([
        new File([blob], DEMO_NAME, { type: 'application/zip', lastModified: DEMO_MODIFIED }),
      ]);
      setDemoState('idle');
    } catch {
      setDemoState('error');
    }
  };

  // Link direto: #/importar?exemplo carrega a conversa de exemplo automaticamente.
  useEffect(() => {
    if (!params.has('exemplo') || autoDemo.current) return;
    autoDemo.current = true;
    setParams({}, { replace: true });
    void loadDemo();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só na primeira vez
  }, [params]);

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

      <p className="mt-3 text-center text-sm text-slate-500 dark:text-slate-400">
        Não tem um arquivo agora?{' '}
        <button
          type="button"
          onClick={() => void loadDemo()}
          disabled={demoState === 'loading'}
          className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline disabled:opacity-60 dark:text-brand-400"
        >
          <Sparkles className="size-4" aria-hidden />
          {demoState === 'loading' ? 'Carregando exemplo…' : 'Ver uma conversa de exemplo'}
        </button>
        {demoState === 'error' && (
          <span className="block text-red-600 dark:text-red-400">
            Não foi possível carregar o exemplo. Verifique a conexão e tente de novo.
          </span>
        )}
      </p>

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
