import { renderBlocks } from '../news/render';
import { safeUrl } from '../lib/sanitize';
import { el, logoTile, svgIcon } from './cards';
import { contactLinks, type ContactLink } from './links';
import type { Partner } from './types';

/*
 * Montagem do perfil do parceiro, sem GSAP: usada pela página (/parceiros/<slug>/)
 * e pela prévia do painel.
 */

/** Botões grandes do topo: os três canais principais, só se existirem. */
function ctaButtons(links: ContactLink[]) {
  const labels: Partial<Record<ContactLink['kind'], string>> = { whatsapp: 'Chamar no WhatsApp', instagram: 'Instagram', website: 'Visitar o site' };
  return links
    .filter((l) => l.kind in labels)
    .map((l, i) => {
      const a = el('a', `btn btn--sm ${l.kind === 'whatsapp' ? 'btn--wa partner__wa' : i === 0 ? 'btn--caramel' : 'btn--line-light'}`);
      a.href = l.href;
      a.target = '_blank';
      a.rel = 'noopener';
      a.setAttribute('aria-label', `${labels[l.kind]}: ${l.label} (abre em nova aba)`);
      a.append(svgIcon(l.icon), el('span', '', l.kind === 'instagram' ? l.label : labels[l.kind]!));
      return a;
    });
}

/** Lista "Contato" da lateral: todos os canais preenchidos, com o texto visível. */
function contactItems(links: ContactLink[]) {
  const names: Record<ContactLink['kind'], string> = {
    whatsapp: 'WhatsApp',
    instagram: 'Instagram',
    website: 'Site',
    phone: 'Telefone',
    email: 'E-mail',
    tiktok: 'TikTok',
    facebook: 'Facebook',
    maps: 'Endereço · ver no mapa',
  };
  return links.map((l) => {
    const li = el('li');
    const a = el('a', `partner__contact partner__contact--${l.kind}`);
    a.href = l.href;
    if (l.external) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
    const ic = el('span', 'partner__contact-icon');
    ic.append(svgIcon(l.icon));
    const text = el('span', 'partner__contact-text');
    text.append(el('small', '', names[l.kind]), el('strong', '', l.label));
    a.append(ic, text, svgIcon('i-arrow-up-right', 'icon partner__contact-go'));
    li.append(a);
    return li;
  });
}

function initCode(code: string, scope: ParentNode) {
  const box = scope.querySelector<HTMLElement>('[data-partner-code]');
  const btn = scope.querySelector<HTMLButtonElement>('[data-partner-code-copy]');
  if (!box || !btn) return;
  scope.querySelector('[data-partner-code-value]')!.textContent = code;
  box.hidden = false;
  btn.setAttribute('aria-label', `Copiar o código ${code}`);
  btn.addEventListener('click', async () => {
    const label = btn.querySelector('span')!;
    try {
      await navigator.clipboard.writeText(code);
      label.textContent = 'Copiado!';
      btn.classList.add('is-done');
      window.setTimeout(() => {
        label.textContent = 'Copiar';
        btn.classList.remove('is-done');
      }, 2200);
    } catch {
      window.prompt('Copie o código:', code);
    }
  });
}

/** Frase do perfil quando o parceiro ainda não tem texto (igual à do SSR em api/parceiro.ts). */
export const fallbackAbout = (name: string, segment: string | null) =>
  `${name} é parceiro do Aqui é Rio Preto${segment ? ` em ${segment.toLocaleLowerCase('pt-BR')}` : ''}. Fale direto com eles pelos contatos desta página.`;

/** Monta o perfil. Também usado pela prévia do painel (com `preview: true`, sem buscar nada a mais). */
export function renderPartner(p: Partner, opts: { preview?: boolean; scope?: ParentNode; onMedia?: () => void } = {}) {
  const scope = opts.scope ?? document;
  const q = <T extends Element = HTMLElement>(sel: string) => scope.querySelector<T>(sel);
  const links = contactLinks(p, p.name);

  q('[data-partner-logo]')?.replaceChildren(logoTile(p, 'partner__logo', `Logo ${p.name}`));
  const seg = q('[data-partner-seg]');
  if (seg) {
    seg.textContent = p.segment ?? '';
    seg.hidden = !p.segment;
  }
  q('[data-partner-title]')!.textContent = p.name;
  const tag = q('[data-partner-tagline]');
  if (tag) {
    tag.textContent = p.tagline ?? '';
    tag.hidden = !p.tagline;
  }
  q('[data-partner-cta]')?.replaceChildren(...ctaButtons(links));

  const cover = safeUrl(p.cover_url, false);
  const fig = q('[data-partner-cover]');
  if (fig) {
    fig.hidden = !cover;
    if (cover) {
      const img = q<HTMLImageElement>('[data-partner-cover-img]')!;
      img.src = cover;
      img.alt = p.cover_alt ?? '';
      img.decoding = 'async';
      if (opts.onMedia) img.addEventListener('load', opts.onMedia, { once: true });
    }
  }
  const body = q('[data-partner-body]');
  if (body) {
    renderBlocks(p.body, body);
    const has = Boolean(body.childElementCount);
    q('[data-partner-about]')?.toggleAttribute('hidden', !has);
    // Sem texto: uma frase curta (não repete a chamada, que já está no topo).
    if (!has) body.append(el('p', 'partner__fallback', fallbackAbout(p.name, p.segment)));
  }

  const perk = q('[data-partner-perk]');
  if (perk) {
    perk.hidden = !p.perk;
    q('[data-partner-perk-text]')!.textContent = p.perk ?? '';
    if (p.perk && p.perk_code && !opts.preview) initCode(p.perk_code, scope);
    else if (opts.preview && p.perk_code) {
      q('[data-partner-code-value]')!.textContent = p.perk_code;
      q('[data-partner-code]')!.hidden = false;
    }
  }
  const contacts = q('[data-partner-contacts]');
  if (contacts) {
    const items = contactItems(links);
    contacts.replaceChildren(...items);
    contacts.closest('.partner__info')?.toggleAttribute('hidden', !items.length && !p.hours);
  }
  const hours = q('[data-partner-hours]');
  if (hours) {
    hours.hidden = !p.hours;
    q('[data-partner-hours-text]')!.textContent = p.hours ?? '';
  }
  q('[data-partner-aside]')?.removeAttribute('hidden');
  q('[data-partner-foot]')?.removeAttribute('hidden');
}

