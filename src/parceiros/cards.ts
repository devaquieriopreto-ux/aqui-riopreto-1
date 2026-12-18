import { safeUrl } from '../lib/sanitize';
import { contactLinks, type ContactLink } from './links';
import { partnerUrl, type PartnerCard } from './types';

/** Elementos montados com DOM (nada de innerHTML com dado do banco). */
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string | null) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

export function svgIcon(id: string, cls = 'icon') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#${id}`);
  svg.append(use);
  return svg;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => w.length > 2 || /^[A-Z0-9]/.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || name.slice(0, 2).toUpperCase();

/** Cor do fundo do logo: texto escuro ou claro conforme a luminância (iniciais legíveis). */
const isDark = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 140;
};

/** Quadrado do logo (ou as iniciais, quando não há logo). */
/** `alt` vazio quando o nome já está escrito ao lado (card); no perfil, "Logo …". */
export function logoTile(p: Pick<PartnerCard, 'name' | 'logo_url' | 'logo_bg'>, cls = '', alt = '') {
  const tile = el('span', `plogo${cls ? ` ${cls}` : ''}`);
  const bg = p.logo_bg && /^#[0-9a-f]{6}$/i.test(p.logo_bg) ? p.logo_bg : null;
  if (bg) {
    tile.style.setProperty('--logo-bg', bg);
    tile.classList.toggle('is-dark', isDark(bg));
  }
  const src = safeUrl(p.logo_url, false);
  const fallback = () => {
    tile.replaceChildren(el('span', 'plogo__initials', initials(p.name)));
    tile.classList.add('is-initials');
  };
  if (src) {
    const img = el('img');
    img.src = src;
    img.alt = alt;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', fallback, { once: true });
    tile.append(img);
  } else fallback();
  return tile;
}

/** Botões redondos só com ícone (cards). */
export function iconLinks(links: ContactLink[], cls = 'plinks') {
  const ul = el('ul', cls);
  for (const l of links) {
    const li = el('li');
    const a = el('a', `plinks__btn plinks__btn--${l.kind}`);
    a.href = l.href;
    a.setAttribute('aria-label', l.aria);
    a.title = l.label;
    if (l.external) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
    a.append(svgIcon(l.icon));
    li.append(a);
    ul.append(li);
  }
  return ul;
}

/** Card de parceiro da listagem. O nome é o link principal (estica sobre o card); os ícones ficam por cima. */
export function partnerCard(p: PartnerCard, opts: { heading?: 'h2' | 'h3' } = {}) {
  const card = el('article', `partner-card${p.is_featured ? ' is-featured' : ''}`);

  const banner = el('div', 'partner-card__banner');
  const cover = safeUrl(p.cover_url, false);
  if (cover) {
    const img = el('img');
    img.src = cover;
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => img.remove(), { once: true });
    banner.append(img);
  }
  if (p.is_featured) {
    const tag = el('span', 'tag tag--feat');
    tag.append(svgIcon('i-star'), 'Destaque');
    banner.append(tag);
  }

  const body = el('div', 'partner-card__body');
  body.append(logoTile(p, 'partner-card__logo'));
  if (p.segment) body.append(el('p', 'partner-card__seg', p.segment));
  const name = el(opts.heading ?? 'h3', 'partner-card__name');
  const link = el('a', 'partner-card__link', p.name);
  link.href = partnerUrl(p.slug);
  name.append(link);
  body.append(name);
  if (p.tagline) body.append(el('p', 'partner-card__tagline', p.tagline));
  if (p.perk) {
    const perk = el('p', 'partner-card__perk');
    perk.append(svgIcon('i-gift'), el('span', '', p.perk));
    body.append(perk);
  }

  const foot = el('div', 'partner-card__foot');
  // no card, só os atalhos mais usados (o perfil mostra todos)
  const quick = contactLinks(p, p.name).filter((l) => ['whatsapp', 'instagram', 'website', 'tiktok'].includes(l.kind));
  if (quick.length) foot.append(iconLinks(quick));
  const go = el('span', 'partner-card__go');
  go.setAttribute('aria-hidden', 'true');
  go.append('Ver perfil', svgIcon('i-arrow'));
  foot.append(go);
  body.append(foot);

  card.append(banner, body);
  return card;
}

/** Estado vazio/erro: nunca inventa parceiro. */
export function partnersMessage(kind: 'soon' | 'empty' | 'search' | 'error', extra?: string) {
  const box = el('div', `news__msg news__msg--${kind}`);
  const img = el('img', 'news__msg-capy');
  img.src = '/brand/capivara-360.webp';
  img.alt = '';
  img.width = 360;
  img.height = 417;
  img.loading = 'lazy';
  const text = el('div', 'news__msg-text');
  const titles = {
    soon: 'Os parceiros do Aqui é Rio Preto aparecem aqui em breve.',
    empty: 'Nenhum parceiro nesse ramo ainda.',
    search: `Nenhum parceiro encontrado${extra ? ` para “${extra}”` : ''}.`,
    error: 'Não deu para carregar os parceiros agora.',
  } as const;
  const leads = {
    soon: 'Quer que o seu negócio seja o primeiro? Chama a gente no WhatsApp.',
    empty: 'Veja os outros ramos ou todos os parceiros.',
    search: 'Tente outra palavra (nome, ramo ou o que o lugar faz).',
    error: 'Verifique a conexão e tente de novo em instantes.',
  } as const;
  text.append(el('p', 'news__msg-title', titles[kind]), el('p', 'news__msg-lead', leads[kind]));
  if (kind === 'error') {
    const actions = el('div', 'news__msg-actions');
    const retry = el('button', 'btn btn--sm btn--ink', 'Tentar de novo');
    retry.type = 'button';
    retry.dataset.partnersRetry = '';
    actions.append(retry);
    text.append(actions);
  }
  box.append(img, text);
  return box;
}
