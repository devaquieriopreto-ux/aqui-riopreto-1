import { h, icon } from '../ui';
import { FEATURES } from '../features';

type Child = Node | string;
type Section = { id: string; title: string; body: Child[] };

const p = (...c: Child[]) => h('p', {}, ...c);
const b = (t: string) => h('strong', {}, t);
const ol = (...items: (Child | Child[])[]) => h('ol', { class: 'phelp__steps' }, ...items.map((i) => h('li', {}, ...(Array.isArray(i) ? i : [i]))));
const olFrom = (start: number, ...items: (Child | Child[])[]) => {
  const el = ol(...items);
  el.setAttribute('start', String(start));
  return el;
};
const ul = (...items: (Child | Child[])[]) => h('ul', { class: 'phelp__list' }, ...items.map((i) => h('li', {}, ...(Array.isArray(i) ? i : [i]))));
const code = (t: string) => h('code', {}, t);
const tip = (...c: Child[]) => h('p', { class: 'phelp__tip' }, ...c);

const SQL_ADD = `insert into public.editors (user_id, email, name)
select id, email, 'Nome da pessoa' from auth.users
where email = 'pessoa@exemplo.com';`;
const SQL_REMOVE = `delete from public.editors where email = 'pessoa@exemplo.com';`;

const SECTIONS: Section[] = [
  {
    id: 'entrar',
    title: 'Entrar no painel',
    body: [
      ol(
        ['Abra ', code('/painel/'), ' no site (tem o link discreto “Painel de notícias” no rodapé).'],
        'Entre com o e-mail e a senha que o administrador criou para você.',
        ['Esqueceu a senha? Clique em ', b('Esqueci minha senha'), ': chega um link no e-mail para criar outra.'],
      ),
      tip('Depois de entrar uma vez, este navegador fica lembrado. Ao navegar pelo site aparece embaixo a ', b('barra do painel'), ' com os atalhos “Nova publicação”, “Editar esta matéria” (dentro de uma matéria) e “Painel”. Só aparece para quem entrou no painel; os leitores não veem.'),
    ],
  },
  {
    id: 'criar',
    title: 'Criar uma publicação',
    body: [
      ol(
        ['Clique no botão azul ', b('Nova publicação'), '.'],
        ['Escreva o ', b('título'), ' e a ', b('linha fina'), ' (o resumo que aparece embaixo do título e quando alguém compartilha no WhatsApp).'],
        ['Em ', b('Conteúdo'), ', escreva o texto. Use os botões para adicionar ', b('Texto'), ', ', b('Imagem'), ', ', b('Vídeo / Instagram'), ' (cole o link do YouTube ou do post) e ', b('Link externo'), '.'],
        ['Clique em ', b('Prévia'), ' para ver como vai ficar no site.'],
      ),
      tip('O painel guarda um rascunho no navegador enquanto você escreve. Se a internet cair, ao voltar ele oferece “Restaurar”. Atalho: Ctrl+S (ou ⌘+S) salva.'),
    ],
  },
  {
    id: 'capa',
    title: 'Foto de capa',
    body: [
      ol(
        ['Arraste a foto para o quadro ', b('Capa'), ' ou clique para escolher (JPG, PNG ou WebP, até 5 MB).'],
        'O painel reduz a imagem sozinho antes de enviar.',
        ['Preencha ', b('Descrição da foto'), ' (ajuda quem usa leitor de tela e o Google) e o ', b('Crédito'), ' quando houver.'],
      ),
    ],
  },
  {
    id: 'categoria',
    title: 'Categoria, autor e endereço',
    body: [
      ul(
        ['Escolha a ', b('Categoria'), ' na coluna da direita. Para criar uma nova, escolha “+ Nova categoria…”.'],
        ['No menu ', b('Categorias'), ' dá para renomear, excluir e mudar a ordem (é a ordem dos filtros no site).'],
        [b('Autor'), ': vazio aparece como “Aqui é Rio Preto”.'],
        [b('Endereço'), ': é criado a partir do título (ex.: ', code('/acontece/feira-na-represa/'), '). Evite mudar depois de publicado, porque links já compartilhados param de funcionar.'],
      ),
    ],
  },
  {
    id: 'publicar',
    title: 'Publicar, agendar ou deixar em rascunho',
    body: [
      p('Na caixa da direita, escolha uma opção e clique no botão azul:'),
      ul(
        [b('Publicar agora'), ': entra no site na hora.'],
        [b('Agendar'), ': escolha data e hora; a publicação entra sozinha no horário.'],
        [b('Rascunho'), ': fica guardado só no painel. Ninguém de fora vê.'],
      ),
      p('Depois de publicar, aparece o link ', b('Ver no site'), '.'),
    ],
  },
  {
    id: 'onde',
    title: 'Onde a publicação aparece',
    body: [
      ul(
        [b('Página inicial'), ': nas últimas notícias (a marcada como ', b('Destaque'), ' ganha o card grande).'],
        [b('Notícias'), ' (', code('/acontece/'), '): a lista completa, com busca e filtro por categoria.'],
        [b('Página própria'), ': ', code('/acontece/endereco-da-materia/'), ', pronta para compartilhar.'],
        [b('Faixa vermelha “Agora”'), ': no topo de todas as páginas, só quando marcada como urgente.'],
        [b('“O que acontece agora”'), ': botão vermelho no cabeçalho, só para urgente. Some para cada visitante depois que ele abre a matéria e volta quando sai outra urgente.'],
      ),
      tip('O site pode levar até um minuto para mostrar uma mudança.'),
    ],
  },
  {
    id: 'urgente',
    title: 'Urgente (faixa “Agora”)',
    body: [
      ol(
        ['No editor, ligue ', b('Urgente (faixa vermelha “Agora”)'), '.'],
        'Se quiser, escolha até quando ela fica. Vazio: fica até você desligar.',
        ['Também dá para ligar e desligar direto na lista, no botão ', b('Urgente?'), ' de cada publicação já publicada.'],
        ['Além da faixa, o cabeçalho do site mostra o botão vermelho ', b('O que acontece agora'), ', que leva direto para a matéria. Quem já abriu a matéria não vê mais o botão; uma nova urgente faz ele aparecer de novo.'],
      ),
      tip('Use para coisas que estão acontecendo agora: trânsito parado, alerta da Defesa Civil, falta de água. Uma por vez fica mais claro para o leitor.'),
    ],
  },
  {
    id: 'editar',
    title: 'Editar ou excluir',
    body: [
      ul(
        ['Na lista de ', b('Publicações'), ', clique no título ou em ', b('Editar'), '. Use os filtros (Rascunhos, Agendadas, Publicadas, Urgentes) e a busca.'],
        ['Navegando no site, abra a matéria e use ', b('Editar esta matéria'), ' na barra do painel.'],
        ['Para excluir, use o ', b('×'), ' na lista ou ', b('Excluir'), ' no editor. Não dá para desfazer.'],
      ),
    ],
  },
  ...(!FEATURES.importar ? [] : [{
    id: 'importar',
    title: 'Importar de outro site',
    body: [
      p('No menu ', b('Importar'), ' dá para trazer matérias antigas:'),
      ul(
        [b('WordPress'), ': lá, em Ferramentas → Exportar → Posts, baixe o arquivo .xml e envie aqui.'],
        [b('Planilha CSV'), ': o painel tem um modelo para baixar.'],
        [b('JSON'), ': para quem vem de outro sistema.'],
      ),
      tip('Recomendado: importar tudo como rascunho, revisar e publicar aos poucos. Reenviar o mesmo arquivo do WordPress não duplica nada.'),
    ],
  }]),
  {
    id: 'editores',
    title: 'Adicionar outro editor',
    body: [
      p('Só o administrador do projeto no Supabase consegue fazer isso:'),
      ol(
        ['No Supabase, abra ', b('Authentication → Users → Add user → Create new user'), '.'],
        ['Digite o e-mail e uma senha provisória e marque ', b('Auto Confirm User'), '. Clique em Create user.'],
        ['Abra o ', b('SQL Editor'), ', cole o comando abaixo trocando o nome e o e-mail, e clique em Run:'],
      ),
      h('pre', { class: 'auth__code' }, SQL_ADD),
      olFrom(4, ['Mande para a pessoa o endereço ', code('/painel/'), ', o e-mail e a senha provisória. Ela pode trocar a senha em ', b('Ajustes'), '.']),
      p(b('Tirar o acesso'), ' de alguém:'),
      h('pre', { class: 'auth__code' }, SQL_REMOVE),
      tip('Sem a linha na tabela editors a pessoa até entra, mas não consegue publicar nada.'),
    ],
  },
];

