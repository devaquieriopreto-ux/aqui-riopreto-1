import '../styles/redacao.css';
import { hasPainelSession, PAINEL_STORAGE_KEY } from './redacao';

const HIDE_KEY = 'arp:redacao-bar-oculta';
const SVG = 'http://www.w3.org/2000/svg';

/** Slug da matéria aberta (/acontece/:slug/ ou o template com ?slug=). */
function currentSlug(): string | null {
  if (document.body.dataset.page !== 'materia') return null;
  const q = new URLSearchParams(location.search).get('slug');
  const m = location.pathname.match(/^\/acontece\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/);
  const slug = q ?? (m && m[1] !== 'materia' ? m[1]! : null);
  return slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? slug : null;
}

function iconEl(id: string) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG, 'use');
  use.setAttribute('href', `#${id}`);
  svg.append(use);
  return svg;
}

function link(href: string, full: string, short: string, iconId: string | null, primary = false) {
  const a = document.createElement('a');
  a.className = `rbar__btn${primary ? ' rbar__btn--primary' : ''}`;
  a.href = href;
  a.setAttribute('aria-label', full);
  a.title = full;
  if (iconId) a.append(iconEl(iconId));
  const s = document.createElement('span');
  s.className = 'rbar__short';
  s.setAttribute('aria-hidden', 'true');
  s.textContent = short;
  const l = document.createElement('span');
  l.className = 'rbar__long';
  l.setAttribute('aria-hidden', 'true');
  l.textContent = full;
  a.append(s, l);
  return a;
}

/** Slug do parceiro aberto (/parceiros/:slug/ ou o template com ?slug=). */
function currentPartner(): string | null {
  if (document.body.dataset.page !== 'parceiro') return null;
  const q = new URLSearchParams(location.search).get('slug');
  const m = location.pathname.match(/^\/parceiros\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/);
  const slug = q ?? (m && m[1] !== 'parceiro' ? m[1]! : null);
  return slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? slug : null;
}

export function mountRedacaoBar() {
  try {
    if (sessionStorage.getItem(HIDE_KEY)) return;
  } catch {
    /* ok */
  }
  if (document.querySelector('.rbar')) return;

  const bar = document.createElement('aside');
  bar.className = 'rbar';
  bar.setAttribute('aria-label', 'Atalhos do Painel de notícias');

  const tag = document.createElement('span');
  tag.className = 'rbar__tag';
  tag.textContent = 'Painel de notícias';

  const slug = currentSlug();
  const partner = currentPartner();
  const onPartners = partner || document.body.dataset.page === 'parceiros';
  const items: HTMLElement[] = [
    tag,
    onPartners
      ? link('/painel/#/parceiros/novo', 'Novo parceiro', 'Novo', 'i-plus', true)
      : link('/painel/#/nova', 'Nova publicação', 'Nova', 'i-plus', true),
  ];
  if (slug) items.push(link(`/painel/#/materia/${slug}`, 'Editar esta matéria', 'Editar', 'i-edit'));
  if (partner) items.push(link(`/painel/#/parceiros/endereco/${partner}`, 'Editar este parceiro', 'Editar', 'i-edit'));
  items.push(link('/painel/', 'Abrir o painel', 'Painel', null));

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'rbar__close';
  close.setAttribute('aria-label', 'Esconder a barra do painel nesta aba');
  close.title = 'Esconder nesta aba';
  close.append(iconEl('i-close'));
  close.addEventListener('click', () => {
    try {
      sessionStorage.setItem(HIDE_KEY, '1');
    } catch {
      /* ok */
    }
    unmount();
  });
  items.push(close);

  bar.append(...items);
  document.body.append(bar);
  document.body.classList.add('has-rbar');

  function unmount() {
    // devolve o foco para algo sensato antes de sumir
    if (bar.contains(document.activeElement)) document.getElementById('conteudo')?.focus({ preventScroll: true });
    bar.remove();
    document.body.classList.remove('has-rbar');
    window.removeEventListener('storage', onStorage);
  }
  // saiu do painel em outra aba: a barra some
  function onStorage(e: StorageEvent) {
    if ((e.key === PAINEL_STORAGE_KEY || e.key === null) && !hasPainelSession()) unmount();
  }
  window.addEventListener('storage', onStorage);
}
