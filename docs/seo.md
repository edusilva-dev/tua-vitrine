# SEO e compartilhamento

A vitrine pública é a página que deve ser encontrada em buscadores e gerar boas prévias no
WhatsApp e nas redes sociais. As regras abaixo valem em runtime: `APP_URL` continua sendo
configuração de servidor, portanto as URLs absolutas não são congeladas no build.

## Metadados

- O layout raiz define `metadataBase` a partir de `APP_URL`, nome do produto, descrição e Open
  Graph padrão em `pt_BR`.
- A landing declara canonical `/`.
- `/[slug]` gera metadados por loja em `modules/storefront/metadata.ts`: título é o nome da loja,
  descrição é o slogan (quando o plano permite personalização) ou um texto padrão, imagem é o logo.
- Buscas e filtros (`q`, `category`, `available`, `variant`, `campaign`) usam canonical da vitrine
  base. A paginação sem filtros mantém `?page=N` no canonical.
- Lojas fora de `ACTIVE` não geram metadados e continuam retornando 404.

## Links de produto

Cada produto publicado tem a URL `/{slug}?produto={id}`. O nome no card é um link real para essa
URL; um clique comum abre o detalhe sem recarregar e atualiza a barra de endereço com
`history.replaceState`, e fechar o detalhe remove o parâmetro. Ctrl/Cmd+clique abre em nova aba.

Ao receber o parâmetro, o servidor carrega o produto com `findPublishedProduct`, que aceita
somente produto publicado, não arquivado e da própria loja; qualquer outro valor é ignorado e a
vitrine abre normalmente. O detalhe já abre na primeira renderização, o título/descrição/imagem
de compartilhamento passam a ser os do produto, e a visita conta uma visualização de produto com
origem `share`. A prévia do painel aceita o mesmo parâmetro, sem gerar métricas.

## Sitemap e robots

- `/sitemap.xml` lista a landing e todas as lojas `ACTIVE`, com `lastModified` da loja.
- `/robots.txt` libera a vitrine e bloqueia painel, Super Admin, API, `/vitrine` e o túnel do
  Sentry. Os bloqueios usam `$` ou `/` no fim para não atingir lojas cujo slug comece com o mesmo
  prefixo.
- Em deploys da Vercel fora de produção (previews e staging), o robots bloqueia tudo.
- Ambas as rotas são dinâmicas para não consultar o banco nem ler `APP_URL` durante o build.
