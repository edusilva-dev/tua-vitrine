# SEO e compartilhamento

A vitrine pública é a página que deve ser encontrada em buscadores e gerar boas prévias no
WhatsApp e nas redes sociais. As regras abaixo valem em runtime: `APP_URL` continua sendo
configuração de servidor, portanto as URLs absolutas não são congeladas no build.

## Metadados

- A marca é escrita "tua vitrine", sempre em minúsculas, inclusive em títulos e no início de
  frases. Nome, slogan e descrição ficam em `lib/brand.ts`, fonte única da grafia.
- O layout raiz define `metadataBase` a partir de `APP_URL`, título padrão com o modelo
  `%s | tua vitrine`, descrição e Open Graph em `pt_BR` com a imagem `/og`.
- A landing usa o título "tua vitrine | Catálogo online com pedidos pelo WhatsApp" e canonical `/`.
  A copy pública não promete trial na entrada padrão: `/cadastro` sem plano cai no Free.
- `/[slug]` gera metadados por loja em `modules/storefront/metadata.ts`: o título é o nome da loja.
  A descrição é o slogan; sem slogan, cita até três categorias com produto publicado (ou, sem
  categorias, os produtos mais recentes) via `listStoreHighlights`. A imagem é a foto do produto,
  o logo ou, na falta dos dois, `/og/{slug}`.
- O `<h1>` da vitrine sempre inclui o nome da loja, para não repetir o mesmo título em todas as
  vitrines sem slogan.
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

## Imagens de compartilhamento

`/og` (marca, cache de 1 dia) e `/og/{slug}` (nome e destaques da loja, cache de 1 hora) são
Route Handlers com `ImageResponse`, referenciados explicitamente nos metadados. Não use o arquivo
`opengraph-image`: metadados baseados em arquivo têm prioridade e sobrescreveriam o logo e as fotos
de produto definidos em `generateMetadata`. Lojas fora de `ACTIVE` retornam 404.

## Selo das lojas Free

O rodapé "Criado com tua vitrine" das lojas Free é um link para a landing, aberto em nova aba,
com `utm_source=vitrine&utm_medium=selo_free&utm_campaign=criado_com`. A landing classifica essas
visitas como origem `campaign`.

## Sitemap e robots

- `/sitemap.xml` lista a landing e todas as lojas `ACTIVE`, com `lastModified` da loja.
- `/robots.txt` libera a vitrine e bloqueia painel, Super Admin, API, `/vitrine` e o túnel do
  Sentry. Os bloqueios usam `$` ou `/` no fim para não atingir lojas cujo slug comece com o mesmo
  prefixo.
- Em deploys da Vercel fora de produção (previews e staging), o robots bloqueia tudo.
- Ambas as rotas são dinâmicas para não consultar o banco nem ler `APP_URL` durante o build.

## Google Search Console

- O domínio `usetuavitrine.com.br` está verificado como propriedade de domínio no Search Console
  por um registro TXT `google-site-verification=…` na raiz, no DNS da Vercel. Não remova esse
  registro: sem ele a propriedade perde a verificação.
- O sitemap enviado é `https://usetuavitrine.com.br/sitemap.xml`.
