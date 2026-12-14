/**
 * /news-sitemap.xml  →  (rewrite no vercel.json)  →  GET /api/news-sitemap
 * Sitemap no formato do Google Notícias: só as matérias dos últimos 2 dias (regra do Google).
 * Cache de 5 min na Vercel.
 */
const env = (...names: string[]) => names.map((n) => process.env[n]?.trim()).find(Boolean) ?? '';
const SITE = (
  env('SITE_URL') ||
  (env('VERCEL_PROJECT_PRODUCTION_URL') ? `https://${env('VERCEL_PROJECT_PRODUCTION_URL')}` : '') ||
  'https://www.aquieriopreto.com.br'
).replace(/\/+$/, '');
const auth = (key: string): Record<string, string> => (key.startsWith('eyJ') ? { apikey: key, Authorization: `Bearer ${key}` } : { apikey: key });
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function GET(): Promise<Response> {
  const base = env('VITE_SUPABASE_URL', 'SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL').replace(/\/+$/, '');
  const key = env('VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY');
  let posts: { slug: string; title: string; published_at: string }[] = [];
  if (base && key) {
    const since = new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString();
    try {
      const res = await fetch(
        `${base}/rest/v1/post_feed?select=slug,title,published_at&published_at=gte.${encodeURIComponent(since)}&order=published_at.desc&limit=1000`,
        { headers: auth(key), signal: AbortSignal.timeout(5000) },
      );
      if (res.ok) posts = await res.json();
    } catch {
      /* sitemap vazio (válido) */
    }
  }
  const urls = posts.map(
    (p) =>
      `<url><loc>${SITE}/acontece/${esc(p.slug)}/</loc><news:news><news:publication><news:name>Aqui é Rio Preto</news:name><news:language>pt</news:language></news:publication><news:publication_date>${esc(p.published_at)}</news:publication_date><news:title>${esc(p.title)}</news:title></news:news></url>`,
  );
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=600' },
  });
}
