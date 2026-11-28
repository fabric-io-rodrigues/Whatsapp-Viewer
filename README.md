<div align="center">

<img src="public/pwa-192x192.png" alt="" width="88" height="88" />

# WhatsApp Viewer

**Veja suas conversas exportadas do WhatsApp — com fotos, áudios e vídeos — direto no navegador.**<br />
Abra vários `.zip` de uma vez. Nada é enviado para servidores.

[![Deploy](https://github.com/fabric-io-rodrigues/Whatsapp-Viewer/actions/workflows/deploy.yml/badge.svg)](https://github.com/fabric-io-rodrigues/Whatsapp-Viewer/actions/workflows/deploy.yml)
[![Release](https://img.shields.io/github/v/release/fabric-io-rodrigues/Whatsapp-Viewer?label=vers%C3%A3o)](https://github.com/fabric-io-rodrigues/Whatsapp-Viewer/releases)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green)](LICENSE)

### [🚀 Abrir o app](https://fabric-io-rodrigues.github.io/Whatsapp-Viewer/) &nbsp;·&nbsp; [✨ Ver com uma conversa de exemplo](https://fabric-io-rodrigues.github.io/Whatsapp-Viewer/#/importar?exemplo)

<sub>Sem cadastro, sem instalação. Funciona no celular e no computador — e também offline.</sub>

<br />

<img src="docs/screenshots/conversa-escuro.png" alt="Conversa em grupo no tema escuro, com fotos e legenda" width="100%" />

</div>

## Como fica

|                              Fotos, documentos, contatos, localização e áudio com onda sonora                              |                       Busca em todas as conversas, sem diferenciar acentos                       |
| :------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/conversa-claro.png" alt="Conversa no tema claro com contato, localização, áudio e documento" /> |        <img src="docs/screenshots/busca.png" alt="Busca global com termos destacados" />         |
|                                      **Galeria de mídia, documentos, áudios e links**                                      |                          **Vários arquivos de uma vez, com progresso**                           |
|                       <img src="docs/screenshots/galeria.png" alt="Galeria de mídia da conversa" />                        | <img src="docs/screenshots/importacao.png" alt="Tela de importação com a conversa de exemplo" /> |

<p align="center">
  <img src="docs/screenshots/celular-lista.png" alt="Lista de conversas no celular" width="260" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/celular-escuro.png" alt="Conversa no celular, tema escuro" width="260" />
</p>

<p align="center"><sub>Prints feitos com a conversa de exemplo do próprio app — nomes, fotos e áudios inventados.</sub></p>

## Como usar

1. **Exporte a conversa no WhatsApp** (com mídia):
   - **iPhone:** abra a conversa → toque no nome → _Exportar conversa_ → _Anexar mídia_.
   - **Android:** abra a conversa → ⋮ → _Mais_ → _Exportar conversa_ → _Incluir mídia_.
2. **Abra o [WhatsApp Viewer](https://fabric-io-rodrigues.github.io/Whatsapp-Viewer/)** e arraste um ou vários `.zip` (ou toque em _Selecionar arquivos_).
3. Pronto: todas as conversas aparecem na lista, e ficam salvas no seu aparelho para a próxima vez.

> Não tem um arquivo à mão? Use **[Ver uma conversa de exemplo](https://fabric-io-rodrigues.github.io/Whatsapp-Viewer/#/importar?exemplo)**.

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
npm run demo       # regenera a conversa de exemplo (public/demo)
npm run screenshots # regenera os prints do README (com o preview rodando)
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
