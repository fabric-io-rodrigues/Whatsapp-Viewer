import { RefreshCw, WifiOff, X } from 'lucide-react';
import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

const HOUR = 60 * 60 * 1000;

/** Avisos do service worker: "pronto para uso offline" e "nova versão disponível". */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // Procura atualizações de hora em hora enquanto o app estiver aberto.
      if (registration) setInterval(() => void registration.update(), HOUR);
    },
  });

  // O aviso de "pronto para offline" é só informativo: some sozinho.
  useEffect(() => {
    if (!offlineReady) return;
    const t = setTimeout(() => setOfflineReady(false), 6000);
    return () => clearTimeout(t);
  }, [offlineReady, setOfflineReady]);

  if (!needRefresh && !offlineReady) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-lg dark:bg-panel-2-dark"
    >
      {needRefresh ? (
        <>
          <RefreshCw className="size-5 shrink-0 text-brand-400" aria-hidden />
          <span className="flex-1">Nova versão disponível.</span>
          <button
            type="button"
            onClick={() => void updateServiceWorker(true)}
            className="rounded-full bg-brand-600 px-3 py-1.5 font-medium hover:bg-brand-700"
          >
            Atualizar
          </button>
          <button
            type="button"
            onClick={() => setNeedRefresh(false)}
            className="grid size-8 place-items-center rounded-full hover:bg-white/10"
            aria-label="Depois"
          >
            <X className="size-4" aria-hidden />
          </button>
        </>
      ) : (
        <>
          <WifiOff className="size-5 shrink-0 text-brand-400" aria-hidden />
          <span className="flex-1">Pronto para usar sem internet.</span>
          <button
            type="button"
            onClick={() => setOfflineReady(false)}
            className="grid size-8 place-items-center rounded-full hover:bg-white/10"
            aria-label="Fechar aviso"
          >
            <X className="size-4" aria-hidden />
          </button>
        </>
      )}
    </div>
  );
}
