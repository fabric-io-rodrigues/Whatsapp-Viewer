import { useLiveQuery } from 'dexie-react-hooks';
import { Download, ExternalLink, FileText, Phone, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { db } from '@/core/db';
import { readMedia } from '@/core/media/mediaStore';
import { useMediaUrl } from '@/hooks/useMediaUrl';
import { canOpenInline, fileExtension, friendlyFileName } from '@/lib/files';
import { formatBytes } from '@/lib/format';
import { parseVCard, type VCardContact } from '@/lib/vcard';
import { MissingMedia } from './VisualMedia';

interface DocProps {
  chatId: string;
  fileName: string;
  displayName?: string;
  pages?: number;
}

/** Documento: ícone com a extensão, nome, páginas, tamanho; abrir (se seguro) e baixar. */
export function DocumentMedia({ chatId, fileName, displayName, pages }: DocProps) {
  const media = useMediaUrl(chatId, fileName);
  const size = useLiveQuery(
    async () => (await db.media.get([chatId, fileName]))?.size,
    [chatId, fileName],
  );
  const name = friendlyFileName(fileName, displayName);
  const ext = fileExtension(name) || 'ARQ';
  const details = [
    pages !== undefined ? `${pages} ${pages === 1 ? 'página' : 'páginas'}` : null,
    size !== undefined ? formatBytes(size) : null,
    ext,
  ].filter(Boolean);

  if (media.status === 'missing' || media.status === 'lost') {
    return (
      <>
        <MissingMedia label="Documento não encontrado no arquivo" lost={media.status === 'lost'} />
        <p className="mb-1 truncate text-xs text-slate-500">{name}</p>
      </>
    );
  }

  return (
    <div className="-mx-1 mb-1 flex w-72 max-w-full items-center gap-3 rounded-md bg-black/5 p-2 dark:bg-white/5">
      <div className="relative grid h-11 w-9 shrink-0 place-items-center rounded bg-white text-slate-500 shadow-sm dark:bg-white/10 dark:text-slate-300">
        <FileText className="size-5" aria-hidden />
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded bg-red-600 px-1 text-[0.55rem] leading-tight font-bold text-white">
          {ext.slice(0, 4)}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm leading-snug font-medium break-words" title={name}>
          {name}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{details.join(' · ')}</p>
      </div>
      {media.url && (
        <div className="flex shrink-0 flex-col gap-1">
          {canOpenInline(name) && (
            <a
              href={media.url}
              target="_blank"
              rel="noopener noreferrer"
              className="grid size-8 place-items-center rounded-full text-slate-600 hover:bg-black/10 dark:text-slate-300 dark:hover:bg-white/10"
              aria-label={`Abrir ${name}`}
              title="Abrir"
            >
              <ExternalLink className="size-4" aria-hidden />
            </a>
          )}
          <a
            href={media.url}
            download={name}
            className="grid size-8 place-items-center rounded-full text-slate-600 hover:bg-black/10 dark:text-slate-300 dark:hover:bg-white/10"
            aria-label={`Baixar ${name}`}
            title="Baixar"
          >
            <Download className="size-4" aria-hidden />
          </a>
        </div>
      )}
    </div>
  );
}

/** Cartão de contato (.vcf): nome e telefones, com opção de baixar o arquivo. */
export function ContactMedia({ chatId, fileName }: { chatId: string; fileName: string }) {
  const media = useMediaUrl(chatId, fileName);
  const [contacts, setContacts] = useState<VCardContact[] | null>(null);

  // Lê o arquivo direto do armazenamento (fetch em blob: seria bloqueado pela CSP).
  useEffect(() => {
    let active = true;
    void readMedia(db, chatId, fileName)
      .then((blob) => (blob ? blob.text() : ''))
      .then((text) => active && setContacts(parseVCard(text)))
      .catch(() => active && setContacts([]));
    return () => {
      active = false;
    };
  }, [chatId, fileName]);

  if (media.status === 'missing' || media.status === 'lost')
    return (
      <MissingMedia label="Contato não encontrado no arquivo" lost={media.status === 'lost'} />
    );

  const fallbackName = friendlyFileName(fileName).replace(/\.vcf$/i, '');
  const list =
    contacts && contacts.length > 0 ? contacts : [{ name: fallbackName, phones: [], emails: [] }];

  return (
    <div className="-mx-1 mb-1 w-64 max-w-full space-y-2">
      {list.map((c, i) => (
        <div key={i} className="flex items-start gap-3 rounded-md bg-black/5 p-2 dark:bg-white/5">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-300 text-white dark:bg-slate-600">
            <UserRound className="size-6" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{c.name || fallbackName}</p>
            {c.org && <p className="truncate text-xs text-slate-500">{c.org}</p>}
            {c.phones.map((p) => (
              <p
                key={p}
                className="flex items-center gap-1 text-sm text-slate-600 dark:text-slate-300"
              >
                <Phone className="size-3.5 shrink-0" aria-hidden /> {p}
              </p>
            ))}
            {c.emails.map((e) => (
              <p key={e} className="truncate text-sm text-slate-600 dark:text-slate-300">
                {e}
              </p>
            ))}
          </div>
        </div>
      ))}
      {media.url && (
        <a
          href={media.url}
          download={friendlyFileName(fileName)}
          className="flex items-center justify-center gap-1 rounded-md py-1 text-sm font-medium text-brand-700 hover:bg-black/5 dark:text-brand-400 dark:hover:bg-white/5"
        >
          <Download className="size-4" aria-hidden /> Salvar contato
        </a>
      )}
    </div>
  );
}
