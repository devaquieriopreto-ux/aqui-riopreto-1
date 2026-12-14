/**
 * Barra do Painel de notícias no site público.
 *
 * Aparece só quando este navegador tem uma sessão do painel salva (chave `arp-painel`,
 * a mesma que o supabase-js do /painel usa). Aqui NÃO carregamos o supabase-js: só
 * olhamos se a chave existe. Para o visitante comum nada é baixado (o resto da barra
 * vem num chunk separado, carregado sob demanda).
 */
export const PAINEL_STORAGE_KEY = 'arp-painel';

export function hasPainelSession(): boolean {
  try {
    const raw = localStorage.getItem(PAINEL_STORAGE_KEY);
    if (!raw) return false;
    const s = JSON.parse(raw) as { refresh_token?: unknown; access_token?: unknown } | null;
    return Boolean(s && (s.refresh_token || s.access_token));
  } catch {
    return false;
  }
}

export function initRedacao() {
  if (document.body.classList.contains('painel') || !hasPainelSession()) return;
  void import('./redacao-bar').then((m) => m.mountRedacaoBar()).catch(() => {});
}
