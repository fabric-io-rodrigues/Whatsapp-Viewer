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

      <h2 className="pt-2 text-lg font-semibold">O que acontece com os seus arquivos</h2>
      <ul className="list-disc space-y-2 pl-6">
        <li>
          Os <code>.zip</code> são lidos no próprio navegador. As conversas ficam no banco local do
          navegador (IndexedDB) e as fotos, áudios e vídeos no armazenamento privado do site (OPFS),
          para você não precisar importar de novo.
        </li>
        <li>
          Esses dados só podem ser lidos por este site, neste navegador, neste aparelho. Outros
          sites, outros navegadores e outras pessoas não têm acesso.
        </li>
        <li>
          Você pode remover uma conversa (ícone de lixeira na conversa) ou apagar tudo em{' '}
          <Link to="/configuracoes" className="text-brand-700 underline dark:text-brand-400">
            Configurações
          </Link>
          . Os arquivos <code>.zip</code> originais não são alterados.
        </li>
        <li>
          Ao compartilhar um arquivo do WhatsApp com o app instalado (Android), ele vai direto para
          este armazenamento local e é apagado de lá assim que entra na fila de importação.
        </li>
      </ul>

      <h2 className="pt-2 text-lg font-semibold">O que o site não faz</h2>
      <ul className="list-disc space-y-2 pl-6">
        <li>Sem cadastro, sem analytics, sem anúncios, sem cookies de rastreamento.</li>
        <li>Nenhum script, fonte ou imagem é carregado de outros sites.</li>
        <li>
          Uma política de segurança (CSP) impede a página de enviar dados para qualquer endereço
          externo, e o conteúdo das conversas nunca é interpretado como código.
        </li>
        <li>
          Documentos de tipos que poderiam executar código (HTML, SVG, scripts…) são oferecidos
          apenas para download, nunca abertos como página.
        </li>
      </ul>

      <h2 className="pt-2 text-lg font-semibold">Quer conferir?</h2>
      <p>
        Depois de abrir o site uma vez, ative o modo avião: tudo continua funcionando, inclusive
        importar novos arquivos. O código-fonte é aberto e pode ser auditado no GitHub.
      </p>
    </article>
  );
}
