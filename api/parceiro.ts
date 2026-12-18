/**
 * /parceiros/:slug  →  (rewrite no vercel.json)  →  GET /api/parceiro?slug=:slug
 *
 * Igual à matéria (api/materia.ts): devolve o template do perfil já com título, descrição,
 * imagem (Open Graph), JSON-LD de LocalBusiness e o texto no HTML. É o que o Google,
 * o WhatsApp e o Instagram leem quando alguém compartilha o perfil do parceiro.
 * Fica 60 s no cache da Vercel (edição aparece em até 1 min).
 */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const env = (...names: string[]) => names.map((n) => process.env[n]?.trim()).find(Boolean) ?? '';
const SITE = (
  env('SITE_URL') ||
  (env('VERCEL_PROJECT_PRODUCTION_URL') ? `https://${env('VERCEL_PROJECT_PRODUCTION_URL')}` : '') ||
  'https://www.aquieriopreto.com.br'
).replace(/\/+$/, '');
const auth = (key: string): Record<string, string> => (key.startsWith('eyJ') ? { apikey: key, Authorization: `Bearer ${key}` } : { apikey: key });

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const safeJson = (v: unknown) =>
  JSON.stringify(v).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`);
const httpUrl = (raw: unknown) => {
  if (typeof raw !== 'string') return '';
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
};
const str = (v: unknown) => (typeof v === 'string' ? v : '');

type Row = {
  id: string;
  slug: string;
  name: string;
  segment: string | null;
  tagline: string | null;
  logo_url: string | null;
  logo_bg: string | null;
  cover_url: string | null;
  cover_alt: string | null;
  body: unknown[];
  instagram: string | null;
  tiktok: string | null;
  facebook: string | null;
  website: string | null;
  whatsapp: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  maps_url: string | null;
  hours: string | null;
  perk: string | null;
  perk_code: string | null;
  is_featured: boolean;
  published_at: string | null;
  updated_at: string;
};
const COLUMNS =
  'id,slug,name,segment,tagline,logo_url,logo_bg,cover_url,cover_alt,body,instagram,tiktok,facebook,website,whatsapp,phone,email,address,maps_url,hours,perk,perk_code,is_featured,published_at,updated_at';

async function fetchPartner(slug: string) {
  const base = env('VITE_SUPABASE_URL', 'SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL').replace(/\/+$/, '');
  const key = env('VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY');
  if (!base || !key) return { configured: false as const };
  const res = await fetch(`${base}/rest/v1/partners?select=${COLUMNS}&slug=eq.${slug}&limit=1`, {
    headers: auth(key),
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`supabase ${res.status}`);
  return { configured: true as const, partner: ((await res.json()) as Row[])[0] ?? null };
}

const decode = (s: string) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&#x([\da-f]+);/gi, (_m, d: string) => String.fromCodePoint(parseInt(d, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

/**
 * Texto do perfil no HTML do servidor, em parágrafos simples (nenhuma tag do editor passa:
 * tudo vira texto escapado). No navegador o script redesenha com a formatação completa.
 */
function bodyHtml(blocks: unknown): { html: string; text: string } {
  if (!Array.isArray(blocks)) return { html: '', text: '' };
  const parts: string[] = [];
  const texts: string[] = [];
  for (const b of blocks as Record<string, unknown>[]) {
    if (!b || typeof b !== 'object') continue;
    if (b.type === 'text') {
      const plain = decode(
        str(b.html)
          .replace(/<(script|style|template|iframe|object|svg|math)\b[\s\S]*?<\/\1\s*>/gi, '')
          .replace(/<\/(p|h2|h3|li|blockquote)>|<br\s*\/?>/gi, '\n')
          .replace(/<[^>]*>/g, ''),
      );
      const paras = plain.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
      texts.push(...paras);
      if (paras.length) parts.push(`<div class="prose__text">${paras.map((p) => `<p>${esc(p)}</p>`).join('')}</div>`);
    } else if (b.type === 'image') {
      const src = httpUrl(b.url);
      if (src) parts.push(`<figure class="prose__figure"><img src="${esc(src)}" alt="${esc(str(b.alt))}" loading="lazy" decoding="async" />${str(b.caption) ? `<figcaption>${esc(str(b.caption))}</figcaption>` : ''}</figure>`);
    } else if (b.type === 'embed' || b.type === 'link') {
      const href = httpUrl(b.url);
      if (href) parts.push(`<p><a class="prose__link" href="${esc(href)}" rel="noopener nofollow">${esc(str(b.label) || href)}</a></p>`);
    }
  }
  return { html: parts.join(''), text: texts.join(' ') };
}

const fmtWa = (d: string) => {
  const m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : `+${d}`;
};

/** Contatos no HTML do servidor (o navegador troca pela versão com ícones). */
function contactsHtml(p: Row) {
  const items: [string, string][] = [];
  if (p.whatsapp) items.push([`https://wa.me/${p.whatsapp}`, `WhatsApp: ${fmtWa(p.whatsapp)}`]);
  if (p.instagram) items.push([`https://www.instagram.com/${p.instagram}/`, `Instagram: @${p.instagram}`]);
  if (p.website && httpUrl(p.website)) items.push([httpUrl(p.website), `Site: ${p.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}`]);
  if (p.phone) items.push([`tel:${p.phone.replace(/[^\d+]/g, '')}`, `Telefone: ${p.phone}`]);
  if (p.email) items.push([`mailto:${p.email}`, `E-mail: ${p.email}`]);
  if (p.tiktok) items.push([`https://www.tiktok.com/@${p.tiktok}`, `TikTok: @${p.tiktok}`]);
  if (p.facebook && httpUrl(p.facebook)) items.push([httpUrl(p.facebook), 'Facebook']);
  if (p.address) items.push([httpUrl(p.maps_url) || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.address}, São José do Rio Preto - SP`)}`, `Endereço: ${p.address}`]);
  return items.map(([href, label]) => `<li><a class="partner__contact" href="${esc(href)}" rel="noopener">${esc(label)}</a></li>`).join('');
}

