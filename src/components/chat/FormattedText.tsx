import { memo, type ReactNode } from 'react';
import { findMatches } from '@/core/text';
import { tokenize, type Token } from '@/lib/whatsappFormat';

/**
 * Renderiza texto com a formatação do WhatsApp (sem nunca interpretar HTML).
 * `highlight` destaca as ocorrências de um termo de busca (ignorando acentos).
 */
export const FormattedText = memo(function FormattedText({
  text,
  highlight,
}: {
  text: string;
  highlight?: string;
}) {
  return <>{render(tokenize(text), highlight)}</>;
});

/** Texto simples com o termo de busca destacado. */
export function Highlighted({ text, query }: { text: string; query?: string }): ReactNode {
  if (!query) return text;
  const ranges = findMatches(text, query);
  if (ranges.length === 0) return text;
  const out: ReactNode[] = [];
  let last = 0;
  ranges.forEach(([s, e], i) => {
    if (s > last) out.push(text.slice(last, s));
    out.push(
      <mark key={i} className="rounded-sm bg-amber-300/80 text-inherit dark:bg-amber-500/50">
        {text.slice(s, e)}
      </mark>,
    );
    last = e;
  });
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function render(tokens: Token[], hl: string | undefined): ReactNode[] {
  return tokens.map((t, i) => {
    switch (t.type) {
      case 'text':
        return <Highlighted key={i} text={t.text} query={hl} />;
      case 'bold':
        return <strong key={i}>{render(t.children, hl)}</strong>;
      case 'italic':
        return <em key={i}>{render(t.children, hl)}</em>;
      case 'strike':
        return <s key={i}>{render(t.children, hl)}</s>;
      case 'code':
        return (
          <code key={i} className="rounded bg-black/5 px-1 font-mono text-[0.9em] dark:bg-white/10">
            <Highlighted text={t.text} query={hl} />
          </code>
        );
      case 'pre':
        return (
          <code key={i} className="font-mono text-[0.9em] whitespace-pre-wrap">
            <Highlighted text={t.text} query={hl} />
          </code>
        );
      case 'link':
        return (
          <a
            key={i}
            href={t.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="break-all text-sky-700 underline underline-offset-2 dark:text-sky-400"
          >
            <Highlighted text={t.text} query={hl} />
          </a>
        );
    }
  });
}
