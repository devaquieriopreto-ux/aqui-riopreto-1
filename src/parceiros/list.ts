import { $, gsap, reduceMotion, ScrollTrigger } from '../modules/gsap';
import { fetchPartners, supabaseReady } from './api';
import { RestError } from '../lib/supabase-rest';
import { el, partnerCard, partnersMessage } from './cards';
import type { PartnerCard } from './types';

/** Sem acento e minúsculo: "Saúde" casa com "saude". */
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const animateIn = (els: Element[]) => {
  if (reduceMotion || !els.length) return;
  gsap.fromTo(els, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: 'expo.out', stagger: 0.05, clearProps: 'transform,opacity' });
};

/**
 * /parceiros/: busca e filtro por ramo.
 * A lista é pequena (dezenas), então vem inteira uma vez e filtra no navegador: resposta instantânea.
 */
export async function initPartnersList() {
  const root = $('[data-partners]');
  if (!root) return;
  const chipsBox = $('[data-partners-chips]');
  const status = $('[data-partners-status]');
  const form = $<HTMLFormElement>('[data-partners-search]');
  const input = form?.querySelector<HTMLInputElement>('input[name="q"]');
  const clear = $<HTMLButtonElement>('[data-partners-clear]');
  const params = new URLSearchParams(location.search);
  const state = { segment: params.get('ramo'), q: params.get('q') ?? '' };
  if (input) input.value = state.q;
  if (clear) clear.hidden = !state.q;

  const done = () => {
    root.setAttribute('aria-busy', 'false');
    requestAnimationFrame(() => ScrollTrigger.refresh());
  };
  const show = (node: Node) => {
    root.replaceChildren(node);
    done();
  };
  if (!supabaseReady) {
    form?.closest('.feed__tools')?.setAttribute('hidden', '');
    return show(partnersMessage('soon'));
  }

  let all: PartnerCard[] = [];
  const say = (msg: string) => status && (status.textContent = msg);
  const syncUrl = () => {
    const p = new URLSearchParams();
    if (state.segment) p.set('ramo', state.segment);
    if (state.q) p.set('q', state.q);
    history.replaceState(null, '', `${location.pathname}${p.size ? `?${p}` : ''}`);
  };

  const draw = (animate = true) => {
    const q = fold(state.q.trim());
    const items = all.filter(
      (p) =>
        (!state.segment || p.segment === state.segment) &&
        (!q || fold([p.name, p.segment, p.tagline, p.perk, p.address].filter(Boolean).join(' ')).includes(q)),
    );
    if (!items.length) {
      show(partnersMessage(q ? 'search' : 'empty', state.q.trim()));
      say('');
      return;
    }
    const grid = el('div', 'partners__grid');
    const cards = items.map((p) => partnerCard(p));
    grid.append(...cards);
    show(grid);
    if (animate) animateIn(cards);
    say(
      q || state.segment
        ? `${items.length} ${items.length === 1 ? 'parceiro' : 'parceiros'}${state.segment ? ` em ${state.segment}` : ''}${q ? ` para “${state.q.trim()}”` : ''}`
        : `${items.length} ${items.length === 1 ? 'parceiro' : 'parceiros'}`,
    );
  };

  const chips = () => {
    if (!chipsBox) return;
    const count = new Map<string, number>();
    all.forEach((p) => p.segment && count.set(p.segment, (count.get(p.segment) ?? 0) + 1));
    const segments = [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'));
    if (segments.length < 2) return; // um ramo só: filtro não ajuda
    if (state.segment && !count.has(state.segment)) state.segment = null;
    const make = (seg: string | null, label: string, n: number) => {
      const b = el('button', 'nchip', label);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(seg === state.segment));
      b.append(el('span', 'nchip__n', String(n)));
      b.addEventListener('click', () => {
        state.segment = seg;
        chipsBox.querySelectorAll('.nchip').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
        syncUrl();
        draw();
      });
      return b;
    };
    chipsBox.replaceChildren(make(null, 'Todos', all.length), ...segments.map(([s, n]) => make(s, s, n)));
    chipsBox.hidden = false;
  };

  const load = async () => {
    root.setAttribute('aria-busy', 'true');
    try {
      all = await fetchPartners();
    } catch (err) {
      // 404 = tabela ainda não criada no banco (schema.sql não rodado): para o visitante é "em breve".
      if (!(err instanceof RestError && err.status === 404)) return show(partnersMessage('error'));
      all = [];
    }
    if (!all.length) {
      form?.closest('.feed__tools')?.setAttribute('hidden', '');
      return show(partnersMessage('soon'));
    }
    chips();
    draw();
  };

  let typing: number | undefined;
  const setQuery = (q: string) => {
    if (q === state.q) return;
    state.q = q;
    if (clear) clear.hidden = !q;
    syncUrl();
    draw(false);
  };
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    window.clearTimeout(typing);
    setQuery(input?.value.trim() ?? '');
    input?.blur();
  });
  input?.addEventListener('input', () => {
    window.clearTimeout(typing);
    typing = window.setTimeout(() => setQuery(input.value.trim()), 200);
  });
  clear?.addEventListener('click', () => {
    if (input) input.value = '';
    setQuery('');
    input?.focus();
  });
  root.addEventListener('click', (e) => (e.target as Element).closest('[data-partners-retry]') && void load());
  await load();
}
