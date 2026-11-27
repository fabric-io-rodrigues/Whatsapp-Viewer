# WhatsApp Viewer

Visualizador de conversas exportadas do WhatsApp que roda **100% no navegador**. Nenhum arquivo é enviado para servidores.

## Recursos (em desenvolvimento)

- Abrir **vários arquivos `.zip`** de uma vez e ver todas as conversas juntas
- Fotos, figurinhas, áudios, vídeos, GIFs, documentos e contatos dentro da conversa
- Busca em todas as conversas
- Conversas salvas apenas no próprio dispositivo (com opção de apagar tudo)
- Tema claro/escuro, layout para celular e instalação como app (PWA)

## Privacidade

- Sem servidor, sem cadastro, sem analytics.
- Nenhum recurso é carregado de outros sites.
- Uma Content-Security-Policy (`connect-src 'self'`) impede o envio de dados para fora.

## Como exportar uma conversa

- **iPhone:** abra a conversa → toque no nome → _Exportar conversa_ → _Anexar mídia_.
- **Android:** abra a conversa → ⋮ → _Mais_ → _Exportar conversa_ → _Incluir mídia_.

## Desenvolvimento

Requer Node.js 24+.

```bash
npm install
npm run dev        # servidor local
npm test           # testes
npm run lint       # ESLint
npm run build      # build de produção em dist/
```

O deploy no GitHub Pages é feito pelo workflow `.github/workflows/deploy.yml` a cada push na `main`.

## Licença

[MIT](LICENSE)
