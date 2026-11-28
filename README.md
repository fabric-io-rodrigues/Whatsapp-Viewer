# WhatsApp Viewer

Visualizador de conversas exportadas do WhatsApp que roda **100% no navegador**. Nenhum arquivo é enviado para servidores.

**Acesse:** https://fabric-io-rodrigues.github.io/Whatsapp-Viewer/

## Recursos

- **Vários arquivos de uma vez** — arraste ou selecione N arquivos `.zip` (ou `.txt`), cada um com sua barra de progresso.
- **Todas as conversas juntas** — de todos os zips, numa lista só; exportações repetidas da mesma conversa são **mescladas** sem duplicar mensagens.
- **Mídias dentro da conversa** — fotos (com tela cheia), figurinhas, áudios com player próprio (1×/1,5×/2×), vídeos, GIFs, documentos (PDF com nº de páginas) e contatos (`.vcf`).
- **Busca** — em todas as conversas ou dentro de uma, sem diferenciar acentos, com filtro por tipo (fotos, documentos, links…) e por autor, e "ir para data".
- **Galeria** por conversa (mídia, documentos, áudios e links) e **dados da conversa** (estatísticas por participante, dias mais movimentados).
- **Guardado no aparelho** — as conversas ficam salvas localmente (IndexedDB + OPFS); abrir o site de novo não exige reimportar. Dá para apagar uma conversa ou tudo.
- **App instalável (PWA)** — funciona offline, avisa quando há nova versão; no Android, recebe o `.zip` direto do "Exportar conversa" do WhatsApp; no desktop, abre `.zip` com o app.
- Tema claro/escuro, layout para celular e desktop.
- Formatos: iOS e Android, em português, inglês e espanhol (12h/24h, dia/mês ou mês/dia).

## Privacidade

- Sem servidor, sem cadastro, sem analytics, sem cookies de rastreamento.
- Nenhum recurso é carregado de outros sites.
- Uma Content-Security-Policy (`connect-src 'self'`) impede o envio de dados para fora.
- O texto das conversas nunca é interpretado como HTML; documentos potencialmente perigosos só podem ser baixados.

## Como exportar uma conversa

- **iPhone:** abra a conversa → toque no nome → _Exportar conversa_ → _Anexar mídia_.
- **Android:** abra a conversa → ⋮ → _Mais_ → _Exportar conversa_ → _Incluir mídia_. Com o app instalado, escolha **WA Viewer** na lista de compartilhamento.

## Instalar como app

- **Android (Chrome):** menu ⋮ → _Instalar app_.
- **iPhone (Safari):** compartilhar → _Adicionar à Tela de Início_.
- **Desktop (Chrome/Edge):** ícone de instalação na barra de endereço.

## Desenvolvimento

Requer Node.js 24+.

```bash
npm install
npm run dev        # servidor local (sem CSP e sem service worker)
npm test           # testes (Vitest)
npm run lint       # ESLint
npm run build      # build de produção em dist/
npm run preview    # serve o build (com CSP e service worker)
npm run icons      # regenera os ícones do PWA a partir de public/favicon.svg
```

Estrutura principal:

| Pasta                           | Conteúdo                                                          |
| ------------------------------- | ----------------------------------------------------------------- |
| `src/core/parser`               | Leitura do `.txt` exportado (formatos, datas, anexos, marcadores) |
| `src/core/import`               | Importação no Web Worker (zip, mesclagem, mídias)                 |
| `src/core/db`, `src/core/media` | Banco local (Dexie) e armazenamento de mídias (OPFS)              |
| `src/core/search.ts`            | Busca                                                             |
| `src/components`                | Interface (conversa, mídias, galeria, importação)                 |
| `src/sw.ts`                     | Service worker (offline e compartilhamento)                       |

O deploy no GitHub Pages é feito pelo workflow `.github/workflows/deploy.yml` a cada push na `main`.

> Os testes usam apenas conversas **inventadas**. Nunca adicione conversas reais ao repositório.

## Licença

[MIT](LICENSE)
