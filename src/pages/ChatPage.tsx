import { useParams } from 'react-router';
import { ChatView } from '@/components/chat/ChatView';

export function ChatPage() {
  const { chatId } = useParams();
  if (!chatId) return null;
  return <ChatView key={chatId} chatId={chatId} />;
}
