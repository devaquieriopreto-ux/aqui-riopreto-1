/**
 * /acontece/:slug  →  (rewrite no vercel.json)  →  GET /api/materia?slug=:slug
 *
 * Devolve o template da matéria já com título, descrição, imagem (Open Graph) e JSON-LD
 * preenchidos no servidor: é isso que o WhatsApp, Facebook e o Google leem ao compartilhar.
 * O texto da matéria vai junto em <script id="post-data"> e o navegador só desenha.
 * Fica 60 s no cache da Vercel (edição aparece em até 1 min).
 */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const env = (...names: string[]) => names.map((n) => process.env[n]?.trim()).find(Boolean) ?? '';
/** Endereço público: SITE_URL → domínio de produção da Vercel → padrão. */
const SITE = (
  env('SITE_URL') ||
  (env('VERCEL_PROJECT_PRODUCTION_URL') ? `https://${env('VERCEL_PROJECT_PRODUCTION_URL')}` : '') ||
  'https://www.aquieriopreto.com.br'
).replace(/\/+$/, '');
const auth = (key: string): Record<string, string> => (key.startsWith('eyJ') ? { apikey: key, Authorization: `Bearer ${key}` } : { apikey: key });

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** JSON seguro dentro de <script>: nada de "</script>" nem "<!--". */
const safeJson = (v: unknown) =>
  JSON.stringify(v).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`);

type Row = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  excerpt: string | null;
  cover_url: string | null;
  cover_alt: string | null;
  cover_credit: string | null;
  published_at: string;
  updated_at: string;
  is_featured: boolean;
  is_urgent: boolean;
  urgent_until: string | null;
  reading_minutes: number;
  author_name: string | null;
  category_id: number | null;
  body: unknown[];
  categories: { name: string; slug: string } | null;
};

async function fetchPost(slug: string) {
  const base = env('VITE_SUPABASE_URL', 'SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL').replace(/\/+$/, '');
  const key = env('VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY');
  if (!base || !key) return { configured: false as const };
  const select =
    'id,slug,title,subtitle,excerpt,cover_url,cover_alt,cover_credit,published_at,updated_at,is_featured,is_urgent,urgent_until,reading_minutes,author_name,category_id,body,categories(name,slug)';
  const res = await fetch(`${base}/rest/v1/posts?select=${select}&slug=eq.${slug}&limit=1`, {
    headers: auth(key),
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`supabase ${res.status}`);
  const row = ((await res.json()) as Row[])[0];
  if (!row) return { configured: true as const, post: null };
  const { categories, is_urgent, urgent_until, ...rest } = row;
  const post = {
    ...rest,
    urgent_now: is_urgent && (!urgent_until || new Date(urgent_until) > new Date()),
    category_slug: categories?.slug ?? null,
    category_name: categories?.name ?? null,
  };
  return { configured: true as const, post };
}

/* ------------------------------------------------------------------------------------------
 * Corpo da matéria em HTML no servidor: o Google, o Bing e quem está sem JavaScript leem o
 * texto completo direto do HTML. No navegador, o script redesenha o corpo com a versão rica.
 * Segurança: nada do HTML do editor passa direto. Só recriamos tags de uma lista fechada,
 * SEM atributos (exceto href http/https dos links, escapado); todo texto é escapado.
 * ---------------------------------------------------------------------------------------- */
const KEEP = new Set(['p', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'strong', 'b', 'em', 'i', 'u', 's', 'br', 'a']);
const RENAME: Record<string, string> = { b: 'strong', i: 'em', h1: 'h2', h4: 'h3' };
const httpUrl = (raw: string) => {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
};
const decodeEntities = (s: string) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&#x([\da-f]+);/gi, (_m, d: string) => String.fromCodePoint(parseInt(d, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

export function textHtmlToSafe(html: string): string {
  let out = '';
  const open: string[] = [];
  // remove blocos cujo conteúdo nunca é texto
  const clean = html.replace(/<(script|style|template|iframe|object|svg|math)\b[\s\S]*?<\/\1\s*>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  const re = /<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>|([^<]+)|</g;
  for (let m = re.exec(clean); m; m = re.exec(clean)) {
    if (m[3] !== undefined || m[0] === '<') {
      out += esc(decodeEntities(m[3] ?? '<'));
      continue;
    }
    const closing = m[0].startsWith('</');
    let tag = m[1]!.toLowerCase();
    tag = RENAME[tag] ?? tag;
    if (!KEEP.has(tag)) continue;
    if (tag === 'br') {
      if (!closing) out += '<br>';
      continue;
    }
    if (closing) {
      const i = open.lastIndexOf(tag);
      if (i === -1) continue;
      while (open.length > i) out += `</${open.pop()}>`;
      continue;
    }
    // <li> e <p> não se aninham: abrir um novo fecha o anterior (como o navegador faz)
    if ((tag === 'li' || tag === 'p') && open[open.length - 1] === tag) out += `</${open.pop()}>`;
    if (tag === 'a') {
      const href = httpUrl(decodeEntities(m[2]!.match(/href\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i)?.slice(2).find((v) => v !== undefined) ?? ''));
      if (!href) continue;
      out += `<a href="${esc(href)}" rel="noopener">`;
    } else out += `<${tag}>`;
    open.push(tag);
  }
  while (open.length) out += `</${open.pop()}>`;
  return out;
}

type BlockIn = { type?: unknown; html?: unknown; url?: unknown; alt?: unknown; caption?: unknown; credit?: unknown; label?: unknown };
const str = (v: unknown) => (typeof v === 'string' ? v : '');

export function blocksToHtml(blocks: unknown): string {
  if (!Array.isArray(blocks)) return '';
  return (blocks as BlockIn[])
    .map((b) => {
      if (!b || typeof b !== 'object') return '';
      if (b.type === 'text') {
        const h = textHtmlToSafe(str(b.html));
        return h.replace(/<[^>]+>/g, '').trim() ? `<div class="prose__text">${h}</div>` : '';
      }
      if (b.type === 'image') {
        const src = httpUrl(str(b.url));
        if (!src) return '';
        const cap = [str(b.caption) && esc(str(b.caption)), str(b.credit) && `<span class="prose__credit">Foto: ${esc(str(b.credit))}</span>`].filter(Boolean).join('');
        return `<figure class="prose__figure"><img src="${esc(src)}" alt="${esc(str(b.alt))}" loading="lazy" decoding="async" />${cap ? `<figcaption>${cap}</figcaption>` : ''}</figure>`;
      }
      if (b.type === 'embed' || b.type === 'link') {
        const href = httpUrl(str(b.url));
        if (!href) return '';
        return `<p><a class="prose__link" href="${esc(href)}" rel="noopener nofollow">${esc(str(b.label) || href)}</a></p>`;
      }
      return '';
    })
    .join('');
}

/** Texto puro (para contagem de palavras do JSON-LD). */
const plainText = (html: string) => decodeEntities(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

/** Troca o atributo content/href da tag que tem o marcador indicado. */
const setAttr = (html: string, marker: string, attr: 'content' | 'href', value: string) =>
  html.replace(new RegExp(`<(meta|link)\\b[^>]*${marker}[^>]*>`), (tag) =>
    tag.replace(new RegExp(`${attr}="[^"]*"`), () => `${attr}="${esc(value)}"`),
  );
