import { $, gsap, reduceMotion } from '../modules/gsap';
import { fetchUrgent, supabaseReady, type UrgentItem } from './api';
import { articleUrl } from './format';

/**
 * Destaque "O que acontece agora" no cabeçalho.
 *
 * Aparece quando há notícia marcada como urgente no painel (is_urgent, dentro do prazo) que
 * ESTE visitante ainda não leu. Cada urgente é controlada pelo id: a matéria só conta como
 * vista quando a página dela é aberta e o conteúdo aparece (article.ts → markUrgentSeen),
 * não no clique do botão. Uma nova urgente (id novo) volta a acender o destaque.
 *
 * - localStorage `arp:urgent-seen`: ids já lidos neste navegador (por visitante, não global).
 * - sessionStorage `arp:urgent`: lista de urgentes por 2 min, para não piscar entre páginas.
 */
const SEEN = 'arp:urgent-seen';
const CACHE = 'arp:urgent';
const TTL = 2 * 60 * 1000;
const MAX_SEEN = 100;
const EVENT = 'arp:urgent-seen';

type Cached = { at: number; items: UrgentItem[] };

const readJson = <T>(store: Storage, key: string): T | null => {
  try {
    return JSON.parse(store.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
};
const writeJson = (store: Storage, key: string, value: unknown) => {
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    /* modo privado / cota cheia */
  }
};

export const seenIds = (): string[] => {
  const v = readJson<unknown>(localStorage, SEEN);
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
};

const cachedItems = () => readJson<Cached>(sessionStorage, CACHE);

/**
 * Chamado pela página da matéria depois de mostrar o conteúdo.
 * Só guarda o id se a matéria é (ou acabou de ser) uma urgente, para a lista não crescer à toa.
 */
export function markUrgentSeen(post: { id: string; urgent_now?: boolean }) {
  const listed =
    (cachedItems()?.items.some((i) => i.id === post.id) ?? false) ||
    (readJson<{ items?: { id: string; urgent_now: boolean }[] }>(sessionStorage, 'arp:alert')?.items?.some((i) => i.id === post.id && i.urgent_now) ?? false);
  if (!post.urgent_now && !listed) return;
  const seen = seenIds();
  if (seen.includes(post.id)) return;
  writeJson(localStorage, SEEN, [...seen, post.id].slice(-MAX_SEEN));
  window.dispatchEvent(new CustomEvent(EVENT));
}

/** Avisa quando o visitante lê uma urgente (nesta aba ou em outra do mesmo navegador). */
export function onUrgentSeen(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', (e) => {
    if (e.key === SEEN) cb();
  });
}

export function initUrgent() {
  const btn = $<HTMLAnchorElement>('[data-urgent]');
  if (!btn || !supabaseReady) return;
  const html = document.documentElement;
  let items: UrgentItem[] = cachedItems()?.items ?? [];
  let current: string | null = null;

  /** A urgente mais recente que este visitante ainda não abriu. */
  const pick = () => {
    const seen = seenIds();
    return items.find((i) => !seen.includes(i.id)) ?? null;
  };

  const render = (animate: boolean) => {
    const item = pick();
    if (!item) {
      current = null;
      btn.hidden = true;
      html.classList.remove('has-urgent');
      return;
    }
    const url = articleUrl(item.slug);
    btn.href = url;
    btn.setAttribute('aria-label', `O que acontece agora: ${item.title}`);
    btn.title = item.title;
    const appearing = btn.hidden || current !== item.id;
    current = item.id;
    btn.hidden = false;
    html.classList.add('has-urgent');
    if (animate && appearing && !reduceMotion) {
      gsap.fromTo(btn, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.7, ease: 'back.out(2.2)', clearProps: 'transform,opacity' });
    }
  };

  const refresh = async () => {
    try {
      const fresh = await fetchUrgent();
      items = fresh;
      writeJson(sessionStorage, CACHE, { at: Date.now(), items } satisfies Cached);
      render(true);
    } catch {
      /* sem rede: fica com o que estava */
    }
  };

  // do cache primeiro (sem piscar entre páginas), depois confere no banco se o cache venceu
  render(false);
  const age = Date.now() - (cachedItems()?.at ?? 0);
  if (age >= TTL) void refresh();

  // urgente nova aparece sozinha para quem está com a página aberta (só com a aba visível)
  window.setInterval(() => {
    if (document.visibilityState === 'visible') void refresh();
  }, TTL);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - (cachedItems()?.at ?? 0) >= TTL) void refresh();
  });

  // leu a matéria nesta aba (article.ts) ou em outra aba do mesmo navegador
  onUrgentSeen(() => render(false));
}
