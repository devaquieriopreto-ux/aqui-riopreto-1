import type { PartnerContacts } from './types';

/**
 * Contatos dos parceiros: o painel aceita do jeito que a pessoa colar
 * ("@loja", "instagram.com/loja/", "(17) 99999-0000", "loja.com.br") e grava num formato só.
 * O site monta os links a partir desse formato e só mostra o que estiver preenchido.
 */

const HANDLE = /^[A-Za-z0-9._]{1,30}$/;

/** "@loja", "loja", "https://www.instagram.com/loja/?hl=pt" → "loja" (null se não der). */
export function normInstagram(raw: string): string | null {
  let v = raw.trim();
  if (!v) return null;
  const m = v.match(/instagram\.com\/([A-Za-z0-9._]{1,30})/i);
  if (m) v = m[1]!;
  v = v.replace(/^@+/, '').replace(/\/+$/, '');
  return HANDLE.test(v) && !/^(p|reel|reels|stories|explore)$/i.test(v) ? v : null;
}

/** "@loja", "tiktok.com/@loja" → "loja". */
export function normTiktok(raw: string): string | null {
  let v = raw.trim();
  if (!v) return null;
  const m = v.match(/tiktok\.com\/@?([A-Za-z0-9._]{1,30})/i);
  if (m) v = m[1]!;
  v = v.replace(/^@+/, '').replace(/\/+$/, '');
  return HANDLE.test(v) ? v : null;
}

/** "loja.com.br" → "https://loja.com.br/". Só http/https e com domínio de verdade. */
export function normWebsite(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    if (!/^https?:$/.test(u.protocol) || !/\.[a-z]{2,}$/i.test(u.hostname)) return null;
    return u.href;
  } catch {
    return null;
  }
}

/** "facebook.com/loja", "loja" → "https://www.facebook.com/loja". */
export function normFacebook(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (/facebook\.com|fb\.com/i.test(v)) return normWebsite(v);
  const handle = v.replace(/^@+/, '');
  return /^[A-Za-z0-9.]{3,80}$/.test(handle) ? `https://www.facebook.com/${handle}` : null;
}

/**
 * WhatsApp só com dígitos e DDI: "(17) 99999-0000" → "5517999990000".
 * Aceita link wa.me. Sem DDD (8–9 dígitos) assume 17, o DDD de Rio Preto.
 */
export function normWhatsapp(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  const fromLink = v.match(/wa\.me\/(\d+)|phone=(\d+)/);
  let d = (fromLink?.[1] ?? fromLink?.[2] ?? v).replace(/\D/g, '');
  d = d.replace(/^0+/, '');
  if (d.length === 8 || d.length === 9) d = `17${d}`;
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return /^\d{12,15}$/.test(d) ? d : null;
}

export function normEmail(raw: string): string | null {
  const v = raw.trim().replace(/^mailto:/i, '');
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) && v.length <= 160 ? v : null;
}

/** Telefone fixo ou celular, guardado como foi digitado (só limpa espaços). */
export function normPhone(raw: string): string | null {
  const v = raw.trim().replace(/\s+/g, ' ');
  return v.replace(/\D/g, '').length >= 8 && v.length <= 30 ? v : null;
}

/** "5517999990000" → "(17) 99999-0000". Números de fora do Brasil ficam como +DDI… */
export function fmtWhatsapp(digits: string): string {
  const br = digits.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return br ? `(${br[1]}) ${br[2]}-${br[3]}` : `+${digits}`;
}

const telHref = (raw: string) => {
  let d = raw.replace(/\D/g, '');
  if (d.length === 8 || d.length === 9) d = `17${d}`;
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return `tel:+${d}`;
};

export const WA_HELLO = 'Olá! Vi vocês no site do Aqui é Rio Preto.';

export const mapsHref = (p: Pick<PartnerContacts, 'address' | 'maps_url'>) =>
  p.maps_url ||
  (p.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.address}, São José do Rio Preto - SP`)}` : null);

export type ContactKind = 'whatsapp' | 'instagram' | 'website' | 'phone' | 'email' | 'tiktok' | 'facebook' | 'maps';
export type ContactLink = {
  kind: ContactKind;
  href: string;
  /** Texto do botão (ex.: "@loja", "loja.com.br"). */
  label: string;
  /** Nome acessível completo (ex.: "Instagram da Padaria do Zé: @loja"). */
  aria: string;
  icon: string;
  external: boolean;
};

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

/** Só os contatos preenchidos, na ordem em que aparecem no site. */
export function contactLinks(p: PartnerContacts, name: string): ContactLink[] {
  const out: ContactLink[] = [];
  const push = (kind: ContactKind, href: string | null, label: string, what: string, icon: string, external = true) => {
    if (href) out.push({ kind, href, label, aria: `${what} de ${name}: ${label}`, icon, external });
  };
  if (p.whatsapp) push('whatsapp', `https://wa.me/${p.whatsapp}?text=${encodeURIComponent(WA_HELLO)}`, fmtWhatsapp(p.whatsapp), 'WhatsApp', 'i-whatsapp');
  if (p.instagram) push('instagram', `https://www.instagram.com/${p.instagram}/`, `@${p.instagram}`, 'Instagram', 'i-instagram');
  if (p.website) push('website', p.website, host(p.website), 'Site', 'i-globe');
  if (p.phone) push('phone', telHref(p.phone), p.phone, 'Telefone', 'i-phone', false);
  if (p.email) push('email', `mailto:${p.email}`, p.email, 'E-mail', 'i-mail', false);
  if (p.tiktok) push('tiktok', `https://www.tiktok.com/@${p.tiktok}`, `@${p.tiktok}`, 'TikTok', 'i-tiktok');
  if (p.facebook) push('facebook', p.facebook, 'Facebook', 'Facebook', 'i-facebook');
  const maps = mapsHref(p);
  if (maps) push('maps', maps, p.address || 'Ver no mapa', 'Endereço', 'i-pin');
  return out;
}
