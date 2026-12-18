# Aqui é Rio Preto · site + notícias

Site da página **[@aquieriopreto](https://www.instagram.com/aquieriopreto/)**: humor, fatos e informação de São José do Rio Preto (SP).

São três frentes: apresentar a marca, vender publicidade (o WhatsApp é a conversão principal) e publicar as notícias da cidade na seção **Acontece**, que é alimentada por um painel próprio (`/painel`) com banco no Supabase.

Desenvolvido por **CMK Cogit**.

## Stack

| | |
|---|---|
| Build | [Vite 8](https://vite.dev) (várias páginas) + TypeScript (strict) |
| Animação | [GSAP 3](https://gsap.com) (ScrollTrigger + SplitText), View Transitions entre páginas |
| Rolagem suave | [Lenis](https://lenis.darkroom.engineering), sincronizado com o ticker do GSAP |
| Banco, login e imagens | [Supabase](https://supabase.com) (Postgres com RLS, Auth, Storage) |
| Funções | Vercel Functions em `api/` (matéria com SEO, sitemap, clima, seguidores) |
| Fontes | Bricolage Grotesque (títulos, auto-hospedada e recortada) + Inter Variable (texto) |

Sem framework de UI: HTML em parciais, CSS puro com tokens e módulos TS pequenos, um por comportamento.

## Páginas

| Endereço | O que é |
|---|---|
| `/` | Home: hero compacto e, já na primeira tela, o painel "O que rola em Rio Preto hoje" com as últimas notícias |
| `/acontece/` | Todas as notícias: busca, filtro por categoria, "carregar mais" |
| `/acontece/<slug>/` | Matéria. A função `api/materia.ts` injeta título, descrição, imagem e JSON-LD no HTML, então o link compartilhado no WhatsApp/Facebook mostra a prévia certa |
| `/parceiros/` | Parceiros: cards com logo, ramo, benefício e ícones só dos contatos preenchidos; busca e filtro por ramo; chamada "Seja parceiro" |
| `/parceiros/<slug>/` | Perfil do parceiro. A função `api/parceiro.ts` injeta título, descrição, logo/foto, texto e JSON-LD (`LocalBusiness` com Instagram/site em `sameAs`) no HTML. Traz contato, horário, benefício com código para copiar, as matérias ligadas a ele e outros parceiros |
| `/sobre/`, `/conteudo/`, `/anuncie/`, `/como-funciona/`, `/sugestoes/` | Páginas institucionais com paginação entre elas (a sequência vai de Notícias 01 e Parceiros 02 até Sugestões 07) |
| `/painel/` | Painel de notícias (fora do Google: `noindex`) |
| `/sitemap.xml` | Gerado na hora com as matérias publicadas |
| `/news-sitemap.xml` | Sitemap do Google Notícias (matérias das últimas 48 h) |
| `/feed.xml` | RSS das últimas 50 matérias |

**Onde o Acontece aparece:**
- No cabeçalho: "Início" é o primeiro link e "Acontece" fica em vermelho, com o selo "Agora". No celular e no tablet, um botão vermelho "Acontece" fica ao lado do WhatsApp, e o menu também destaca o Acontece.
- **"O que acontece agora"** (botão vermelho no cabeçalho): aparece quando há matéria urgente que o visitante ainda não leu e leva direto a ela. A matéria conta como lida quando a página dela abre (não no clique); a partir daí o botão some para aquele visitante (ids guardados em `localStorage`, `arp:urgent-seen`). Uma nova urgente faz o botão voltar; com várias, mostra a mais recente ainda não lida. No desktop largo fica na linha do cabeçalho; abaixo de 1560 px fica pendurado logo abaixo dele, centralizado (`src/news/urgent.ts`).
- Na faixa do topo, em todas as páginas:
  - **Vermelha "Agora"** quando há uma matéria marcada como urgente no painel (pode ter hora para sair sozinha) que o visitante ainda não abriu. Depois que ele abre a matéria, a faixa vermelha some para ele (mesmo registro do "O que acontece agora") e volta quando sai outra urgente.
  - **Escura "Últimas"** com a matéria comum mais recente quando não há urgente a ler. Ela some dentro do próprio Acontece, onde as notícias já estão na tela.
  - Quem fechar a faixa não a vê de novo até sair outra matéria (vale até fechar o navegador).
- Nas páginas: as últimas notícias aparecem na home (primeira tela) e em Conteúdo ("Saiu agora no Acontece").
- **Painel de notícias**: link discreto no rodapé (`/painel/`), fora do Google.

## Rodando

Requer Node 20.19+ (ou 22.12+).

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

```bash
npm run preview
```

`npm run build` roda `tsc --noEmit` antes do `vite build`; a saída vai para `dist/`.

## Onde mexer

**Dados da marca: `src/config.ts`.** Nome, @, WhatsApp, números, coordenadas da cidade e o crédito do rodapé ficam num lugar só. O plugin em `vite.config.ts` injeta esses valores no HTML durante o build:

| Token no HTML | Vira |
|---|---|
| `{{site.whatsapp.display}}` | `(17) 99237-8244` |
| `{{wa:Texto da mensagem}}` | link `wa.me` com a mensagem pronta |
| `{{year}}` | ano atual |
| `{{credit:open}}…{{credit:close}}` | link do crédito (ou `<span>` se `credit.url` estiver vazio) |

Um token desconhecido derruba o build de propósito, para nenhum `{{…}}` vazar para produção.

```
index.html, sobre/, conteudo/, anuncie/,     cascas das páginas (<head>, SEO e ordem das seções)
  como-funciona/, sugestoes/, acontece/, parceiros/, 404.html, painel/
api/                       funções da Vercel: materia, parceiro, sitemap, clima, instagram, cron/instagram-refresh
supabase/
  schema.sql               banco completo (tabelas, RLS, storage, categorias, editor inicial)
  tests/                   stub do Supabase + testes de RLS
  seeds/                   cadastros prontos para colar no SQL Editor (ex.: parceiro CMK Cogit)
src/
  config.ts                dados da marca (fonte única)
  main.ts                  ordem de inicialização do site
  partials/                header, menu, preloader, footer, ícones (sprite SVG)
    layout/                head, topo (faixa "Agora" + header), hero das páginas, paginação
    sections/              hero, agora (notícias da home), explore, sobre, conteudo, anuncie, processo, instagram…
  news/                    Acontece: busca no Supabase, cards, lista, matéria, faixa "Agora"
  parceiros/               Parceiros: lista, perfil, contatos (só os preenchidos), quadro na matéria
  painel/                  Painel de notícias (login, editor, lista, categorias, parceiros, importar, ajustes)
  lib/                     acesso REST ao Supabase e sanitização de HTML
  modules/                 um comportamento por arquivo (hero, intro, stack, briefing, weather, stats…)
  styles/                  tokens, base, chrome, hero, sections, pages (páginas, notícias, matéria), parceiros, footer, motion
public/                    logo, capivara, favicons, og.jpg, manifest, robots, fontes
```

## O que tem no site

1. **Preloader** (só na primeira visita da sessão): capivara, letreiro e contador de seguidores; a cortina sobe com a borda curva.
2. **Hero compacto**: letreiro que se ajusta à tela, capivara com anel de texto, seguidores e clima ao vivo. Logo abaixo, o painel de notícias já aparece na primeira tela, convidando a rolar.
3. **Acontece**: notícias do painel, com destaque, categorias, busca e matérias relacionadas. Sem notícias publicadas, aparece um aviso (o site nunca inventa conteúdo).
4. **Páginas institucionais** com paginação animada entre elas e transição de página "tela que sobe".
5. **Anuncie**: formatos + **montador de pedido** com 6 perguntas (objetivo, formatos, quando, material, ramo, contato). O Instagram do negócio é obrigatório: sem ele o botão não abre o WhatsApp e mostra o aviso no campo. Toda opção "Outro" abre uma caixa de texto, e a mensagem do WhatsApp pode ser editada à mão antes de enviar.
6. **No Instagram**: celular com o perfil em HTML/CSS, capas das últimas matérias, botão "Seguir" que vira "Seguindo" com coraçõezinhos e contador de seguidores.
7. **Conteúdo**: os sete assuntos (carrossel horizontal), os formatos do perfil (Reels, feed, Stories, Destaques, Acontece, Direct), o bloco do Instagram e as últimas notícias.
8. **Sugestões**:
   - O que vale mandar, em seis tipos.
   - **Montador de sugestão**: tipo, onde e quando, o que aconteceu, foto/vídeo e crédito ou anonimato. O botão copia a mensagem e abre o Direct; o Instagram não aceita texto preenchido pelo link, por isso a cópia. A mensagem também pode ser editada à mão.
   - Dicas para mandar bem, o que acontece depois e dúvidas.
9. **Dúvidas** (accordion nativo `<details>`), **CTA** final e rodapé que se revela por baixo da página.

### "Tela que sobe"

As seções `[data-stack]` ficam presas enquanto a próxima sobe por cima (com sombra e leve redução de escala), os passos empilham por `position: sticky` e o rodapé aparece por baixo do conteúdo. No celular e em telas baixas o empilhamento vira rolagem normal com revelações.

### Assinatura "E em V"

O traço vertical do **E** ganha um corte em V lateral. Não existe fonte gratuita com esse desenho que desse para usar com segurança de licença, então ele é uma assinatura da marca feita em CSS (`.ev` em `src/styles/base.css`): um `clip-path` controlado pela variável `--ev-x`. Por isso ele anima (o V "abre" quando o título entra) e funciona com qualquer fonte. Para usar: `<span class="ev">E</span>`.

## Qualidade

- **Acessibilidade**: axe-core sem problemas sérios ou críticos (WCAG 2 A/AA) em todas as páginas, no celular e no desktop. Link de pular para o conteúdo, menu com `inert`/Escape/gestão de foco, contraste AA.
- **Movimento reduzido**: com `prefers-reduced-motion` não há preloader, pin nem scrub; o conteúdo aparece direto.
- **Sem JavaScript**: todo o conteúdo institucional fica visível; há um fallback de 4 s caso o script falhe.
- **Responsivo**: validado em 360, 390, 768, 1024, 1366 e 1920 px em todas as páginas, sem rolagem horizontal. O painel vira app com barra inferior no celular.
- **Segurança**: o banco só mostra matérias publicadas (rascunho e agendada não abrem nem pelo endereço); gravar exige usuário da lista de editores; HTML das matérias passa por sanitização; cabeçalhos de segurança no `vercel.json`.

## Supabase: configuração (uma vez só)

1. **Banco**: no Supabase, abra **SQL Editor**, cole todo o `supabase/schema.sql` e rode. Ele cria tabelas (incluindo `partners`, dos parceiros), regras de acesso (RLS), o bucket de imagens `midia` e as categorias iniciais. Pode rodar de novo sem perder nada: **quem já tinha o banco precisa rodar de novo para ligar os Parceiros** (até lá, o painel avisa "Falta atualizar o banco" e o site mostra a página vazia, sem erro).
2. **Usuário do painel**: em **Authentication → Users → Add user**, crie `dev.aquiriopreto@gmail.com` com uma senha e marque **Auto Confirm User**. Depois rode **de novo** o `schema.sql` (o final do arquivo libera esse e-mail como editor). Para liberar outra pessoa:
   ```sql
   insert into public.editors (user_id, email, name)
   select id, email, 'Nome' from auth.users where email = 'pessoa@exemplo.com';
   ```
3. **Endereços**: em **Authentication → URL Configuration**, coloque o domínio do site em *Site URL* e adicione `https://SEU-DOMINIO/painel/` em *Redirect URLs* (é para onde vai o link de "Esqueci minha senha").
4. **Cadastro fechado**: em **Authentication → Sign In / Providers**, desligue *Allow new users to sign up*. Só entra quem vocês criarem.

## Variáveis de ambiente (Vercel → Settings → Environment Variables)

| Variável | Obrigatória | Para quê |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | sim | Endereço do projeto Supabase. A integração Supabase ↔ Vercel já cria |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | sim | Chave **pública** (`sb_publishable_…` ou a anon antiga). A integração já cria |
| `SUPABASE_SECRET_KEY` (ou `SUPABASE_SERVICE_ROLE_KEY`) | para seguidores automáticos | Só as funções do servidor usam, para guardar o token do Instagram. Nunca vai para o navegador |
| `IG_ACCESS_TOKEN` | para seguidores automáticos | Token do Instagram (ver abaixo). Só precisa na primeira vez |
| `CRON_SECRET` | para seguidores automáticos | Qualquer texto longo e aleatório. Protege a renovação semanal do token |
| `OPEN_METEO_API_KEY` | não | Só se contratarem o plano comercial do Open-Meteo |
| `SITE_URL` | não | Endereço público do site (ex.: `https://www.aquieriopreto.com.br`). Sem ela, o site usa o domínio de produção que a própria Vercel informa (`VERCEL_PROJECT_PRODUCTION_URL`, com "Automatically expose System Environment Variables" ligado) |
| `GOOGLE_SITE_VERIFICATION` | não | Código da verificação por **tag HTML** do Google Search Console (só o valor de `content="…"`). Não precisa se verificar por DNS |
| `BING_SITE_VERIFICATION` | não | Mesmo, para o Bing Webmaster Tools (`msvalidate.01`) |

Também valem os nomes `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY`. **Depois de criar ou mudar variáveis, faça um novo deploy**: a URL e a chave pública entram no site na hora do build. O build recusa de propósito uma chave secreta no lugar da pública.

## Painel de notícias (`/painel`)

**Como chegar**: `https://SEU-DOMINIO/painel/` (há também um link discreto "Painel de notícias" no rodapé). Login por e-mail e senha; a tela explica o que é, mostra erros claros ("E-mail ou senha incorretos", "Muitas tentativas…") e tem **Esqueci minha senha**. Não existe cadastro aberto: quem administra cria os editores (ver abaixo).

**Barra do painel no site**: depois de entrar no painel uma vez, o navegador fica lembrado e, navegando pelo site, aparece embaixo uma barrinha com **Nova publicação**, **Editar esta matéria** (dentro de uma matéria) e **Abrir o painel** (o "×" esconde nesta aba). Para leitores nada aparece: o site só verifica se existe a chave `arp-painel` no `localStorage`; o supabase-js e o código da barra (`src/news/redacao-bar.ts`, chunk separado) nem são baixados.

**Atalhos (deep links)**: `/painel/#/nova` (nova publicação), `/painel/#/editar/<id>`, `/painel/#/materia/<endereço>` (abre a matéria pelo slug; é o que a barra usa) e `/painel/#/ajuda` (passo a passo). Sem login, a tela de entrar avisa e abre o destino depois.

- **Publicações**: lista com filtros (rascunhos, agendadas, publicadas, urgentes), busca, botão rápido de "Urgente", ver no site, editar, excluir. Na primeira vez (nada publicado), mostra "Escreva sua primeira publicação" com 4 passos.
- **Nova publicação** (botão azul em destaque no menu; no computador a coluna da direita acompanha a rolagem, no celular e tablet Salvar e Prévia ficam numa barra fixa embaixo): título, linha fina, capa (arrasta a foto ou envia; o painel reduz para WebP antes de subir), corpo em blocos (texto com negrito/itálico/intertítulos/listas/citação/link, imagem, vídeo do YouTube ou post do Instagram, botão de link), categoria, autor, endereço. Publicar agora, agendar ou deixar em preparo. Urgente (faixa vermelha "Agora" e botão "O que acontece agora" no cabeçalho) e Destaque (card grande na home). Prévia, Ctrl+S e rascunho salvo no navegador se a internet cair. Depois de salvar, um aviso mostra **Ver no site** e onde a publicação aparece (home, `/acontece/`, endereço próprio e faixa "Agora" se urgente).
- **Categorias**: criar, renomear, reordenar (é a ordem dos filtros no site), excluir.
- **Parceiros** (`#/parceiros`): lista com filtros (no site, em preparo, destaques), busca, botão rápido de "Destacar", ver no site, editar, excluir. **Novo parceiro** (`#/parceiros/novo`) tem nome, chamada, ramo (vira filtro no site), logo com fundo branco/escuro/cor da marca (sem logo, o site mostra as iniciais), foto de capa, texto "Sobre" no **mesmo editor de blocos das matérias**, contatos (WhatsApp, Instagram, site, telefone, e-mail, TikTok, Facebook: cola do jeito que tiver, `@perfil`, link ou número, e o painel normaliza e confere na hora), endereço com link do mapa, horário, benefício para seguidores com código de cupom, "Em preparo"/"Publicar no site", destaque e endereço. Mostra ao vivo como fica o card, tem Prévia do perfil, Ctrl+S e rascunho salvo no navegador. **Campo vazio não aparece no site**: sem site, nenhum ícone de site. Na edição de uma matéria, o campo **Parceiro desta matéria** liga a notícia ao parceiro: a matéria ganha o quadro "Conteúdo em parceria com" e aparece no perfil dele em "Saiu no Aqui é Rio Preto". Atalhos: `#/parceiros/editar/<id>` e `#/parceiros/endereco/<slug>` (usado pela barra do painel no site, que mostra **Novo parceiro** e **Editar este parceiro** nas páginas de parceiros).
- **Importar** (desligado nesta primeira fase; para ligar, troque `importar: false` para `true` em `src/painel/features.ts`): traz matérias de uma base existente, sempre com revisão antes de gravar:
  - **WordPress**: Ferramentas → Exportar → Posts (arquivo `.xml`). Traz título, texto (parágrafos, imagens com legenda, vídeos do YouTube), resumo, data, categoria, autor e imagem destacada. Ignora páginas, anexos e lixeira.
  - **Planilha CSV** (`;` ou `,`), com modelo para baixar no próprio painel: `titulo;subtitulo;categoria;data;status;capa_url;autor;conteudo_html`.
  - **JSON**: lista de objetos com `title`, `subtitle`, `category`, `published_at`, `cover_url` e `html`.
  - Opções: importar tudo como rascunho (recomendado), criar categorias que faltam e copiar as capas para o Supabase. Reenviar o mesmo arquivo do WordPress não duplica nada.
- **Ajustes**: número de seguidores manual (usado enquanto o automático não estiver ligado), trocar senha, sair.
- **Como publicar** (`#/ajuda`): passo a passo dentro do painel (entrar, criar, capa, categoria, publicar/agendar/rascunho, onde aparece, urgente, editar, adicionar editor; o tópico de importar só aparece com o Importar ligado).

### "Esqueci minha senha" (configurar uma vez no Supabase)

O painel já tem o botão **Esqueci minha senha**: ele manda um link por e-mail que abre `/painel/` na tela "Criar nova senha". Falta só configurar o Supabase:

1. **Authentication → URL Configuration**
   - *Site URL*: `https://aquieriopreto.cmkcogit.com.br` (sem barra no final: o link do e-mail é montado a partir dele)
   - *Redirect URLs*: adicione `https://aquieriopreto.cmkcogit.com.br/painel/` (sem isso o link cai na página inicial em vez do painel).
2. **Authentication → Emails → Templates → Reset Password**
   - *Subject*: `Crie uma nova senha · Painel de notícias Aqui é Rio Preto`
   - *Message body*: cole todo o conteúdo de [`supabase/emails/redefinir-senha.html`](supabase/emails/redefinir-senha.html) e salve. O link do modelo é `{{ .SiteURL }}/painel/?token_hash={{ .TokenHash }}&type=recovery`; não troque essas partes.
3. **Authentication → Emails → SMTP Settings** (recomendado): o envio padrão do Supabase é só para testes, com limite baixo por hora e entrega só para e-mails da equipe do projeto. Ligue *Enable custom SMTP* com um provedor (Gmail com senha de app, Resend, Brevo…), *Sender name* `Aqui é Rio Preto`. Depois ajuste em **Authentication → Rate Limits** o limite de e-mails por hora.
4. **Testar**: abra `/painel/` → **Esqueci minha senha** → digite o e-mail → abra o e-mail → **Criar nova senha** → digite a senha nova duas vezes → entra no painel.

O link vale por 1 hora (Authentication → Providers → Email → *Email OTP Expiration*), funciona uma vez só e abre em qualquer aparelho (pediu no computador, pode abrir no celular): o painel confirma o `token_hash` com `verifyOtp`. Link vencido ou já usado mostra "Este link expirou ou já foi usado. Peça outro". Enquanto o modelo novo não for colado, o link padrão do Supabase continua funcionando, mas só no navegador em que foi pedido.

### Adicionar outro editor

1. Supabase → **Authentication → Users → Add user → Create new user**: e-mail + senha provisória, marque **Auto Confirm User**.
2. Supabase → **SQL Editor**:
   ```sql
   insert into public.editors (user_id, email, name)
   select id, email, 'Nome da pessoa' from auth.users where email = 'pessoa@exemplo.com';
   ```
3. Mande à pessoa o endereço `/painel/`, o e-mail e a senha provisória (ela troca em **Ajustes**).

Para tirar o acesso: `delete from public.editors where email = 'pessoa@exemplo.com';`. Sem a linha em `editors` a pessoa até entra, mas o painel mostra "Sem acesso de editor" e o banco (RLS) recusa qualquer gravação.

## SEO e Google Search Console

**O que já está no site**

- **Cada página**: `<title>` e descrição próprios, `canonical`, Open Graph e cartão do X/Twitter (imagem 1200×630), `robots` com `max-image-preview:large` (imagem grande no Google e no Discover), idioma `pt-BR`, região (`geo.*`) e link do RSS.
- **Dados estruturados (JSON-LD)**: na home, `NewsMediaOrganization` e `WebSite`. Nas páginas internas, `BreadcrumbList` (Início › Página). Em cada matéria, `NewsArticle` com autor, data de publicação e edição, imagem, seção, contagem de palavras, `BreadcrumbList` (Início › Acontece › Categoria › Matéria) e a organização como publisher.
- **Matéria pronta no HTML**: `/acontece/<endereço>/` sai do servidor (`api/materia.ts`) com título, linha fina, capa e **texto completo** já no HTML, além das metatags e do JSON-LD. O Google, o WhatsApp e o Facebook leem tudo sem depender de JavaScript. O texto do editor passa por uma lista fechada de tags, sem atributos nem scripts.
- **Endereços**: `/acontece/<endereço>` redireciona (308) para a versão com barra final, que é a canônica. `/index.html` vai para `/`. O mesmo vale para `/parceiros/<endereço>`. Matéria ou parceiro inexistente (ou em preparo) responde **404** com `noindex`. Os templates crus (`/acontece/materia.html`, `/parceiros/parceiro.html`), o `/painel/` e o `/api/` ficam fora do Google (`robots.txt` + `X-Robots-Tag`).
- **Mapas e feeds** (gerados na hora a partir do Supabase):
  - `/sitemap.xml`: páginas fixas + todas as matérias e parceiros publicados, com data de edição e capa (sitemap de imagens). Cache de 10 min.
  - `/news-sitemap.xml`: formato **Google Notícias**, só as matérias das últimas 48 h. Cache de 5 min.
  - `/feed.xml`: RSS com as últimas 50 matérias.
  - `/robots.txt` aponta os dois sitemaps.

**Antes de configurar**: com o domínio definitivo ligado na Vercel, cadastre `SITE_URL` com ele (ex.: `https://www.aquieriopreto.com.br`) e faça um novo deploy. Os endereços canônicos, os sitemaps e o JSON-LD usam esse valor; sem ele, valem o domínio de produção da Vercel e, por último, o de `src/config.ts`.

**Google Search Console (passo a passo)**

1. Acesse search.google.com/search-console → **Adicionar propriedade**.
2. Escolha uma das opções:
   - **Domínio** (recomendado, vale para `www` e sem `www`): o Google mostra um registro **TXT**; cadastre no DNS do domínio e clique em Verificar.
   - **Prefixo do URL** (`https://SEU-DOMINIO/`): escolha **Tag HTML**, copie só o valor de `content="…"`, cadastre na Vercel como `GOOGLE_SITE_VERIFICATION`, faça um novo deploy e clique em Verificar.
3. Em **Sitemaps**, envie `sitemap.xml` e `news-sitemap.xml`.
4. Em **Inspeção de URL**, teste a home e uma matéria e clique em **Solicitar indexação**.
5. Para conferir os dados estruturados: search.google.com/test/rich-results com o endereço de uma matéria.
6. **Google Notícias** (opcional): em publishercenter.google.com, cadastre a publicação com o mesmo domínio e o feed `/feed.xml`.

O Bing aceita importar a propriedade direto do Search Console (bing.com/webmasters → Importar), ou use `BING_SITE_VERIFICATION`.

## Clima e seguidores

**Clima** (chip do hero): usa o [Open-Meteo](https://open-meteo.com), que não pede chave nem cadastro. O site chama `/api/clima`, que consulta o Open-Meteo pelo servidor com cache de 15 minutos, então milhares de visitas viram poucas consultas. O plano gratuito é para uso não comercial; se o site for tratado como comercial, contrate o plano pago e coloque a chave em `OPEN_METEO_API_KEY` (o código já muda de endpoint sozinho). O chip se atualiza sozinho a cada 15 min (só com a aba visível) e guarda a última leitura no navegador. Se a API falhar, mostra essa leitura por até 3 h, sem o ponto "ao vivo" e com "medido às HHhMM"; sem leitura recente, o chip some.

**Seguidores** (preloader, hero, Sobre, Instagram): `/api/instagram` busca na **Instagram Graph API**, que é gratuita, com cache de 6 horas. Ordem de tentativa: Instagram → número digitado em *Painel → Ajustes* → número padrão de `src/config.ts`. Para ligar o automático (uma vez):

1. A conta @aquieriopreto precisa ser **Profissional** (Criador de conteúdo ou Empresa).
2. Em [developers.facebook.com](https://developers.facebook.com), crie um app do tipo *Business* e adicione o produto **Instagram → API setup with Instagram login**.
3. Em *Generate access tokens*, adicione a conta @aquieriopreto (quem tem a senha do Instagram autoriza) e gere o token.
4. Cole o token em `IG_ACCESS_TOKEN` na Vercel, crie `CRON_SECRET` e `SUPABASE_SECRET_KEY`, e faça o deploy.

O token vale 60 dias; a função `api/cron/instagram-refresh` renova toda segunda-feira e guarda o novo no Supabase (tabela `integrations`, que só a chave secreta lê).

## Deploy

Na Vercel o `vercel.json` já cuida de tudo: build `npm run build`, saída `dist`, funções em `api/`, endereços das matérias, sitemap, cron e cabeçalhos de segurança. Em outra hospedagem as páginas funcionam, mas a prévia de compartilhamento das matérias, o sitemap dinâmico e as funções dependem de equivalentes.

O endereço usado em canonical, imagem de compartilhamento, JSON-LD, sitemap e robots.txt vem da Vercel (domínio de produção do projeto) ou de `SITE_URL`. Ao trocar de domínio, basta marcar o novo como principal na Vercel e fazer um novo deploy.

## Testes

- `supabase/tests/`: stub do ambiente Supabase + testes de RLS em SQL (anônimo, editor, usuário logado sem cadastro, chave secreta) e `20_parceiros.sql` (parceiros: leitura pública só dos publicados, validação de Instagram/site/WhatsApp/cor/e-mail, endereço único, excluir parceiro solta as matérias). Rodam em qualquer Postgres 15+; as instruções estão no topo de cada arquivo.
- Na entrega, os fluxos foram testados de ponta a ponta num navegador real contra o banco com RLS: login (senha errada, usuário sem cadastro bloqueado também na API), categorias, upload de capa, publicar/agendar/rascunho, slug repetido, filtros, importação WordPress e CSV (sem duplicar no reenvio), ajustes, home/Acontece/busca/filtro, matéria com SEO no HTML, 404 de rascunho e de agendada, sitemap e montador de pedido.

## A confirmar com o cliente

- **Sugestões**: os seis tipos (incluindo pet perdido/achado e problema no bairro), a resposta "Posso mandar sem aparecer? Pode" e "a gente confere antes" descrevem como o perfil trabalha; o time precisa confirmar que é assim mesmo.
- **Números**: "18 mil publicações" foi lido de um print do perfil; vale conferir. Os 480 mil habitantes são do Censo IBGE 2022.
- **Textos**: formatos de anúncio, passos e respostas do FAQ são propostas de texto, não condições comerciais. Ajustar com o time antes de publicar.
- **Clima**: o plano gratuito do Open-Meteo é para uso não comercial (ver "Clima e seguidores").

## Licenças

- Bricolage Grotesque: SIL Open Font License 1.1 (`public/fonts/OFL-Bricolage-Grotesque.txt`). A versão em `public/fonts` é um recorte (tamanho óptico de display, pesos 600–800, latim); para regenerar, veja `scripts/build-display-font.sh`.
- Inter: SIL Open Font License 1.1 (via `@fontsource-variable/inter`).
- GSAP: licença padrão "no charge" da GreenSock/Webflow, incluindo os plugins.
- Marca, logo e capivara: propriedade do Aqui é Rio Preto.
