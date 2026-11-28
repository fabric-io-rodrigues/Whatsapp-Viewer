import { useParams, useSearchParams } from 'react-router';
import { ChatView } from '@/components/chat/ChatView';

/** /conversas/:chatId — `?m=<seq>` abre a conversa já na mensagem indicada. */
export function ChatPage() {
  const { chatId } = useParams();
  const [params] = useSearchParams();
  if (!chatId) return null;
  const m = params.get('m');
  const seq = m !== null && /^\d+$/.test(m) ? Number(m) : undefined;
  return <ChatView key={`${chatId}:${m ?? ''}`} chatId={chatId} initialSeq={seq} />;
}
