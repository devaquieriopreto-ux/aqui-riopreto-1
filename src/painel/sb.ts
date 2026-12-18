import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL, supabaseReady } from '../lib/supabase-rest';
import type { Partner } from '../parceiros/types';

export { supabaseReady };

export type PostRow = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  excerpt: string | null;
  category_id: number | null;
  cover_url: string | null;
  cover_alt: string | null;
  cover_credit: string | null;
  body: unknown[];
  status: 'draft' | 'published';
  published_at: string | null;
  is_urgent: boolean;
  urgent_until: string | null;
  is_featured: boolean;
  author_name: string | null;
  reading_minutes: number;
  source: 'editor' | 'import';
  source_ref: string | null;
  created_at: string;
  updated_at: string;
};
/** Parceiro (tabela partners): mesmo formato que o site lê. */
export type PartnerRow = Partner & {
  status: 'draft' | 'published';
  created_at: string;
};
export type Category = { id: number; name: string; slug: string; description: string | null; position: number };

let client: SupabaseClient | null = null;

/** PKCE: o link de "esqueci a senha" volta com ?code= (não briga com as rotas #/ do painel). */
export const sb = () =>
  (client ??= createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'arp-painel' },
  }));

/** Mensagem de erro legível (Supabase/Postgres → português). */
export function errMsg(err: unknown): string {
  const e = err as { message?: string; code?: string; status?: number } | null;
  const m = e?.message ?? String(err);
  if (e?.code === '23505' || /duplicate key/.test(m)) return 'Já existe um item com esse endereço (slug).';
  if (e?.code === '42501' || /row-level security|permission denied/.test(m)) return 'Sem permissão: este usuário não é editor.';
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos. Confira e tente de novo, ou use “Esqueci minha senha”.';
  if (/Email not confirmed/i.test(m)) return 'Este e-mail ainda não foi confirmado. Peça para quem administra o site marcar o usuário como confirmado no Supabase.';
  if (/rate limit|too many|only request this after/i.test(m) || e?.status === 429) return 'Muitas tentativas seguidas. Espere um minuto e tente de novo.';
  if (/user (is )?banned/i.test(m)) return 'Este acesso foi bloqueado. Fale com quem administra o site.';
  if (/Unable to validate email|invalid format/i.test(m)) return 'Esse e-mail não parece certo. Confira e tente de novo.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Sem conexão com o servidor. Tente de novo.';
  if (/Payload too large|exceeded the maximum allowed size/i.test(m)) return 'Arquivo grande demais (máximo 5 MB).';
  if (/mime type/i.test(m)) return 'Formato de arquivo não aceito.';
  return m;
}
