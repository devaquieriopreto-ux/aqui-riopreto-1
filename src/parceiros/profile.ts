import { $, gsap, reduceMotion, ScrollTrigger } from '../modules/gsap';
import { newsCard } from '../news/cards';
import { initShare } from '../news/article';
import { fetchPartner, fetchPartnerPosts, fetchPartners, supabaseReady } from './api';
import { el, partnerCard, svgIcon } from './cards';
import { renderPartner } from './render';
import { partnerUrl, type Partner } from './types';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const partnerSlugFromLocation = () => {
  const q = new URLSearchParams(location.search).get('slug');
  if (q) return SLUG.test(q) ? q : null;
  const m = location.pathname.match(/^\/parceiros\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/);
  return m && m[1] !== 'parceiro' ? m[1]! : null;
};

const setMeta = (sel: string, attr: string, value: string) => document.querySelector(sel)?.setAttribute(attr, value);

function applyMeta(p: Partner) {
  const url = `${location.origin}${partnerUrl(p.slug)}`;
  const desc = p.tagline || `${p.name}${p.segment ? ` (${p.segment})` : ''}, parceiro do Aqui é Rio Preto em São José do Rio Preto.`;
  document.title = `${p.name} — Parceiros Aqui é Rio Preto`;
  setMeta('meta[name="description"]', 'content', desc);
  setMeta('[data-canonical]', 'href', url);
  setMeta('[data-og="title"]', 'content', p.name);
  setMeta('[data-og="description"]', 'content', desc);
  setMeta('[data-og="url"]', 'content', url);
  if (location.pathname.endsWith('parceiro.html')) history.replaceState(null, '', partnerUrl(p.slug) + location.hash);
}

function showState(kind: 'missing' | 'error' | 'soon') {
  $('[data-partner-body]')?.replaceChildren();
  $('[data-partner-aside]')?.setAttribute('hidden', '');
  $('[data-partner-logo]')?.replaceChildren();
  const title = $('[data-partner-title]');
  if (title) title.textContent = kind === 'missing' ? 'Parceiro não encontrado' : kind === 'soon' ? 'Parceiros em breve' : 'Não deu para carregar o parceiro';
  const state = $('[data-partner-state]');
  if (!state) return;
  state.hidden = false;
  const p = el(
    'p',
    '',
    kind === 'missing'
      ? 'Ele pode ter saído da lista ou o endereço está errado. Veja todos os parceiros:'
      : kind === 'soon'
        ? 'Os parceiros do Aqui é Rio Preto vão aparecer aqui em breve.'
        : 'Verifique a conexão e tente de novo em instantes.',
  );
  const a = el('a', 'btn btn--ink');
  a.href = '/parceiros/';
  a.append(el('span', '', 'Ver todos os parceiros'), svgIcon('i-arrow', 'icon btn__arrow'));
  state.replaceChildren(p, a);
  if (kind === 'missing') document.querySelector('meta[name="robots"]')?.setAttribute('content', 'noindex');
}

async function loadNews(p: Partner) {
  const section = $('[data-partner-news]');
  const list = $('[data-partner-news-list]');
  if (!section || !list) return;
  try {
    const items = await fetchPartnerPosts(p.id, 4);
    if (!items.length) return;
    const grid = el('div', 'news__grid news__grid--related');
    grid.append(...items.map((i) => newsCard(i)));
    list.replaceChildren(grid);
    section.hidden = false;
    ScrollTrigger.refresh();
  } catch {
    /* banco ainda sem a ligação matéria ↔ parceiro: a seção fica oculta */
  }
}

async function loadMore(p: Partner) {
  const section = $('[data-partner-more]');
  const list = $('[data-partner-more-list]');
  if (!section || !list) return;
  try {
    const others = await fetchPartners({ excludeId: p.id, limit: 60 });
    // mesmo ramo primeiro, depois os destaques, e um pouco de variedade a cada visita
    const shuffled = others.map((o) => ({ o, k: (o.segment && o.segment === p.segment ? 0 : 2) - (o.is_featured ? 1 : 0) + Math.random() }));
    const pick = shuffled.sort((a, b) => a.k - b.k).slice(0, 3).map((x) => x.o);
    if (!pick.length) return;
    const grid = el('div', 'partners__grid partners__grid--more');
    grid.append(...pick.map((o) => partnerCard(o)));
    list.replaceChildren(grid);
    section.hidden = false;
    ScrollTrigger.refresh();
  } catch {
    /* sem outros parceiros */
  }
}

function show(p: Partner) {
  applyMeta(p);
  renderPartner(p, { onMedia: () => ScrollTrigger.refresh() });
  initShare(p.name, `${location.origin}${partnerUrl(p.slug)}`);
  if (!reduceMotion) {
    gsap.from(['.partner__id', '.partner__cta'], { y: 30, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08, clearProps: 'transform,opacity' });
    gsap.from('.partner__sheet', { y: 60, opacity: 0, duration: 1.1, ease: 'expo.out', delay: 0.15, clearProps: 'transform,opacity' });
  }
  ScrollTrigger.refresh();
  void loadNews(p);
  void loadMore(p);
}

export async function initPartnerProfile() {
  if (!$('[data-partner]')) return;
  const slug = partnerSlugFromLocation();
  let p: Partner | null = null;
  try {
    const raw = ($('#partner-data')?.textContent ?? '').replace(/<!--\/?ssr:data-->/g, '').trim();
    p = JSON.parse(raw || 'null') as Partner | null;
  } catch {
    p = null;
  }
  if (p && p.slug === slug) return show(p);
  if (!slug) return showState('missing');
  if (!supabaseReady) return showState('soon');
  try {
    p = await fetchPartner(slug);
    if (p) show(p);
    else showState('missing');
  } catch {
    showState('error');
  }
}
