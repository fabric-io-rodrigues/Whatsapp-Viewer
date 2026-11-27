import { memo, type ReactNode } from 'react';
import { tokenize, type Token } from '@/lib/whatsappFormat';

/** Renderiza texto com a formatação do WhatsApp (sem nunca interpretar HTML). */
export const FormattedText = memo(function FormattedText({ text }: { text: string }) {
  return <>{render(tokenize(text))}</>;
});

function render(tokens: Token[]): ReactNode[] {
  return tokens.map((t, i) => {
    switch (t.type) {
      case 'text':
        return t.text;
      case 'bold':
        return <strong key={i}>{render(t.children)}</strong>;
      case 'italic':
        return <em key={i}>{render(t.children)}</em>;
      case 'strike':
        return <s key={i}>{render(t.children)}</s>;
      case 'code':
        return (
          <code key={i} className="rounded bg-black/5 px-1 font-mono text-[0.9em] dark:bg-white/10">
            {t.text}
          </code>
        );
      case 'pre':
        return (
          <code key={i} className="font-mono text-[0.9em] whitespace-pre-wrap">
            {t.text}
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
            {t.text}
          </a>
        );
    }
  });
}
