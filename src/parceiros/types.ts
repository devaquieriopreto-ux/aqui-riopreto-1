import type { Block } from '../news/types';

/** Contatos e redes: todos opcionais. Vazio = o ícone não aparece no site. */
export type PartnerContacts = {
  instagram: string | null;
  tiktok: string | null;
  facebook: string | null;
  website: string | null;
  whatsapp: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  maps_url: string | null;
};

export type PartnerCard = PartnerContacts & {
  id: string;
  slug: string;
  name: string;
  segment: string | null;
  tagline: string | null;
  logo_url: string | null;
  logo_bg: string | null;
  cover_url: string | null;
  cover_alt: string | null;
  perk: string | null;
  is_featured: boolean;
};

export type Partner = PartnerCard & {
  body: Block[];
  hours: string | null;
  perk_code: string | null;
  published_at: string | null;
  updated_at: string;
};

export const CARD_COLUMNS =
  'id,slug,name,segment,tagline,logo_url,logo_bg,cover_url,cover_alt,perk,is_featured,instagram,tiktok,facebook,website,whatsapp,phone,email,address,maps_url';

export const PARTNER_COLUMNS = `${CARD_COLUMNS},body,hours,perk_code,published_at,updated_at`;

export const partnerUrl = (slug: string) => `/parceiros/${slug}/`;
