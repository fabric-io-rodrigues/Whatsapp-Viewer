import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, HardDrive, ShieldAlert, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { MePicker } from '@/components/MePicker';
import { clearMediaUrlCache } from '@/hooks/useMediaUrl';
import { db } from '@/core/db';
import { clearAllData, getStorageUsage, type StorageUsage } from '@/core/storage';
import { formatBytes, plural } from '@/lib/format';

export function SettingsPage() {
  const navigate = useNavigate();
  const stats = useLiveQuery(async () => ({
    chats: await db.chats.count(),
    messages: await db.messages.count(),
    media: await db.media.count(),
  }));
  const [usage, setUsage] = useState<StorageUsage | null>(null);

  useEffect(() => {
    void getStorageUsage().then(setUsage);
  }, [stats?.media, stats?.messages]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:py-10">
      <Link
        to="/conversas"
        className="inline-flex items-center gap-1 text-sm text-brand-700 hover:underline dark:text-brand-400"
      >
        <ArrowLeft className="size-4" aria-hidden /> Conversas
      </Link>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">Configurações</h1>

      <MePicker />

      <section className="mt-6 rounded-2xl bg-white p-4 dark:bg-panel-dark">
        <h2 className="flex items-center gap-2 font-medium">
          <HardDrive className="size-5 text-brand-600" aria-hidden /> Armazenamento neste
          dispositivo
        </h2>
        {stats && (
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {plural(stats.chats, 'conversa', 'conversas')} ·{' '}
            {plural(stats.messages, 'mensagem', 'mensagens')} ·{' '}
            {plural(stats.media, 'mídia', 'mídias')}
          </p>
        )}
        {usage && (
          <>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {formatBytes(usage.usage)} usados de {formatBytes(usage.quota)} disponíveis para este
              site.
            </p>
            {!usage.persisted && (
              <p className="mt-2 flex items-start gap-1.5 text-sm text-amber-700 dark:text-amber-400">
                <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />O navegador pode
                apagar estes dados se faltar espaço. Instalar o app (em breve) costuma evitar isso.
              </p>
            )}
          </>
        )}
        <button
          type="button"
          onClick={() => {
            if (
              confirm(
                'Apagar todas as conversas e mídias guardadas neste navegador? Os arquivos .zip originais não são afetados.',
              )
            ) {
              void clearAllData().then(() => {
                clearMediaUrlCache();
                navigate('/importar');
              });
            }
          }}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 dark:border-red-500/40 dark:text-red-400 dark:hover:bg-red-500/10"
        >
          <Trash2 className="size-4" aria-hidden /> Apagar tudo
        </button>
      </section>
    </div>
  );
}