export function helpView(el: HTMLElement, focusId?: string) {
  const toc = h('nav', { class: 'phelp__toc', 'aria-label': 'Tópicos da ajuda' },
    h('ol', {}, ...SECTIONS.map((s) => h('li', {}, h('a', { href: `#/ajuda/${s.id}` }, s.title)))),
  );
  el.replaceChildren(
    h('header', { class: 'phead' },
      h('div', {},
        h('h1', { class: 'phead__title' }, 'Como publicar'),
        h('p', { class: 'phead__sub' }, 'O passo a passo do Painel de notícias, do login até a matéria no ar.'),
      ),
      h('a', { class: 'pbtn pbtn--primary', href: '#/nova' }, icon('i-plus'), 'Nova publicação'),
    ),
    h('div', { class: 'phelp' },
      toc,
      h('div', { class: 'phelp__body' },
        ...SECTIONS.map((s, i) =>
          h('section', { class: 'pcard phelp__sec', id: `ajuda-${s.id}`, 'aria-labelledby': `ajuda-${s.id}-t` },
            h('h2', { class: 'pcard__title', id: `ajuda-${s.id}-t`, tabindex: '-1' }, h('span', { class: 'phelp__n', 'aria-hidden': 'true' }, String(i + 1)), s.title),
            ...s.body,
          ),
        ),
      ),
    ),
  );
  if (focusId) {
    const title = el.querySelector<HTMLElement>(`#ajuda-${CSS.escape(focusId)}-t`);
    if (title) requestAnimationFrame(() => {
      title.scrollIntoView({ block: 'start' });
      title.focus({ preventScroll: true });
    });
  }
}
