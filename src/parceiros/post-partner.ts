import { $ } from '../modules/gsap';
import { slugFromLocation } from '../news/article';
import { fetchPostPartner, supabaseReady } from './api';
import { el, logoTile, svgIcon } from './cards';
import { partnerUrl } from './types';

/**
 * Matéria ligada a um parceiro (escolhido no painel): mostra "Conteúdo em parceria com…"
 * no fim do texto, com link para o perfil. Transparência com o leitor e vitrine para o parceiro.
 * Se o banco ainda não tiver a ligação (ou o parceiro estiver em rascunho), nada aparece.
 */
export async function initPostPartner() {
  if (document.body.dataset.page !== 'materia' || !supabaseReady) return;
  const slug = slugFromLocation();
  const foot = $('[data-article-foot]');
  if (!slug || !foot) return;
  let partner;
  try {
    partner = await fetchPostPartner(slug);
  } catch {
    return;
  }
  if (!partner) return;
  const box = el('aside', 'post-partner');
  box.setAttribute('aria-label', 'Parceiro desta matéria');
  const link = el('a', 'post-partner__link');
  link.href = partnerUrl(partner.slug);
  const text = el('span', 'post-partner__text');
  text.append(el('small', 'post-partner__kicker', 'Conteúdo em parceria com'), el('strong', 'post-partner__name', partner.name));
  if (partner.segment) text.append(el('span', 'post-partner__seg', partner.segment));
  const go = el('span', 'post-partner__go');
  go.append(el('span', '', 'Conhecer'), svgIcon('i-arrow'));
  link.append(logoTile(partner, 'post-partner__logo'), text, go);
  box.append(link);
  foot.before(box);
}