// Sempre com função de troca: no texto de troca, "$&", "$'" e "$`" teriam significado especial
// (um título com "R$'..." bagunçaria a página).
const slot = (html: string, name: string, value: string) =>
  html.replace(new RegExp(`<!--ssr:${name}-->[\\s\\S]*?<!--/ssr:${name}-->`), () => `<!--ssr:${name}-->${value}<!--/ssr:${name}-->`);

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const slug = (url.searchParams.get('slug') ?? '').toLowerCase();
  const fallback = () => Response.redirect(new URL(`/acontece/materia.html?slug=${encodeURIComponent(slug)}`, url.origin), 307);

  // template estático (mesmo deploy). Repassa cookies/bypass para funcionar em previews protegidos.
  const headers: Record<string, string> = {};
  const cookie = request.headers.get('cookie');
  if (cookie) headers.cookie = cookie;
  const bypass = env('VERCEL_AUTOMATION_BYPASS_SECRET');
  if (bypass) headers['x-vercel-protection-bypass'] = bypass;
  let html: string;
  try {
    const t = await fetch(new URL('/acontece/materia.html', url.origin), { headers, signal: AbortSignal.timeout(4000) });
    if (!t.ok) return fallback();
    html = await t.text();
  } catch {
    return fallback();
  }

  let result: Awaited<ReturnType<typeof fetchPost>>;
  try {
    result = SLUG.test(slug) ? await fetchPost(slug) : { configured: true, post: null };
  } catch {
    return fallback();
  }

  const respond = (body: string, status: number, sMaxAge: number) =>
    new Response(body, {
      status,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': `public, max-age=0, s-maxage=${sMaxAge}, stale-while-revalidate=300`,
      },
    });

  if (!result.configured) return respond(html, 200, 60);
  const post = result.post;
  if (!post) {
    html = html.replace(/<meta name="robots" content="[^"]*"/, '<meta name="robots" content="noindex"');
    return respond(slot(html, 'title', 'Matéria não encontrada'), 404, 30);
  }

  const pageUrl = `${SITE}/acontece/${post.slug}/`;
  const title = `${post.title} — Aqui é Rio Preto`;
  const desc = (post.subtitle || post.excerpt || 'Notícias de São José do Rio Preto pelo Aqui é Rio Preto.').slice(0, 300);
  const image = post.cover_url && /^https?:\/\//.test(post.cover_url) ? post.cover_url : `${SITE}/og.jpg`;

  html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(title)}</title>`);
  html = html.replace(/(<meta name="description" content=")[^"]*"/, (_m, start: string) => `${start}${esc(desc)}"`);
  html = setAttr(html, 'data-canonical', 'href', pageUrl);
  html = setAttr(html, 'data-og="title"', 'content', post.title);
  html = setAttr(html, 'data-og="description"', 'content', desc);
  html = setAttr(html, 'data-og="url"', 'content', pageUrl);
  html = setAttr(html, 'data-og="image"', 'content', image);
  html = setAttr(html, 'data-og="image:alt"', 'content', post.cover_alt || post.title);
  html = setAttr(html, 'data-og="twitter:title"', 'content', post.title);
  html = setAttr(html, 'data-og="twitter:description"', 'content', desc);
  html = setAttr(html, 'data-og="twitter:image"', 'content', image);
  // tamanho/tipo só valem para a imagem padrão (og.jpg); a capa tem medidas próprias
  if (image !== `${SITE}/og.jpg`) html = html.replace(/<meta\b[^>]*data-og="image:(width|height|type)"[^>]*>\s*/g, '');
  const bodyHtml = blocksToHtml(post.body);
  const words = plainText(bodyHtml).split(' ').filter(Boolean).length;

  const org = {
    '@type': 'NewsMediaOrganization',
    '@id': `${SITE}/#org`,
    name: 'Aqui é Rio Preto',
    url: `${SITE}/`,
    logo: { '@type': 'ImageObject', url: `${SITE}/brand/logo-512.png`, width: 512, height: 512 },
  };
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'NewsArticle',
        '@id': `${pageUrl}#materia`,
        headline: post.title.slice(0, 110),
        description: desc,
        image: [image],
        datePublished: post.published_at,
        dateModified: post.updated_at,
        inLanguage: 'pt-BR',
        isAccessibleForFree: true,
        mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
        articleSection: post.category_name ?? undefined,
        wordCount: words || undefined,
        contentLocation: { '@type': 'City', name: 'São José do Rio Preto' },
        // autor pessoa quando há nome; senão a própria redação (organização)
        author: post.author_name ? { '@type': 'Person', name: post.author_name } : { '@id': `${SITE}/#org` },
        publisher: { '@id': `${SITE}/#org` },
      },
      org,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Início', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: 'Notícias', item: `${SITE}/acontece/` },
          ...(post.category_name && post.category_slug
            ? [{ '@type': 'ListItem', position: 3, name: post.category_name, item: `${SITE}/acontece/?categoria=${post.category_slug}` }]
            : []),
          { '@type': 'ListItem', position: post.category_name && post.category_slug ? 4 : 3, name: post.title },
        ],
      },
    ],
  };
  const head = [
    `<meta property="article:published_time" content="${esc(post.published_at)}" />`,
    `<meta property="article:modified_time" content="${esc(post.updated_at)}" />`,
    post.category_name ? `<meta property="article:section" content="${esc(post.category_name)}" />` : '',
    `<script type="application/ld+json">${safeJson(ld)}</script>`,
    post.cover_url && httpUrl(post.cover_url) ? `<link rel="preload" as="image" href="${esc(httpUrl(post.cover_url))}" fetchpriority="high" />` : '',
  ].join('');
  html = slot(html, 'head', head);
  html = slot(html, 'title', esc(post.title));
  html = slot(html, 'subtitle', esc(post.subtitle ?? ''));
  html = slot(html, 'body', bodyHtml);
  const cover = post.cover_url ? httpUrl(post.cover_url) : '';
  if (cover)
    html = slot(
      html,
      'cover',
      `<figure class="article__cover" data-article-cover><img src="${esc(cover)}" alt="${esc(post.cover_alt ?? '')}" decoding="async" fetchpriority="high" data-article-cover-img /><figcaption data-article-cover-cap${post.cover_credit ? '' : ' hidden'}>${post.cover_credit ? `Foto: ${esc(post.cover_credit)}` : ''}</figcaption></figure>`,
    );
  html = slot(html, 'data', safeJson(post));
  return respond(html, 200, 60);
}
