import { $, gsap, reduceMotion, ScrollTrigger } from '../modules/gsap';
import { fetchTicker, supabaseReady, type TickerItem } from './api';
import { articleUrl, relativeTime } from './format';

/** O script do <head> lê esta mesma chave para reservar o espaço da faixa antes do bundle. */
const CACHE = 'arp:alert';
const OFF = 'arp:alert-off';
const TTL = 2 * 60 * 1000;

type Cached = { at: number; alert: TickerItem | null; slug?: string; urgent?: boolean };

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
 * - vermelha "AGORA" quando há matéria marcada como urgente;
 * - escura "ÚLTIMAS" com a matéria mais recente quando não há urgente
 *   (fica fora das páginas do Acontece, onde as notícias já estão na tela).
 * Fica em cache por 2 min na sessão (sem piscar entre páginas) e pode ser fechada.
 */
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

  $('[data-alert-close]', bar)?.addEventListener('click', () => {
    const cached = read<Cached>(CACHE);
    if (cached?.alert) write(OFF, cached.alert.slug);
    hide(true);
  });

  const cached = read<Cached>(CACHE);
  // cache antigo (antes da faixa "Últimas") não tem published_at: ignora
  const usable = cached && (!cached.alert || 'published_at' in cached.alert) ? cached : null;
  if (usable?.alert) show(usable.alert, false);
  if (usable && Date.now() - usable.at < TTL) {
    if (!usable.alert) hide(false);
    return;
  }
  try {
    const item = await fetchTicker();
    write(CACHE, { at: Date.now(), alert: item, slug: item?.slug, urgent: !!item?.urgent_now } satisfies Cached);
    if (item) show(item, !usable?.alert);
    else hide(false);
  } catch {
    if (!usable?.alert) hide(false);
  }
}
