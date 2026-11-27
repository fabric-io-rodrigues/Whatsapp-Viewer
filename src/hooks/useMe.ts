import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/core/db';
import { ME_KEY } from '@/core/storage';

/** Nome global de "quem sou eu" (undefined enquanto carrega ou se não definido). */
export function useGlobalMe(): string | undefined {
  return useLiveQuery(async () => {
    const value = (await db.kv.get(ME_KEY))?.value;
    return typeof value === 'string' ? value : undefined;
  }, []);
}
