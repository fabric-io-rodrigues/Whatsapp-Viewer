import { MessageCircle, ShieldCheck, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Outlet, useMatch, useNavigate } from 'react-router';
import { ThemeToggle } from '@/components/ThemeToggle';
import { UpdatePrompt } from '@/components/UpdatePrompt';
import { useImportQueue } from '@/state/importQueue';

export function Layout() {
  const inChat = useMatch('/conversas/:chatId');
  const dragging = useGlobalFileDrop();

  return (
    <div className="flex h-dvh flex-col">
      <header
        className={`z-10 shrink-0 border-b border-slate-200 bg-white pt-[env(safe-area-inset-top)] dark:border-white/10 dark:bg-panel-dark ${
          inChat ? 'hidden md:block' : ''
        }`}
      >
        <div className="flex h-14 items-center gap-3 px-4">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <span className="grid size-8 place-items-center rounded-lg bg-brand-500 text-white">
              <MessageCircle className="size-5" aria-hidden />
            </span>
            <span>WhatsApp Viewer</span>
          </Link>
          <nav className="ml-auto flex items-center gap-1">
            <Link
              to="/privacidade"
              className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
            >
              <ShieldCheck className="size-4" aria-hidden />
              <span className="hidden sm:inline">Privacidade</span>
            </Link>
            <ThemeToggle />
          </nav>
        </div>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto">
        <Outlet />
      </main>

      <UpdatePrompt />

      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-brand-900/40 p-6 backdrop-blur-sm">
          <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-white bg-white/95 px-10 py-8 text-center shadow-xl dark:bg-panel-dark/95">
            <Upload className="size-10 text-brand-600" aria-hidden />
            <p className="mt-3 font-medium">Solte os arquivos para importar</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">.zip ou .txt exportados</p>
          </div>
        </div>
      )}
    </div>
  );
}

/** Aceita arquivos arrastados para qualquer lugar da janela e abre a importação. */
function useGlobalFileDrop(): boolean {
  const addFiles = useImportQueue((s) => s.addFiles);
  const navigate = useNavigate();
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');

    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth++;
      setDragging(true);
    };
    const onOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const files = Array.from(e.dataTransfer?.files ?? []);
      if (files.length > 0) {
        addFiles(files);
        navigate('/importar');
      }
    };

    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragover', onOver);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [addFiles, navigate]);

  return dragging;
}
