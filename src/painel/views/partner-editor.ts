import { sb, errMsg, type PartnerRow } from '../sb';
import { h, icon, toast, confirmDialog, modal, slugify, dirty, debounce } from '../ui';
import { compressImage, uploadImage, MAX_UPLOAD } from '../image';
import { blockEditor } from '../blocks';
import { safeUrl } from '../../lib/sanitize';
import type { Block } from '../../news/types';
import { logoTile, partnerCard } from '../../parceiros/cards';
import { renderPartner } from '../../parceiros/render';
import {
  fmtWhatsapp,
  normEmail,
  normFacebook,
  normInstagram,
  normPhone,
  normTiktok,
  normWebsite,
  normWhatsapp,
} from '../../parceiros/links';
import type { Partner } from '../../parceiros/types';
import { missingTable, needsSchema } from './partners';

/** Ramos sugeridos (a pessoa pode digitar outro; os já usados também aparecem). */
const SEGMENTS = [
  'Gastronomia',
  'Bares e baladas',
  'Saúde',
  'Beleza e estética',
  'Moda',
  'Casa e decoração',
  'Educação',
  'Fitness',
  'Pets',
  'Automotivo',
  'Imóveis',
  'Eventos e lazer',
  'Serviços',
  'Varejo',
];

type ContactKey = 'whatsapp' | 'instagram' | 'website' | 'phone' | 'email' | 'tiktok' | 'facebook';
const CONTACTS: {
  key: ContactKey;
  label: string;
  placeholder: string;
  icon: string;
  norm: (v: string) => string | null;
  show: (v: string) => string;
  load?: (v: string) => string;
  type?: string;
  inputmode?: string;
}[] = [
  { key: 'whatsapp', label: 'WhatsApp', placeholder: '(17) 99999-0000', icon: 'i-whatsapp', norm: normWhatsapp, show: (v) => `abre conversa com ${fmtWhatsapp(v)}`, load: fmtWhatsapp, inputmode: 'tel' },
  { key: 'instagram', label: 'Instagram', placeholder: '@perfil ou link do perfil', icon: 'i-instagram', norm: normInstagram, show: (v) => `instagram.com/${v}`, load: (v) => `@${v}` },
  { key: 'website', label: 'Site', placeholder: 'www.exemplo.com.br', icon: 'i-globe', norm: normWebsite, show: (v) => v, inputmode: 'url' },
  { key: 'phone', label: 'Telefone', placeholder: '(17) 3222-0000', icon: 'i-phone', norm: normPhone, show: (v) => `ligar para ${v}`, inputmode: 'tel' },
  { key: 'email', label: 'E-mail', placeholder: 'contato@exemplo.com.br', icon: 'i-mail', norm: normEmail, show: (v) => v, type: 'email', inputmode: 'email' },
  { key: 'tiktok', label: 'TikTok', placeholder: '@perfil', icon: 'i-tiktok', norm: normTiktok, show: (v) => `tiktok.com/@${v}`, load: (v) => `@${v}` },
  { key: 'facebook', label: 'Facebook', placeholder: 'facebook.com/pagina', icon: 'i-facebook', norm: normFacebook, show: (v) => v, inputmode: 'url' },
];

type Snapshot = {
  name: string;
  segment: string;
  tagline: string;
  slug: string;
  slugTouched: boolean;
  logo_url: string;
  logo_bg: string;
  cover_url: string;
  cover_alt: string;
  blocks: Block[];
  contacts: Record<ContactKey, string>;
  address: string;
  maps_url: string;
  hours: string;
  perk: string;
  perk_code: string;
  published: boolean;
  is_featured: boolean;
};

const draftKey = (id: string | null) => `painel:parceiro:${id ?? 'novo'}`;
const LOGO_BG = { white: '', dark: '#0b0d12' } as const;

const field = (label: string, input: HTMLElement, hint?: string | HTMLElement) =>
  h('label', { class: 'pfield' }, h('span', {}, label), input, hint ? (typeof hint === 'string' ? h('small', {}, hint) : hint) : null);

