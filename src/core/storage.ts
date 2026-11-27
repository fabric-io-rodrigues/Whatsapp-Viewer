import { db } from '@/core/db';
import { clearAllMediaFiles, deleteMediaFiles } from '@/core/media/mediaStore';

const ME_KEY = 'me';

/** Remove uma conversa e todas as suas mídias. */
export async function deleteChat(chatId: string): Promise<void> {
  await db.transaction('rw', [db.chats, db.messages, db.media], async () => {
    await db.messages.where('chatId').equals(chatId).delete();
    await db.media.where('chatId').equals(chatId).delete();
    await db.chats.delete(chatId);
  });
  await deleteMediaFiles(db, chatId);
}

/** Apaga tudo que o app guardou neste navegador. */
export async function clearAllData(): Promise<void> {
  await db.transaction('rw', [db.chats, db.messages, db.media, db.mediaBlobs, db.kv], async () => {
    await Promise.all([
      db.chats.clear(),
      db.messages.clear(),
      db.media.clear(),
      db.mediaBlobs.clear(),
      db.kv.clear(),
    ]);
  });
  await clearAllMediaFiles();
}

export interface StorageUsage {
  usage: number;
  quota: number;
  persisted: boolean;
}

export async function getStorageUsage(): Promise<StorageUsage | null> {
  try {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    const persisted = (await navigator.storage.persisted?.()) ?? false;
    return { usage, quota, persisted };
  } catch {
    return null;
  }
}

/** Nome do participante que é "eu" (global). */
export async function getMe(): Promise<string | null> {
  const row = await db.kv.get(ME_KEY);
  return typeof row?.value === 'string' ? row.value : null;
}

export async function setMe(name: string | null): Promise<void> {
  if (name) await db.kv.put({ key: ME_KEY, value: name });
  else await db.kv.delete(ME_KEY);
}

export { ME_KEY };
