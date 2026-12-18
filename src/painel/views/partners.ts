import { sb, errMsg, type PartnerRow } from '../sb';
import { h, icon, toast, confirmDialog, debounce, busy, fmtDate } from '../ui';
import { logoTile } from '../../parceiros/cards';
import { contactLinks } from '../../parceiros/links';

type Row = Pick<
  PartnerRow,
  'id' | 'slug' | 'name' | 'segment' | 'status' | 'is_featured' | 'logo_url' | 'logo_bg' | 'perk' | 'updated_at' |
  'instagram' | 'tiktok' | 'facebook' | 'website' | 'whatsapp' | 'phone' | 'email' | 'address' | 'maps_url'
>;

const FILTERS = [
  { id: 'todos', label: 'Todos' },
  { id: 'publicados', label: 'No site' },
  { id: 'preparo', label: 'Em preparo' },
  { id: 'destaques', label: 'Destaques' },
] as const;
type Filter = (typeof FILTERS)[number]['id'];

/** Banco ainda sem a tabela (schema.sql antigo): explica o que fazer em vez de mostrar erro técnico. */
export const missingTable = (err: { code?: string; message?: string } | null) =>
  Boolean(err && (err.code === '42P01' || err.code === 'PGRST205' || /partners/.test(err.message ?? '') && /exist|schema cache/i.test(err.message ?? '')));

export function needsSchema() {
  return h('section', { class: 'pfirst' },
    h('h2', { class: 'pfirst__title' }, 'Falta atualizar o banco'),
    h('p', { class: 'pfirst__lead' }, 'A área de Parceiros precisa da tabela nova no Supabase. É uma vez só e não apaga nada:'),
    h('ol', { class: 'phelp__steps' },
      h('li', {}, 'Abra o Supabase → SQL Editor → New query.'),
      h('li', {}, 'Cole todo o arquivo supabase/schema.sql do projeto e clique em Run.'),
      h('li', {}, 'Volte aqui e recarregue a página.'),
    ),
  );
}