export async function partnerEditorView(el: HTMLElement, ref: { id?: string; slug?: string } | null) {
  const [rowRes, segRes] = await Promise.all([
    ref?.id
      ? sb().from('partners').select('*').eq('id', ref.id).maybeSingle()
      : ref?.slug
        ? sb().from('partners').select('*').eq('slug', ref.slug).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    sb().from('partners').select('segment').not('segment', 'is', null),
  ]);
  if (missingTable(rowRes.error ?? segRes.error)) {
    el.replaceChildren(needsSchema());
    return;
  }
  if (rowRes.error) throw rowRes.error;
  const row = rowRes.data as PartnerRow | null;
  if (ref && !row) {
    el.replaceChildren(h('div', { class: 'pempty' }, h('p', {}, 'Parceiro não encontrado. Ele pode ter sido excluído.'), h('a', { class: 'pbtn pbtn--ghost', href: '#/parceiros' }, 'Ver todos os parceiros')));
    return;
  }
  if (row && ref?.slug) history.replaceState(null, '', `#/parceiros/editar/${row.id}`);
  let currentId = row?.id ?? null;
  let savedStatus = row?.status ?? null;
  let savedSlug = row?.slug ?? '';

  /* ---------------- identidade ---------------- */
  const name = h('input', { class: 'pinput pinput--title', maxlength: 120, required: true, placeholder: 'Nome do parceiro', 'aria-label': 'Nome do parceiro' }) as HTMLInputElement;
  const tagline = h('textarea', { class: 'pinput', rows: 2, maxlength: 240, placeholder: 'Frase de apresentação: o que é e por que vale conhecer (aparece no card e no compartilhamento)', 'aria-label': 'Frase de apresentação' }) as HTMLTextAreaElement;
  const segList = h('datalist', { id: 'partner-segments' },
    ...[...new Set([...((segRes.data ?? []) as { segment: string }[]).map((r) => r.segment), ...SEGMENTS])].map((s) => h('option', { value: s })),
  );
  const segment = h('input', { class: 'pinput', maxlength: 60, list: 'partner-segments', placeholder: 'Ex.: Gastronomia', autocomplete: 'off' }) as HTMLInputElement;
  const slug = h('input', { class: 'pinput pinput--slug', maxlength: 120, spellcheck: false, autocapitalize: 'off' }) as HTMLInputElement;
  let slugTouched = Boolean(row);

  /* ---------------- imagens ---------------- */
  type Picker = { el: HTMLElement; get: () => string; set: (url: string) => void };
  function imagePicker(o: { id: string; title: string; hint: string; folder: string; maxW: number; kind: 'logo' | 'cover' }): Picker {
    let url = '';
    const file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/avif', class: 'visually-hidden', id: o.id }) as HTMLInputElement;
    const preview = h('div', { class: `ppick__preview ppick__preview--${o.kind}` });
    const status = h('p', { class: 'pcover__status', role: 'status' });
    const draw = () => {
      preview.replaceChildren();
      const safe = safeUrl(url, false);
      if (safe) {
        preview.append(
          o.kind === 'logo' ? logoTile({ name: name.value || 'Parceiro', logo_url: safe, logo_bg: currentBg() || null }, 'ppick__logo') : h('img', { src: safe, alt: '' }),
          h('div', { class: 'ppick__actions' },
            h('label', { class: 'pbtn pbtn--sm pbtn--ghost', for: o.id }, icon('i-image'), 'Trocar'),
            h('button', { type: 'button', class: 'pbtn pbtn--sm pbtn--ghost pbtn--icon-danger', onclick: () => { url = ''; draw(); changed(); } }, icon('i-close'), 'Remover'),
          ),
        );
      } else preview.append(h('label', { class: 'pcover__drop', for: o.id }, icon('i-image'), h('strong', {}, o.title), h('small', {}, o.hint)));
    };
    const handle = async (f: File | undefined) => {
      if (!f) return;
      if (!/^image\//.test(f.type)) return toast('Envie uma imagem.', 'error');
      status.textContent = 'Otimizando e enviando…';
      try {
        const blob = await compressImage(f, o.maxW);
        if (blob.size > MAX_UPLOAD) throw new Error('Arquivo grande demais (máximo 5 MB).');
        url = await uploadImage(blob, o.folder);
        status.textContent = `Enviado (${Math.round(blob.size / 1024)} KB).`;
        draw();
        changed();
      } catch (err) {
        status.textContent = '';
        toast(errMsg(err), 'error');
      }
    };
    file.addEventListener('change', () => void handle(file.files?.[0]));
    const box = h('div', { class: `pcover ppick ppick--${o.kind}` }, preview, file, status);
    box.addEventListener('dragover', (e) => {
      e.preventDefault();
      box.classList.add('is-over');
    });
    box.addEventListener('dragleave', () => box.classList.remove('is-over'));
    box.addEventListener('drop', (e) => {
      e.preventDefault();
      box.classList.remove('is-over');
      void handle(e.dataTransfer?.files?.[0]);
    });
    draw();
    return { el: box, get: () => url, set: (u) => { url = u; draw(); } };
  }

  /* fundo do logo: branco (padrão), escuro ou a cor da marca */
  const bgColor = h('input', { type: 'color', class: 'pcolor', value: '#1f60d6', 'aria-label': 'Cor da marca' }) as HTMLInputElement;
  const bgRadio = (value: string, label: string, extra?: HTMLElement) =>
    h('label', { class: 'pbg' }, h('input', { type: 'radio', name: 'logo-bg', value }), h('span', { class: `pbg__swatch pbg__swatch--${value}` }), h('span', {}, label), extra ?? null);
  const bgGroup = h('fieldset', { class: 'pbgs' },
    h('legend', {}, 'Fundo do logo'),
    bgRadio('white', 'Branco'),
    bgRadio('dark', 'Escuro'),
    bgRadio('brand', 'Cor da marca', bgColor),
  );
  const bgChoice = () => bgGroup.querySelector<HTMLInputElement>('input[name="logo-bg"]:checked')?.value ?? 'white';
  const currentBg = () => (bgChoice() === 'dark' ? LOGO_BG.dark : bgChoice() === 'brand' ? bgColor.value : '');
  const setBg = (hex: string) => {
    const v = !hex || hex.toLowerCase() === '#ffffff' ? 'white' : hex.toLowerCase() === LOGO_BG.dark ? 'dark' : 'brand';
    if (v === 'brand') bgColor.value = hex;
    bgGroup.querySelector<HTMLInputElement>(`input[value="${v}"]`)!.checked = true;
  };

  const logo = imagePicker({ id: 'partner-logo', title: 'Enviar logo', hint: 'PNG com fundo transparente fica melhor · quadrado · até 5 MB', folder: 'parceiros/logos', maxW: 800, kind: 'logo' });
  const cover = imagePicker({ id: 'partner-cover', title: 'Enviar foto (opcional)', hint: 'Fachada, ambiente ou produto · aparece no topo do card e do perfil', folder: 'parceiros/capas', maxW: 1920, kind: 'cover' });
  const coverAlt = h('input', { class: 'pinput', maxlength: 300, placeholder: 'Descreva a foto (acessibilidade e Google)' }) as HTMLInputElement;

  /* ---------------- conteúdo ---------------- */
  const content = blockEditor(changed, { folder: 'parceiros', empty: 'Nenhum bloco ainda. Conte a história do parceiro, o que ele oferece e por que vale a visita.' });

  /* ---------------- contatos ---------------- */
  const contactInputs = {} as Record<ContactKey, HTMLInputElement>;
  const contactFields = CONTACTS.map((c) => {
    const input = h('input', { class: 'pinput', type: c.type ?? 'text', placeholder: c.placeholder, inputmode: c.inputmode ?? null, autocomplete: 'off', spellcheck: false }) as HTMLInputElement;
    const hint = h('small', { class: 'pcheck' });
    const check = () => {
      const raw = input.value.trim();
      const v = raw ? c.norm(raw) : null;
      hint.className = `pcheck${raw ? (v ? ' is-ok' : ' is-error') : ''}`;
      hint.textContent = !raw ? 'Vazio: o ícone não aparece no site.' : v ? `✓ ${c.show(v)}` : `Não reconheci. Confira o ${c.label.toLowerCase()}.`;
      input.toggleAttribute('aria-invalid', Boolean(raw && !v));
    };
    input.addEventListener('input', () => {
      check();
      changed();
    });
    contactInputs[c.key] = input;
    (input as HTMLInputElement & { check?: () => void }).check = check;
    return h('label', { class: 'pfield pfield--contact' }, h('span', {}, icon(c.icon), c.label), input, hint);
  });
  const recheck = () => Object.values(contactInputs).forEach((i) => (i as HTMLInputElement & { check?: () => void }).check?.());

  const address = h('input', { class: 'pinput', maxlength: 200, placeholder: 'Rua, número, bairro' }) as HTMLInputElement;
  const mapsUrl = h('input', { class: 'pinput', type: 'url', placeholder: 'https://maps.app.goo.gl/… (opcional)' }) as HTMLInputElement;
  const hours = h('textarea', { class: 'pinput', rows: 3, maxlength: 400, placeholder: 'Seg. a sex.: 7h às 19h\nSáb.: 7h às 13h' }) as HTMLTextAreaElement;
  const perk = h('input', { class: 'pinput', maxlength: 240, placeholder: 'Ex.: 10% de desconto falando que veio pelo Aqui é Rio Preto' }) as HTMLInputElement;
  const perkCode = h('input', { class: 'pinput pinput--coupon', maxlength: 40, placeholder: 'Ex.: AQUIRP10 (opcional)', autocapitalize: 'characters', spellcheck: false }) as HTMLInputElement;

  /* ---------------- situação ---------------- */
  const modeRadio = (value: string, label: string, hint: string) =>
    h('label', { class: 'pradio' }, h('input', { type: 'radio', name: 'partner-mode', value }), h('span', {}, h('strong', {}, label), h('small', {}, hint)));
  const modes = h('fieldset', { class: 'pradios' },
    h('legend', {}, 'Situação'),
    modeRadio('draft', 'Em preparo', 'Só aparece aqui no painel'),
    modeRadio('published', 'Publicar no site', 'Vai para /parceiros/ na hora'),
  );
  const isPublished = () => modes.querySelector<HTMLInputElement>('input:checked')?.value === 'published';
  const featured = h('input', { type: 'checkbox', class: 'pswitch' }) as HTMLInputElement;

  const saveBtn = h('button', { type: 'button', class: 'pbtn pbtn--primary', onclick: () => void save() }, icon('i-check'), 'Salvar') as HTMLButtonElement;
  const previewBtn = h('button', { type: 'button', class: 'pbtn pbtn--ghost', onclick: () => preview() }, 'Prévia');
  const viewLink = h('a', { class: 'pbtn pbtn--ghost', target: '_blank', rel: 'noopener', hidden: true }, icon('i-arrow-up-right'), 'Ver no site') as HTMLAnchorElement;
  const deleteBtn = h('button', { type: 'button', class: 'pbtn pbtn--ghost pbtn--icon-danger', hidden: !row, onclick: () => void remove() }, 'Excluir') as HTMLButtonElement;
  const savedInfo = h('p', { class: 'psaved', 'aria-live': 'polite' });
  const pageTitle = h('h1', { class: 'phead__title' }, row ? 'Editar parceiro' : 'Novo parceiro');
  const doneBox = h('section', { class: 'pdone', hidden: true, 'aria-labelledby': 'pdone-p' });
  const restoreBar = h('div', { class: 'prestore', hidden: true });
  const cardPreview = h('div', { class: 'pcardprev', inert: true });

  const syncMode = () => {
    saveBtn.lastChild!.textContent = !isPublished() ? 'Salvar rascunho' : savedStatus === 'published' ? 'Atualizar' : 'Publicar';
  };

  /* ---------------- snapshot ---------------- */
  const snapshot = (): Snapshot => ({
    name: name.value,
    segment: segment.value,
    tagline: tagline.value,
    slug: slug.value,
    slugTouched,
    logo_url: logo.get(),
    logo_bg: currentBg(),
    cover_url: cover.get(),
    cover_alt: coverAlt.value,
    blocks: content.values(),
    contacts: Object.fromEntries(CONTACTS.map((c) => [c.key, contactInputs[c.key].value])) as Record<ContactKey, string>,
    address: address.value,
    maps_url: mapsUrl.value,
    hours: hours.value,
    perk: perk.value,
    perk_code: perkCode.value,
    published: isPublished(),
    is_featured: featured.checked,
  });
  const apply = (s: Snapshot) => {
    name.value = s.name;
    segment.value = s.segment;
    tagline.value = s.tagline;
    slug.value = s.slug;
    slugTouched = s.slugTouched;
    setBg(s.logo_bg);
    logo.set(s.logo_url);
    cover.set(s.cover_url);
    coverAlt.value = s.cover_alt;
    content.set(s.blocks);
    CONTACTS.forEach((c) => (contactInputs[c.key].value = s.contacts[c.key] ?? ''));
    address.value = s.address;
    mapsUrl.value = s.maps_url;
    hours.value = s.hours;
    perk.value = s.perk;
    perkCode.value = s.perk_code;
    modes.querySelector<HTMLInputElement>(`input[value="${s.published ? 'published' : 'draft'}"]`)!.checked = true;
    featured.checked = s.is_featured;
    recheck();
    syncMode();
    drawCard();
  };
  const fromRow = (r: PartnerRow | null): Snapshot => ({
    name: r?.name ?? '',
    segment: r?.segment ?? '',
    tagline: r?.tagline ?? '',
    slug: r?.slug ?? '',
    slugTouched: Boolean(r),
    logo_url: r?.logo_url ?? '',
    logo_bg: r?.logo_bg ?? '',
    cover_url: r?.cover_url ?? '',
    cover_alt: r?.cover_alt ?? '',
    blocks: (r?.body as Block[]) ?? [],
    contacts: Object.fromEntries(CONTACTS.map((c) => {
      const v = (r?.[c.key] as string | null) ?? '';
      return [c.key, v && c.load ? c.load(v) : v];
    })) as Record<ContactKey, string>,
    address: r?.address ?? '',
    maps_url: r?.maps_url ?? '',
    hours: r?.hours ?? '',
    perk: r?.perk ?? '',
    perk_code: r?.perk_code ?? '',
    published: r ? r.status === 'published' : true,
    is_featured: r?.is_featured ?? false,
  });

  /** O parceiro como o site vai receber (contatos já normalizados; inválidos ficam de fora na prévia). */
  const toPartner = (s: Snapshot): Partner => {
    const c = Object.fromEntries(CONTACTS.map((x) => [x.key, s.contacts[x.key].trim() ? x.norm(s.contacts[x.key]) : null])) as Record<ContactKey, string | null>;
    return {
      id: currentId ?? 'novo',
      slug: slugify(s.slug || s.name) || 'parceiro',
      name: s.name.trim() || 'Nome do parceiro',
      segment: s.segment.trim() || null,
      tagline: s.tagline.trim() || null,
      logo_url: safeUrl(s.logo_url, false),
      logo_bg: s.logo_bg || null,
      cover_url: safeUrl(s.cover_url, false),
      cover_alt: s.cover_alt.trim() || null,
      body: s.blocks,
      ...c,
      address: s.address.trim() || null,
      maps_url: normWebsite(s.maps_url),
      hours: s.hours.trim() || null,
      perk: s.perk.trim() || null,
      perk_code: s.perk.trim() ? s.perk_code.trim().toUpperCase() || null : null,
      is_featured: s.is_featured,
      published_at: null,
      updated_at: new Date().toISOString(),
    };
  };

  const drawCard = () => cardPreview.replaceChildren(partnerCard(toPartner(snapshot())));
  const drawCardSoon = debounce(drawCard, 250);

  const storeLocal = debounce(() => {
    try {
      localStorage.setItem(draftKey(currentId), JSON.stringify({ at: new Date().toISOString(), s: snapshot() }));
      savedInfo.textContent = 'Rascunho guardado neste navegador.';
    } catch {
      /* sem espaço */
    }
  }, 1200);
  function changed() {
    dirty.on = true;
    storeLocal();
    drawCardSoon();
  }

  /* ---------------- salvar ---------------- */
  let saving = false;
  async function save() {
    if (saving) return;
    const s = snapshot();
    if (!s.name.trim()) {
      toast('Escreva o nome do parceiro.', 'error');
      name.focus();
      return;
    }
    for (const c of CONTACTS) {
      const raw = s.contacts[c.key].trim();
      if (raw && !c.norm(raw)) {
        toast(`${c.label}: não reconheci “${raw}”. Corrija ou deixe vazio.`, 'error');
        contactInputs[c.key].focus();
        return;
      }
    }
    if (s.maps_url.trim() && !normWebsite(s.maps_url)) {
      toast('Link do mapa inválido. Cole o link do Google Maps ou deixe vazio.', 'error');
      mapsUrl.focus();
      return;
    }
    if (s.published && !s.logo_url) toast('Dica: sem logo, o site mostra as iniciais do nome.', 'info');
    const p = toPartner(s);
    const payload = {
      name: s.name.trim(),
      segment: p.segment,
      tagline: p.tagline,
      logo_url: p.logo_url,
      logo_bg: p.logo_bg,
      cover_url: p.cover_url,
      cover_alt: p.cover_alt,
      body: s.blocks,
      instagram: p.instagram,
      tiktok: p.tiktok,
      facebook: p.facebook,
      website: p.website,
      whatsapp: p.whatsapp,
      phone: p.phone,
      email: p.email,
      address: p.address,
      maps_url: p.maps_url,
      hours: p.hours,
      perk: p.perk,
      perk_code: p.perk_code,
      status: s.published ? 'published' : 'draft',
      is_featured: s.is_featured,
    };
    const base = slugify(s.slug || s.name) || `parceiro-${Date.now().toString(36)}`;
    let finalSlug = base;
    saving = true;
    saveBtn.disabled = true;
    saveBtn.setAttribute('aria-busy', 'true');
    saveBtn.lastChild!.textContent = 'Salvando…';
    try {
      for (let attempt = 0; attempt < 6; attempt++) {
        const rowOut = { ...payload, slug: finalSlug };
        const res = currentId
          ? await sb().from('partners').update(rowOut).eq('id', currentId).select('id,slug,status').single()
          : await sb().from('partners').insert(rowOut).select('id,slug,status').single();
        if (res.error?.code === '23505') {
          finalSlug = `${base}-${attempt + 2}`;
          continue;
        }
        if (res.error) throw res.error;
        const saved = res.data as Pick<PartnerRow, 'id' | 'slug' | 'status'>;
        localStorage.removeItem(draftKey(currentId));
        localStorage.removeItem(draftKey(null));
        slug.value = saved.slug;
        slugTouched = true;
        savedSlug = saved.slug;
        savedStatus = saved.status;
        dirty.on = false;
        if (!currentId) {
          currentId = saved.id;
          history.replaceState(null, '', `#/parceiros/editar/${saved.id}`);
        }
        if (finalSlug !== base) toast(`O endereço já existia; usamos “${finalSlug}”.`, 'info');
        toast(saved.status === 'published' ? 'Publicado! Já está em /parceiros/.' : 'Rascunho salvo.');
        savedInfo.textContent = `Salvo às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`;
        deleteBtn.hidden = false;
        viewLink.hidden = saved.status !== 'published';
        viewLink.href = `/parceiros/${saved.slug}/`;
        pageTitle.textContent = 'Editar parceiro';
        showDone(saved.status === 'published', saved.slug, s);
        return;
      }
      throw new Error('Não foi possível gerar um endereço único.');
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      saving = false;
      saveBtn.disabled = false;
      saveBtn.removeAttribute('aria-busy');
      syncMode();
    }
  }

  function showDone(live: boolean, savedSlugNow: string, s: Snapshot) {
    const url = `/parceiros/${savedSlugNow}/`;
    const heading = h('h2', { class: 'pdone__title', id: 'pdone-p', tabindex: '-1' }, icon('i-check'), live ? 'Publicado! Já está no site.' : 'Rascunho salvo.');
    doneBox.className = `pdone pdone--${live ? 'publicada' : 'rascunho'}`;
    doneBox.replaceChildren(
      h('div', { class: 'pdone__text' },
        heading,
        live
          ? h('ul', { class: 'pdone__list' },
              h('li', {}, h('strong', {}, 'Parceiros'), ' (', h('a', { href: '/parceiros/', target: '_blank', rel: 'noopener' }, '/parceiros/'), ')', s.is_featured ? ', entre os primeiros (destaque)' : ', em ordem alfabética'),
              h('li', {}, h('strong', {}, 'Página própria'), ': ', h('code', {}, url)),
              h('li', {}, 'Para ligar uma matéria a ele, escolha o parceiro no editor da matéria (coluna da direita).'),
            )
          : h('p', {}, 'Só quem entra no painel vê. Para colocar no site, escolha “Publicar no site” e salve de novo.'),
      ),
      h('div', { class: 'pdone__actions' },
        live ? h('a', { class: 'pbtn pbtn--primary', href: url, target: '_blank', rel: 'noopener' }, icon('i-arrow-up-right'), 'Ver no site') : null,
        h('a', { class: 'pbtn pbtn--ghost', href: '#/parceiros/novo' }, icon('i-plus'), 'Novo parceiro'),
        h('a', { class: 'pbtn pbtn--ghost', href: '#/parceiros' }, 'Ver todos'),
        h('button', { type: 'button', class: 'pbtn pbtn--ghost pbtn--sm', 'aria-label': 'Fechar aviso', onclick: () => { doneBox.hidden = true; } }, icon('i-close')),
      ),
    );
    doneBox.hidden = false;
    doneBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    heading.focus({ preventScroll: true });
  }

  async function remove() {
    if (!currentId || deleteBtn.disabled) return;
    const ok = await confirmDialog({
      title: 'Excluir parceiro?',
      text: 'O perfil sai do site e do painel. As matérias ligadas a ele continuam, só sem o parceiro. Não dá para desfazer.',
      ok: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    deleteBtn.disabled = true;
    const { error } = await sb().from('partners').delete().eq('id', currentId);
    deleteBtn.disabled = false;
    if (error) return toast(errMsg(error), 'error');
    localStorage.removeItem(draftKey(currentId));
    dirty.on = false;
    toast('Parceiro excluído.');
    location.hash = '#/parceiros';
  }

  /** Prévia do perfil com a mesma montagem do site (parceiros/profile.ts). */
  function preview() {
    const p = toPartner(snapshot());
    const d = (attr: string, tag: keyof HTMLElementTagNameMap = 'div', cls = '', ...kids: (Node | string)[]) => h(tag, { class: cls, [`data-partner-${attr}`]: '' }, ...kids);
    const page = h('div', { class: 'ppartner' },
      h('header', { class: 'article__head partner__head' },
        h('div', { class: 'partner__head-inner' },
          h('div', { class: 'partner__id' },
            d('logo', 'div', 'partner__logo-slot'),
            h('div', { class: 'partner__id-text' }, d('seg', 'p', 'partner__seg'), d('title', 'h1', 'partner__title'), d('tagline', 'p', 'partner__tagline')),
          ),
          d('cta', 'div', 'partner__cta'),
        ),
      ),
      h('div', { class: 'partner__sheet' },
        h('div', { class: 'partner__layout' },
          h('div', { class: 'partner__main' },
            d('cover', 'figure', 'partner__cover', h('img', { alt: '', 'data-partner-cover-img': '' })),
            d('about', 'h2', 'partner__about', 'Sobre'),
            d('body', 'div', 'article__body prose partner__body'),
          ),
          d('aside', 'aside', 'partner__aside',
            d('perk', 'section', 'partner__perk',
              h('p', { class: 'partner__perk-kicker' }, icon('i-gift'), h('span', {}, 'Benefício para quem vem pelo Aqui é Rio Preto')),
              d('perk-text', 'p', 'partner__perk-text'),
              d('code', 'div', 'partner__code', h('span', { class: 'partner__code-label' }, 'Código'), d('code-value', 'strong', 'partner__code-value'), h('span', { class: 'partner__code-copy' }, icon('i-copy'), h('span', {}, 'Copiar'))),
            ),
            h('section', { class: 'partner__info' },
              h('h2', { class: 'partner__info-title' }, 'Contato'),
              d('contacts', 'ul', 'partner__contacts'),
              d('hours', 'div', 'partner__hours', h('p', { class: 'partner__hours-title' }, icon('i-clock'), 'Horário'), d('hours-text', 'p', 'partner__hours-text')),
            ),
            h('p', { class: 'partner__disclosure' }, icon('i-handshake'), 'Parceiro comercial do Aqui é Rio Preto.'),
          ),
        ),
      ),
    );
    page.querySelector<HTMLElement>('[data-partner-code]')!.hidden = true;
    renderPartner(p, { preview: true, scope: page });
    // na prévia os links não saem do painel
    page.querySelectorAll('a').forEach((a) => a.setAttribute('tabindex', '-1'));
    page.addEventListener('click', (e) => (e.target as Element).closest('a') && e.preventDefault());
    modal('Prévia do perfil', page, { wide: true });
  }

  /* ---------------- eventos ---------------- */
  name.addEventListener('input', () => {
    if (!slugTouched) slug.value = slugify(name.value);
    changed();
  });
  slug.addEventListener('input', () => {
    slugTouched = true;
    changed();
  });
  slug.addEventListener('blur', () => (slug.value = slugify(slug.value)));
  [segment, tagline, coverAlt, address, mapsUrl, hours, perk, perkCode].forEach((i) => i.addEventListener('input', changed));
  featured.addEventListener('change', changed);
  modes.addEventListener('change', () => {
    syncMode();
    changed();
  });
  const redrawLogo = () => {
    logo.set(logo.get());
    changed();
  };
  bgGroup.addEventListener('change', redrawLogo);
  bgColor.addEventListener('input', () => {
    bgGroup.querySelector<HTMLInputElement>('input[value="brand"]')!.checked = true;
    redrawLogo();
  });
  const onKey = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      void save();
    }
  };
  document.addEventListener('keydown', onKey);
  window.addEventListener('hashchange', () => document.removeEventListener('keydown', onKey), { once: true });

  /* ---------------- montagem ---------------- */
  el.replaceChildren(
    h('header', { class: 'phead' },
      h('div', {}, h('a', { class: 'pback', href: '#/parceiros' }, icon('i-arrow', 'icon icon--back'), 'Parceiros'), pageTitle),
      h('div', { class: 'phead__actions' }, savedInfo, h('a', { class: 'pbtn pbtn--ghost pbtn--sm', href: '#/ajuda/parceiros' }, icon('i-help'), 'Como cadastrar')),
    ),
    restoreBar,
    doneBox,
    h('div', { class: 'peditor' },
      h('div', { class: 'peditor__main' },
        h('section', { class: 'pcard' }, name, tagline, h('div', { class: 'pgrid2' }, field('Ramo', segment, 'Vira filtro na página de parceiros.'), segList)),
        h('section', { class: 'pcard' },
          h('h2', { class: 'pcard__title' }, 'Logo e foto'),
          h('div', { class: 'ppicks' },
            h('div', { class: 'ppicks__logo' }, logo.el, bgGroup),
            h('div', { class: 'ppicks__cover' }, cover.el, field('Descrição da foto', coverAlt)),
          ),
        ),
        h('section', { class: 'pcard' },
          h('h2', { class: 'pcard__title' }, 'Sobre o parceiro'),
          h('p', { class: 'pnote' }, 'O mesmo editor das matérias: texto, fotos, vídeo do YouTube ou post do Instagram e botões de link.'),
          content.box,
          content.addBar,
        ),
        h('section', { class: 'pcard' },
          h('h2', { class: 'pcard__title' }, 'Contato e redes'),
          h('p', { class: 'pnote' }, 'Cole do jeito que tiver (@perfil, link, número com DDD). Só aparece no site o que estiver preenchido.'),
          h('div', { class: 'pgrid2 pcontacts' }, ...contactFields),
        ),
        h('section', { class: 'pcard' },
          h('h2', { class: 'pcard__title' }, 'Endereço e horário'),
          h('div', { class: 'pgrid2' },
            field('Endereço', address, 'Abre o Google Maps no site.'),
            field('Link do mapa (opcional)', mapsUrl, 'Vazio: o site procura o endereço no Maps.'),
          ),
          field('Horário de funcionamento', hours, 'Uma linha por dia ou período.'),
        ),
        h('section', { class: 'pcard pcard--perk' },
          h('h2', { class: 'pcard__title' }, icon('i-gift'), 'Benefício para seguidores (opcional)'),
          h('p', { class: 'pnote' }, 'Um motivo a mais para visitar: aparece em destaque no card e no perfil. O código ganha botão “Copiar”.'),
          h('div', { class: 'pgrid2' }, field('Benefício', perk), field('Código do cupom', perkCode)),
        ),
      ),
      h('aside', { class: 'peditor__side' },
        h('section', { class: 'pcard pcard--status' },
          modes,
          h('div', { class: 'pactions pactions--save' }, saveBtn, previewBtn),
          h('div', { class: 'pactions pactions--minor' }, viewLink, deleteBtn),
        ),
        h('section', { class: 'pcard' },
          h('label', { class: 'ptoggle' }, featured, h('span', {}, h('strong', {}, 'Destaque'), h('small', {}, 'Aparece primeiro em /parceiros/, com o selo “Destaque”.'))),
          field('Endereço (slug)', slug, 'aquieriopreto.com.br/parceiros/…'),
        ),
        h('section', { class: 'pcard' }, h('h2', { class: 'pcard__title' }, 'Como fica o card'), cardPreview),
      ),
    ),
  );

  apply(fromRow(row));
  viewLink.hidden = row?.status !== 'published';
  if (row) viewLink.href = `/parceiros/${savedSlug}/`;
  dirty.on = false;

  try {
    const local = JSON.parse(localStorage.getItem(draftKey(currentId)) ?? 'null') as { at: string; s: Snapshot } | null;
    if (local && (!row || new Date(local.at) > new Date(row.updated_at)) && (local.s.name || local.s.blocks.length)) {
      restoreBar.hidden = false;
      restoreBar.append(
        h('p', {}, `Há um rascunho não salvo deste navegador (${new Date(local.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}).`),
        h('button', { type: 'button', class: 'pbtn pbtn--primary pbtn--sm', onclick: () => { apply(local.s); restoreBar.hidden = true; dirty.on = true; toast('Rascunho restaurado.'); } }, 'Restaurar'),
        h('button', { type: 'button', class: 'pbtn pbtn--ghost pbtn--sm', onclick: () => { localStorage.removeItem(draftKey(currentId)); restoreBar.hidden = true; } }, 'Descartar'),
      );
    }
  } catch {
    /* ignora */
  }
  if (!row) name.focus();
}
