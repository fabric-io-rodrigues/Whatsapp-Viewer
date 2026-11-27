import { createDB } from './schema';

/** Instância única do banco local (thread principal ou worker). */
export const db = createDB();

export * from './schema';
