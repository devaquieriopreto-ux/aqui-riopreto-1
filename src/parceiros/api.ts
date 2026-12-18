import { rest, supabaseReady } from '../lib/supabase-rest';
import { FEED_COLUMNS, type FeedItem } from '../news/types';
import { CARD_COLUMNS, PARTNER_COLUMNS, type Partner, type PartnerCard } from './types';

export { supabaseReady };

const cleanTerm = (q: string) => q.replace(/["\\(),.:*%]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

/** Parceiros publicados (o RLS do banco esconde os rascunhos): destaques primeiro, depois A–Z. */
export async function fetchPartners(o: { segment?: string | null; q?: string | null; excludeId?: string | null; limit?: number; signal?: AbortSignal } = {}) {
  const p = new URLSearchParams({ select: CARD_COLUMNS, order: 'is_featured.desc,name.asc', limit: String(o.limit ?? 200) });
  if (o.segment) p.set('segment', `eq.${o.segment}`);
  if (o.excludeId) p.set('id', `neq.${o.excludeId}`);
  const term = o.q ? cleanTerm(o.q) : '';
  if (term) p.set('or', `(search.wfts(portuguese)."${term}",name.ilike."*${term}*",segment.ilike."*${term}*",tagline.ilike."*${term}*")`);
  const { data } = await rest<PartnerCard[]>(`partners?${p}`, { signal: o.signal });
  return data;
}

/** Ramos com pelo menos um parceiro publicado (viram os filtros), do maior para o menor. */
export async function fetchSegments() {
  const { data } = await rest<{ segment: string | null }[]>('partners?select=segment&segment=not.is.null');
  const count = new Map<string, number>();
  data.forEach((r) => r.segment && count.set(r.segment, (count.get(r.segment) ?? 0) + 1));
  return [...count.entries()]
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'pt-BR'));
}

export async function fetchPartner(slug: string) {
  const p = new URLSearchParams({ select: PARTNER_COLUMNS, slug: `eq.${slug}`, limit: '1' });
  const { data } = await rest<Partner[]>(`partners?${p}`);
  return data[0] ?? null;
}

/** Matérias ligadas ao parceiro ("Na mídia"). */
export async function fetchPartnerPosts(partnerId: string, limit = 4) {
  const p = new URLSearchParams({ select: FEED_COLUMNS, partner_id: `eq.${partnerId}`, order: 'published_at.desc', limit: String(limit) });
  const { data } = await rest<FeedItem[]>(`post_feed?${p}`);
  return data;
}

export type PostPartner = Pick<PartnerCard, 'slug' | 'name' | 'segment' | 'tagline' | 'logo_url' | 'logo_bg'>;

/** Parceiro ligado a uma matéria (caixa "Conteúdo em parceria com…"). Nulo se não houver. */
export async function fetchPostPartner(postSlug: string, signal?: AbortSignal) {
  const p = new URLSearchParams({ select: 'partners(slug,name,segment,tagline,logo_url,logo_bg)', slug: `eq.${postSlug}`, limit: '1' });
  const { data } = await rest<{ partners: PostPartner | null }[]>(`posts?${p}`, { signal, timeout: 5000 });
  return data[0]?.partners ?? null;
}
