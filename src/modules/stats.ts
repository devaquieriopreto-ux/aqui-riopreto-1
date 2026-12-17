import { $$, reduceMotion } from './gsap';
import { site } from '../config';

type Stats = { followers: number; posts: number | null; source: string };
const KEY = 'arp:ig';
const TTL = 30 * 60 * 1000;

const thousands = (n: number) => Math.floor(n / 1000);

function apply(s: Stats): number | null {
  const f = thousands(s.followers);
  if (f < 1) return null;
  $$('[data-followers]').forEach((el) => (el.textContent = String(f)));
  $$('[data-count-followers]').forEach((el) => {
    el.dataset.count = String(f);
    // sem animação de contagem (movimento reduzido) o número é escrito direto
    if (el.dataset.counted === '1' || reduceMotion) el.textContent = String(f);
  });
  if (s.posts && s.posts >= 1000) {
    const p = thousands(s.posts);
    $$('[data-posts]').forEach((el) => (el.textContent = String(p)));
    $$('[data-count-posts]').forEach((el) => {
      el.dataset.count = String(p);
      if (el.dataset.counted === '1' || reduceMotion) el.textContent = String(p);
    });
  }
  return f;
}

/**
 * Seguidores ao vivo: /api/instagram (Instagram Graph API → número do painel → config; cache de 6 h na Vercel).
 * Atualiza todos os [data-followers] do site e devolve o número (em mil) para o preloader,
 * que conta até ele. `null` = a API não respondeu: o site fica com o número do config.
 */
export async function initStats(): Promise<number | null> {
  try {
    const cached = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { at: number; s: Stats } | null;
    if (cached && Date.now() - cached.at < TTL) return apply(cached.s);
  } catch {
    /* sem cache */
  }
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 4000);
  try {
    const res = await fetch('/api/instagram', { signal: ctrl.signal });
    if (!res.ok) return null;
    const s = (await res.json()) as Stats;
    // sanidade: ignora respostas absurdas (ex.: conta errada no token)
    if (typeof s.followers !== 'number' || s.followers < site.stats.followers * 500) return null;
    const f = apply(s);
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), s }));
    } catch {
      /* ok */
    }
    return f;
  } catch {
    return null; /* mantém o número do config */
  } finally {
    window.clearTimeout(timer);
  }
}