export async function partnersView(el: HTMLElement) {
  const state = { filter: (sessionStorage.getItem('painel:pfilter') as Filter) || 'todos', q: '' };
  const listBox = h('div', { class: 'plist', role: 'list' });
  const counter = h('p', { class: 'ptoolbar__count', 'aria-live': 'polite' });

  const chips = h('div', { class: 'pchips', role: 'group', 'aria-label': 'Filtrar parceiros' },
    ...FILTERS.map((f) =>
      h('button', {
        type: 'button',
        class: 'pchip',
        'aria-pressed': String(f.id === state.filter),
        onclick: (e: Event) => {
          state.filter = f.id;
          sessionStorage.setItem('painel:pfilter', f.id);
          chips.querySelectorAll('.pchip').forEach((c) => c.setAttribute('aria-pressed', String(c === e.currentTarget)));
          void load();
        },
      }, f.label),
    ),
  );
  const search = h('input', { type: 'search', class: 'pinput', placeholder: 'Buscar parceiro ou ramo…', 'aria-label': 'Buscar parceiro ou ramo' }) as HTMLInputElement;
  search.addEventListener('input', debounce(() => {
    state.q = search.value.trim();
    void load();
  }, 300));

  el.replaceChildren(
    h('header', { class: 'phead' },
      h('div', {},
        h('h1', { class: 'phead__title' }, 'Parceiros'),
        h('p', { class: 'phead__sub' }, 'Os negócios da página ', h('a', { href: '/parceiros/', target: '_blank', rel: 'noopener' }, '/parceiros/'), ': logo, texto, Instagram, site, WhatsApp e benefício.'),
      ),
      h('a', { class: 'pbtn pbtn--primary pbtn--lg', href: '#/parceiros/novo' }, icon('i-plus'), 'Novo parceiro'),
    ),
    h('div', { class: 'ptoolbar' }, chips, search),
    counter,
    listBox,
  );

  async function load() {
    listBox.setAttribute('aria-busy', 'true');
    let q = sb()
      .from('partners')
      .select('id,slug,name,segment,status,is_featured,logo_url,logo_bg,perk,updated_at,instagram,tiktok,facebook,website,whatsapp,phone,email,address,maps_url')
      .order('is_featured', { ascending: false })
      .order('name');
    if (state.filter === 'publicados') q = q.eq('status', 'published');
    if (state.filter === 'preparo') q = q.eq('status', 'draft');
    if (state.filter === 'destaques') q = q.eq('is_featured', true);
    if (state.q) {
      const t = state.q.replace(/[%_,()]/g, '');
      q = q.or(`name.ilike.%${t}%,segment.ilike.%${t}%`);
    }
    const { data, error } = await q;
    listBox.removeAttribute('aria-busy');
    if (error) {
      listBox.replaceChildren(missingTable(error) ? needsSchema() : h('p', { class: 'pempty' }, errMsg(error)));
      return;
    }
    const rows = (data ?? []) as Row[];
    counter.textContent = rows.length ? `${rows.length} ${rows.length === 1 ? 'parceiro' : 'parceiros'}` : '';
    if (!rows.length) {
      listBox.replaceChildren(
        state.q || state.filter !== 'todos'
          ? h('div', { class: 'pempty' }, h('p', {}, 'Nenhum parceiro com esse filtro.'), h('a', { class: 'pbtn pbtn--primary', href: '#/parceiros/novo' }, icon('i-plus'), 'Novo parceiro'))
          : firstTime(),
      );
      return;
    }
    listBox.replaceChildren(...rows.map(rowEl));
  }

  function rowEl(r: Row) {
    const live = r.status === 'published';
    const channels = contactLinks(r, r.name);
    const feat = h('button', {
      type: 'button',
      class: `pbtn pbtn--sm ${r.is_featured ? 'pbtn--feat' : 'pbtn--ghost'}`,
      'aria-pressed': String(r.is_featured),
      title: r.is_featured ? 'Tirar do destaque' : 'Destacar (aparece primeiro na página)',
      onclick: (e: Event) =>
        void busy(e.currentTarget as HTMLButtonElement, async () => {
          const { error } = await sb().from('partners').update({ is_featured: !r.is_featured }).eq('id', r.id);
          if (error) return toast(errMsg(error), 'error');
          toast(r.is_featured ? 'Saiu do destaque.' : 'Em destaque: aparece primeiro em /parceiros/.');
          await load();
        }),
    }, icon('i-star'), r.is_featured ? 'Destaque' : 'Destacar?');

    return h('article', { class: 'prow prow--partner', role: 'listitem' },
      logoTile(r, 'prow__logo'),
      h('div', { class: 'prow__main' },
        h('a', { class: 'prow__title', href: `#/parceiros/editar/${r.id}` }, r.name),
        h('p', { class: 'prow__meta' },
          h('span', { class: `pbadge pbadge--${live ? 'publicada' : 'rascunho'}` }, live ? 'No site' : 'Em preparo'),
          r.perk ? h('span', { class: 'pbadge pbadge--perk' }, 'Benefício') : null,
          h('span', {}, r.segment || 'Sem ramo'),
          h('span', { class: 'prow__channels', title: channels.map((c) => c.label).join(' · ') || 'Nenhum contato preenchido' },
            channels.length ? channels.map((c) => icon(c.icon)) : 'sem contatos',
          ),
          h('span', {}, `editado ${fmtDate(r.updated_at)}`),
        ),
      ),
      h('div', { class: 'prow__actions' },
        live ? feat : null,
        live ? h('a', { class: 'pbtn pbtn--ghost pbtn--sm', href: `/parceiros/${r.slug}/`, target: '_blank', rel: 'noopener', title: 'Ver no site' }, icon('i-arrow-up-right'), h('span', { class: 'visually-hidden' }, `Ver ${r.name} no site`)) : null,
        h('a', { class: 'pbtn pbtn--ghost pbtn--sm', href: `#/parceiros/editar/${r.id}` }, icon('i-edit'), 'Editar'),
        h('button', {
          type: 'button',
          class: 'pbtn pbtn--ghost pbtn--sm pbtn--icon-danger',
          'aria-label': `Excluir ${r.name}`,
          onclick: async (e: Event) => {
            const btn = e.currentTarget as HTMLButtonElement;
            const ok = await confirmDialog({
              title: `Excluir “${r.name}”?`,
              text: 'O perfil sai do site e do painel. As matérias ligadas a ele continuam, só sem o parceiro. Não dá para desfazer.',
              ok: 'Excluir',
              danger: true,
            });
            if (!ok) return;
            await busy(btn, async () => {
              const { error } = await sb().from('partners').delete().eq('id', r.id);
              if (error) return toast(errMsg(error), 'error');
              toast('Parceiro excluído.');
              await load();
            });
          },
        }, icon('i-close')),
      ),
    );
  }

  await load();
}

function firstTime() {
  const step = (n: number, title: string, text: string) =>
    h('li', { class: 'pfirst__step' }, h('span', { class: 'pfirst__n', 'aria-hidden': 'true' }, String(n)), h('div', {}, h('strong', {}, title), h('p', {}, text)));
  return h('section', { class: 'pfirst', 'aria-labelledby': 'pfirst-p' },
    h('h2', { class: 'pfirst__title', id: 'pfirst-p' }, 'Cadastre o primeiro parceiro'),
    h('p', { class: 'pfirst__lead' }, 'A página /parceiros/ do site mostra só os parceiros publicados. Leva poucos minutos:'),
    h('ol', { class: 'pfirst__steps' },
      step(1, 'Nome, ramo e frase', 'Ex.: “Padaria do Zé” · Gastronomia · “Pão quentinho desde 1990”.'),
      step(2, 'Logo e foto', 'Envie o logo (PNG com fundo transparente fica melhor) e, se quiser, uma foto do lugar.'),
      step(3, 'Texto e contatos', 'Escreva sobre o parceiro e preencha Instagram, site, WhatsApp… O que ficar vazio não aparece.'),
      step(4, 'Publique', 'Escolha “Publicar no site” e salve. Ele aparece em /parceiros/ e ganha página própria.'),
    ),
    h('div', { class: 'pfirst__actions' },
      h('a', { class: 'pbtn pbtn--primary pbtn--lg', href: '#/parceiros/novo' }, icon('i-plus'), 'Novo parceiro'),
      h('a', { class: 'pbtn pbtn--ghost', href: '#/ajuda/parceiros' }, icon('i-help'), 'Como cadastrar (passo a passo)'),
    ),
  );
}
