import { $, gsap, reduceMotion, ScrollTrigger } from '../modules/gsap';
import { fetchTicker, supabaseReady, type TickerItem } from './api';
import { articleUrl, relativeTime } from './format';
import { onUrgentSeen, seenIds } from './urgent';

/** O script do <head> lê esta mesma chave para reservar o espaço da faixa antes do bundle. */
const CACHE = 'arp:alert';
const OFF = 'arp:alert-off';
const TTL = 2 * 60 * 1000;

type Cached = { at: number; items: TickerItem[] };

const read = <T>(k: string): T | null => {
  try {
    return JSON.parse(sessionStorage.getItem(k) ?? 'null') as T | null;
  } catch {
    return null;
  }
};
const write = (k: string, v: unknown) => {
  try {
    sessionStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  } catch {
    /* modo privado */
  }
};

/**
 * Faixa do topo, em todas as páginas:
 * - vermelha "AGORA" quando há matéria urgente que ESTE visitante ainda não abriu
 *   (mesmo registro do "O que acontece agora" do cabeçalho: urgent.ts);
 * - escura "ÚLTIMAS" com a matéria comum mais recente quando não há urgente a ler
 *   (fica fora das páginas do Acontece, onde as notícias já estão na tela).
 * Fica em cache por 2 min na sessão (sem piscar entre páginas) e pode ser fechada.
 * O script do <head> repete esta escolha para reservar o espaço antes do bundle.
 */
const pick = (items: TickerItem[]) => {
  const seen = seenIds();
  return items.find((i) => i.urgent_now && !seen.includes(i.id)) ?? items.find((i) => !i.urgent_now) ?? null;
};

export async function initAlert() {
  const bar = $('[data-alert]');
  if (!bar || !supabaseReady) return;
  const html = document.documentElement;
  const link = $<HTMLAnchorElement>('[data-alert-link]', bar)!;
  const tag = $('[data-alert-tag]', bar);
  const title = $('[data-alert-title]', bar)!;
  const time = $('[data-alert-time]', bar);
  const inAcontece = location.pathname.startsWith('/acontece/');

  const show = (a: TickerItem, animate: boolean) => {
    if (sessionStorage.getItem(OFF) === a.slug) return hide(false);
    if (!a.urgent_now && inAcontece) return hide(false);
    const url = articleUrl(a.slug);
    link.href = url;
    title.textContent = a.title;
    if (tag) tag.textContent = a.urgent_now ? 'Agora' : 'Últimas';
    if (time) time.textContent = a.published_at ? relativeTime(a.published_at) : '';
    bar.classList.toggle('alert--latest', !a.urgent_now);
    link.setAttribute('aria-label', `${a.urgent_now ? 'Urgente' : 'Última notícia'}: ${a.title}`);
    if (location.pathname.startsWith(url)) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
    bar.hidden = false;
    const was = html.classList.contains('has-alert');
    html.classList.add('has-alert');
    if (animate && !was && !reduceMotion) gsap.from(bar, { yPercent: -100, duration: 0.7, ease: 'expo.out' });
    if (!was) ScrollTrigger.refresh();
  };
  const hide = (animate: boolean) => {
    const done = () => {
      bar.hidden = true;
      html.classList.remove('has-alert');
      ScrollTrigger.refresh();
    };
    if (animate && !reduceMotion && !bar.hidden) gsap.to(bar, { yPercent: -100, duration: 0.4, ease: 'power2.in', onComplete: done, clearProps: 'transform' });
    else done();
  };

  let items: TickerItem[] = [];
  let current: TickerItem | null = null;
  const render = (animate: boolean) => {
    current = pick(items);
    if (current) show(current, animate);
    else hide(animate);
  };

  $('[data-alert-close]', bar)?.addEventListener('click', () => {
    if (current) write(OFF, current.slug);
    hide(true);
  });
  // leu a urgente (nesta aba ou em outra): a faixa vermelha sai; entra a "Últimas" se couber na página
  onUrgentSeen(() => render(true));

  const cached = read<Cached>(CACHE);
  // cache antigo (uma matéria só, sem id) é ignorado
  const usable = cached && Array.isArray(cached.items) ? cached : null;
  if (usable) {
    items = usable.items;
    render(false);
    if (Date.now() - usable.at < TTL) return;
  }
  try {
    items = await fetchTicker();
    write(CACHE, { at: Date.now(), items } satisfies Cached);
    render(true);
  } catch {
    if (!usable) hide(false);
  }
}