const setAttr = (html: string, marker: string, attr: 'content' | 'href', value: string) =>
  html.replace(new RegExp(`<(meta|link)\\b[^>]*${marker}[^>]*>`), (tag) => tag.replace(new RegExp(`${attr}="[^"]*"`), () => `${attr}="${esc(value)}"`));
const slot = (html: string, name: string, value: string) =>
  html.replace(new RegExp(`<!--ssr:${name}-->[\\s\\S]*?<!--/ssr:${name}-->`), () => `<!--ssr:${name}-->${value}<!--/ssr:${name}-->`);

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const slug = (url.searchParams.get('slug') ?? '').toLowerCase();
  const fallback = () => Response.redirect(new URL(`/parceiros/parceiro.html?slug=${encodeURIComponent(slug)}`, url.origin), 307);

  const headers: Record<string, string> = {};
  const cookie = request.headers.get('cookie');
  if (cookie) headers.cookie = cookie;
  const bypass = env('VERCEL_AUTOMATION_BYPASS_SECRET');
  if (bypass) headers['x-vercel-protection-bypass'] = bypass;
  let html: string;
  try {
    const t = await fetch(new URL('/parceiros/parceiro.html', url.origin), { headers, signal: AbortSignal.timeout(4000) });
    if (!t.ok) return fallback();
    html = await t.text();
  } catch {
    return fallback();
  }

  let result: Awaited<ReturnType<typeof fetchPartner>>;
  try {
    result = SLUG.test(slug) ? await fetchPartner(slug) : { configured: true, partner: null };
  } catch {
    return fallback();
  }
  const respond = (body: string, status: number, sMaxAge: number) =>
    new Response(body, {
      status,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': `public, max-age=0, s-maxage=${sMaxAge}, stale-while-revalidate=300` },
    });

  if (!result.configured) return respond(html, 200, 60);
  const p = result.partner;
  if (!p) {
    html = html.replace(/<meta name="robots" content="[^"]*"/, '<meta name="robots" content="noindex"');
    return respond(slot(html, 'title', 'Parceiro não encontrado'), 404, 30);
  }

  const pageUrl = `${SITE}/parceiros/${p.slug}/`;
  const title = `${p.name} — Parceiros Aqui é Rio Preto`;
  const desc = (p.tagline || `${p.name}${p.segment ? ` (${p.segment})` : ''}, parceiro do Aqui é Rio Preto em São José do Rio Preto.`).slice(0, 300);
  const cover = httpUrl(p.cover_url);
  const logo = httpUrl(p.logo_url);
  const image = cover || logo || `${SITE}/og.jpg`;
  const body = bodyHtml(p.body);

  html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(title)}</title>`);
  html = html.replace(/(<meta name="description" content=")[^"]*"/, (_m, start: string) => `${start}${esc(desc)}"`);
  html = setAttr(html, 'data-canonical', 'href', pageUrl);
  html = setAttr(html, 'data-og="title"', 'content', p.name);
  html = setAttr(html, 'data-og="description"', 'content', desc);
  html = setAttr(html, 'data-og="url"', 'content', pageUrl);
  html = setAttr(html, 'data-og="image"', 'content', image);
  html = setAttr(html, 'data-og="image:alt"', 'content', cover ? p.cover_alt || p.name : `Logo ${p.name}`);
  html = setAttr(html, 'data-og="twitter:title"', 'content', p.name);
  html = setAttr(html, 'data-og="twitter:description"', 'content', desc);
  html = setAttr(html, 'data-og="twitter:image"', 'content', image);
  if (image !== `${SITE}/og.jpg`) html = html.replace(/<meta\b[^>]*data-og="image:(width|height|type)"[^>]*>\s*/g, '');
  // logo sem capa: cartão pequeno (quadrado) no X/WhatsApp fica melhor que a imagem esticada
  if (!cover && logo) html = html.replace(/(<meta name="twitter:card" content=")[^"]*"/, '$1summary"');

  const sameAs = [
    p.instagram ? `https://www.instagram.com/${p.instagram}/` : '',
    p.tiktok ? `https://www.tiktok.com/@${p.tiktok}` : '',
    httpUrl(p.facebook),
  ].filter(Boolean);
  const business: Record<string, unknown> = {
    '@type': 'LocalBusiness',
    '@id': `${pageUrl}#negocio`,
    name: p.name,
    description: desc,
    url: httpUrl(p.website) || pageUrl,
    image: [cover, logo].filter(Boolean),
    logo: logo || undefined,
    telephone: p.whatsapp ? `+${p.whatsapp}` : p.phone || undefined,
    email: p.email || undefined,
    sameAs: sameAs.length ? sameAs : undefined,
    address: p.address
      ? { '@type': 'PostalAddress', streetAddress: p.address, addressLocality: 'São José do Rio Preto', addressRegion: 'SP', addressCountry: 'BR' }
      : undefined,
    hasMap: httpUrl(p.maps_url) || undefined,
  };
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'ProfilePage', '@id': pageUrl, url: pageUrl, name: title, inLanguage: 'pt-BR', dateModified: p.updated_at, mainEntity: { '@id': `${pageUrl}#negocio` } },
      business,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Início', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: 'Parceiros', item: `${SITE}/parceiros/` },
          { '@type': 'ListItem', position: 3, name: p.name },
        ],
      },
    ],
  };
  html = slot(html, 'head', `<script type="application/ld+json">${safeJson(ld)}</script>${cover ? `<link rel="preload" as="image" href="${esc(cover)}" fetchpriority="high" />` : ''}`);
  html = slot(html, 'title', esc(p.name));
  html = slot(html, 'segment', esc(p.segment ?? ''));
  html = slot(html, 'tagline', esc(p.tagline ?? ''));
  html = slot(html, 'logo', logo ? `<span class="plogo partner__logo"><img src="${esc(logo)}" alt="Logo ${esc(p.name)}" /></span>` : '');
  html = slot(
    html,
    'body',
    body.html ||
      `<p class="partner__fallback">${esc(p.name)} é parceiro do Aqui é Rio Preto${p.segment ? ` em ${esc(p.segment.toLocaleLowerCase('pt-BR'))}` : ''}. Fale direto com eles pelos contatos desta página.</p>`,
  );
  html = slot(html, 'contacts', contactsHtml(p));
  html = slot(html, 'data', safeJson(p));
  return respond(html, 200, 60);
}
