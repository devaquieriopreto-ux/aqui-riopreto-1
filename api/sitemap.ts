/**
 * /sitemap.xml  →  (rewrite no vercel.json)  →  GET /api/sitemap
 * Páginas fixas + todas as matérias e parceiros publicados. Cache de 10 min na Vercel.
 */
const PAGES = ['/', '/acontece/', '/parceiros/', '/sobre/', '/conteudo/', '/anuncie/', '/como-funciona/', '/sugestoes/'];

const env = (...names: string[]) => names.map((n) => process.env[n]?.trim()).find(Boolean) ?? '';
/** Endereço público: SITE_URL → domínio de produção da Vercel → padrão. */
const SITE = (
  env('SITE_URL') ||
  (env('VERCEL_PROJECT_PRODUCTION_URL') ? `https://${env('VERCEL_PROJECT_PRODUCTION_URL')}` : '') ||
  'https://www.aquieriopreto.com.br'
).replace(/\/+$/, '');
const auth = (key: string): Record<string, string> => (key.startsWith('eyJ') ? { apikey: key, Authorization: `Bearer ${key}` } : { apikey: key });
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function GET(): Promise<Response> {
  const base = env('VITE_SUPABASE_URL', 'SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL').replace(/\/+$/, '');
  const key = env('VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY');
  let posts: { slug: string; title: string; updated_at: string; cover_url: string | null }[] = [];
  let partners: { slug: string; updated_at: string; cover_url: string | null; logo_url: string | null }[] = [];
  if (base && key) {
    const get = async <T>(path: string): Promise<T[]> => {
      try {
        const res = await fetch(`${base}/rest/v1/${path}`, { headers: auth(key), signal: AbortSignal.timeout(5000) });
        return res.ok ? ((await res.json()) as T[]) : [];
      } catch {
        return []; // só as páginas fixas
      }
    };
    [posts, partners] = await Promise.all([
      get<(typeof posts)[number]>('post_feed?select=slug,title,updated_at,cover_url&order=published_at.desc&limit=5000'),
      get<(typeof partners)[number]>('partners?select=slug,updated_at,cover_url,logo_url&order=name.asc&limit=2000'),
    ]);
  }
  const urls = [
    ...PAGES.map((p) => `<url><loc>${SITE}${p}</loc><changefreq>${p === '/' || p === '/acontece/' ? 'hourly' : p === '/parceiros/' ? 'weekly' : 'monthly'}</changefreq></url>`),
    ...posts.map((p) => {
      const img = p.cover_url && /^https?:\/\//.test(p.cover_url) ? `<image:image><image:loc>${esc(p.cover_url)}</image:loc></image:image>` : '';
      return `<url><loc>${SITE}/acontece/${esc(p.slug)}/</loc><lastmod>${esc(p.updated_at)}</lastmod>${img}</url>`;
    }),
    ...partners.map((p) => {
      const src = [p.cover_url, p.logo_url].find((u) => u && /^https?:\/\//.test(u));
      const img = src ? `<image:image><image:loc>${esc(src)}</image:loc></image:image>` : '';
      return `<url><loc>${SITE}/parceiros/${esc(p.slug)}/</loc><lastmod>${esc(p.updated_at)}</lastmod>${img}</url>`;
    }),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=3600' },
  });
}
