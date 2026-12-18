import { initPartnersList } from './list';
import { initPartnerProfile } from './profile';
import { initPostPartner } from './post-partner';

/** Parceiros: listagem (/parceiros/), perfil (/parceiros/<slug>/) e a caixa "em parceria com" na matéria. */
export function initPartners() {
  void initPartnersList();
  void initPartnerProfile();
  void initPostPartner();
}
