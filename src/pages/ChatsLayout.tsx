import { useLiveQuery } from 'dexie-react-hooks';
import { MessageCircle } from 'lucide-react';
import { Navigate, Outlet, useParams } from 'react-router';
import { ChatList } from '@/components/chat/ChatList';
import { db } from '@/core/db';

/**
 * Duas colunas no desktop (lista + conversa). No celular, mostra uma coisa por vez:
 * a lista em /conversas e a conversa em /conversas/:chatId.
 */
export function ChatsLayout() {
  const { chatId } = useParams();
  const count = useLiveQuery(() => db.chats.count(), []);

  if (count === undefined) return null;
  if (count === 0) return <Navigate to="/importar" replace />;

  return (
    <div className="flex h-full">
      <aside
        className={`h-full w-full shrink-0 border-r border-slate-200 bg-white md:w-80 lg:w-96 dark:border-white/10 dark:bg-panel-dark ${
          chatId ? 'hidden md:block' : 'block'
        }`}
      >
        <ChatList />
      </aside>
      <section className={`min-w-0 flex-1 ${chatId ? 'block' : 'hidden md:block'}`}>
        <Outlet />
      </section>
    </div>
  );
}

/** Painel direito quando nenhuma conversa está aberta (desktop). */
export function NoChatSelected() {
  return (
    <div className="grid h-full place-items-center bg-chat-bg p-8 text-center dark:bg-chat-bg-dark">
      <div className="max-w-sm text-slate-500 dark:text-slate-400">
        <MessageCircle className="mx-auto size-12 text-brand-600/60" aria-hidden />
        <p className="mt-3 font-medium text-slate-700 dark:text-slate-200">
          Selecione uma conversa
        </p>
        <p className="mt-1 text-sm">
          Todas as conversas dos arquivos importados aparecem na lista ao lado.
        </p>
      </div>
    </div>
  );
}
