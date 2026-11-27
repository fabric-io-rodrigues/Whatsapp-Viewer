import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';

export function PrivacyPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-4 px-4 py-8 leading-relaxed sm:py-12">
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-sm text-brand-700 hover:underline dark:text-brand-400"
      >
        <ArrowLeft className="size-4" aria-hidden /> Voltar
      </Link>
      <h1 className="text-2xl font-bold tracking-tight">Privacidade</h1>
      <p>
        O WhatsApp Viewer roda inteiramente no seu navegador. Não existe servidor: os arquivos que
        você abre <strong>nunca saem do seu dispositivo</strong>.
      </p>
      <ul className="list-disc space-y-2 pl-6">
        <li>Sem cadastro, sem analytics, sem anúncios, sem rastreadores.</li>
        <li>Nenhum script, fonte ou imagem é carregado de outros sites.</li>
        <li>
          Uma política de segurança (CSP) impede a página de enviar dados para qualquer endereço
          externo.
        </li>
        <li>
          As conversas importadas ficam guardadas apenas no armazenamento local deste navegador,
          para você não precisar reenviar os arquivos. Você pode apagar tudo a qualquer momento.
        </li>
      </ul>
      <p>
        Quer conferir? Depois de abrir o site uma vez, ative o modo avião: tudo continua
        funcionando.
      </p>
    </article>
  );
}
