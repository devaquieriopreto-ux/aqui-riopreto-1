/**
 * /feed.xml  →  (rewrite no vercel.json)  →  GET /api/feed
 * RSS 2.0 com as últimas 50 matérias do Acontece (Google, agregadores, leitores de RSS).
 * Cache de 10 min na Vercel.
 */
const env = (...names: string[]) => names.map((n) => process.env[n]?.trim()).find(Boolean) ?? '';
const SITE = (
  env('SITE_URL') ||
  (env('VERCEL_PROJECT_PRODUCTION_URL') ? `https://${env('VERCEL_PROJECT_PRODUCTION_URL')}` : '') ||
  'https://www.aquieriopreto.com.br'
).replace(/\/+$/, '');
const auth = (key: string): Record<string, string> => (key.startsWith('eyJ') ? { apikey: key, Authorization: `Bearer ${key}` } : { apikey: key });
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

type Item = { slug: string; title: string; subtitle: string | null; excerpt: string | null; published_at: string; cover_url: string | null; category_name: string | null; author_name: string | null };

export async function GET(): Promise<Response> {
  const base = env('VITE_SUPABASE_URL', 'SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL').replace(/\/+$/, '');
  const key = env('VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY');
  let posts: Item[] = [];
  if (base && key) {
    try {
      const res = await fetch(
        `${base}/rest/v1/post_feed?select=slug,title,subtitle,excerpt,published_at,cover_url,category_name,author_name&order=published_at.desc&limit=50`,
        { headers: auth(key), signal: AbortSignal.timeout(5000) },
      );
      if (res.ok) posts = await res.json();
    } catch {
      /* feed vazio (válido) */
    }
  }
  const items = posts.map((p) => {
    const url = `${SITE}/acontece/${esc(p.slug)}/`;
    const desc = p.subtitle || p.excerpt || '';
    const img = p.cover_url && /^https?:\/\//.test(p.cover_url) ? `<enclosure url="${esc(p.cover_url)}" type="image/${/\.png(\?|$)/i.test(p.cover_url) ? 'png' : /\.webp(\?|$)/i.test(p.cover_url) ? 'webp' : 'jpeg'}" length="0" />` : '';
    return [
      '<item>',
      `<title>${esc(p.title)}</title>`,
      `<link>${url}</link>`,
      `<guid isPermaLink="true">${url}</guid>`,
      `<pubDate>${new Date(p.published_at).toUTCString()}</pubDate>`,
      desc ? `<description>${esc(desc)}</description>` : '',
      p.category_name ? `<category>${esc(p.category_name)}</category>` : '',
      `<dc:creator>${esc(p.author_name || 'Aqui é Rio Preto')}</dc:creator>`,
      img,
      '</item>',
    ].join('');
  });
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '<channel>',
    '<title>Acontece — Aqui é Rio Preto</title>',
    `<link>${SITE}/acontece/</link>`,
    `<atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml" />`,
    '<description>O que está acontecendo em São José do Rio Preto agora: cidade, trânsito, clima, eventos e indicações.</description>',
    '<language>pt-br</language>',
    `<image><url>${SITE}/brand/logo-512.png</url><title>Acontece — Aqui é Rio Preto</title><link>${SITE}/acontece/</link></image>`,
    posts[0] ? `<lastBuildDate>${new Date(posts[0].published_at).toUTCString()}</lastBuildDate>` : '',
    ...items,
    '</channel>',
    '</rss>',
    '',
  ].join('\n');
  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=3600' },
  });
}
