import { MessageCircle, ShieldCheck } from 'lucide-react';
import { Link, Outlet } from 'react-router';
import { ThemeToggle } from '@/components/ThemeToggle';

export function Layout() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 pt-[env(safe-area-inset-top)] backdrop-blur dark:border-white/10 dark:bg-panel-dark/90">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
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
      <main className="flex-1 pb-[env(safe-area-inset-bottom)]">
        <Outlet />
      </main>
    </div>
  );
}
