import './painel.css';
import { sb, supabaseReady, errMsg } from './sb';
import { h, icon, toast, dirty } from './ui';
import { listView } from './views/list';
import { editorView } from './views/editor';
import { categoriesView } from './views/categories';
import { FEATURES } from './features';
import { settingsView } from './views/settings';
import { helpView } from './views/help';
import { partnersView } from './views/partners';
import { partnerEditorView } from './views/partner-editor';

const root = document.getElementById('painel')!;
type Editor = { name: string; email: string };
let me: Editor | null = null;

window.addEventListener('beforeunload', (e) => {
  if (dirty.on) e.preventDefault();
});

const brand = () =>
  h('a', { class: 'pbrand', href: '/' , title: 'Ver o site'},
    h('img', { src: '/brand/logo.webp', alt: '', width: 512, height: 512 }),
    h('span', {}, h('strong', {}, 'Aqui é Rio Preto'), h('small', {}, 'Painel de notícias')),
  );

function screen(...children: (Node | null)[]) {
  root.replaceChildren(h('main', { class: 'auth' }, h('div', { class: 'auth__card' }, brand(), ...children)));
}

/* ------------------------------ sem configuração ------------------------------ */
function notConfigured() {
  screen(
    h('h1', { class: 'auth__title' }, 'Falta conectar o Supabase'),
    h('p', {}, 'Cadastre estas variáveis na Vercel (Settings → Environment Variables) e faça um novo deploy:'),
    h('ul', { class: 'auth__list' },
      h('li', {}, h('code', {}, 'NEXT_PUBLIC_SUPABASE_URL')),
      h('li', {}, h('code', {}, 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'), ' (a integração Supabase ↔ Vercel já cria as duas)'),
    ),
    h('p', { class: 'auth__muted' }, 'O passo a passo completo está no README do projeto.'),
  );
}

/* ------------------------------ login ------------------------------ */
/** Para onde a pessoa queria ir (ex.: link "Nova publicação" da barra do site). */
function intentNote() {
  const hash = location.hash;
  if (hash === '#/nova') return 'Depois de entrar, o editor de nova publicação abre direto.';
  if (/^#\/(editar|materia)\//.test(hash)) return 'Depois de entrar, a matéria abre direto para edição.';
  if (hash === '#/parceiros/novo') return 'Depois de entrar, o cadastro de novo parceiro abre direto.';
  if (/^#\/parceiros\//.test(hash)) return 'Depois de entrar, o parceiro abre direto para edição.';
  return '';
}

function loginView(message?: string) {
  const email = h('input', { type: 'email', name: 'email', id: 'login-email', autocomplete: 'username', required: true, placeholder: 'voce@exemplo.com', inputmode: 'email' }) as HTMLInputElement;
  const pass = h('input', { type: 'password', name: 'password', id: 'login-pass', autocomplete: 'current-password', required: true }) as HTMLInputElement;
  const status = h('p', { class: 'auth__status', role: 'alert', id: 'login-status' }, message ?? '');
  const submit = h('button', { class: 'pbtn pbtn--primary pbtn--block', type: 'submit' }, 'Entrar') as HTMLButtonElement;
  const showPass = h('button', { class: 'auth__peek', type: 'button', 'aria-pressed': 'false', 'aria-controls': 'login-pass' }, 'Mostrar') as HTMLButtonElement;
  showPass.addEventListener('click', () => {
    const on = pass.type === 'password';
    pass.type = on ? 'text' : 'password';
    showPass.textContent = on ? 'Ocultar' : 'Mostrar';
    showPass.setAttribute('aria-pressed', String(on));
  });
  const note = intentNote();
  const form = h('form', { class: 'auth__form', novalidate: true },
    h('label', { class: 'pfield' }, h('span', {}, 'E-mail'), email),
    h('div', { class: 'pfield' }, h('label', { for: 'login-pass' }, 'Senha'), h('div', { class: 'auth__passrow' }, pass, showPass)),
    status,
    submit,
    h('button', { class: 'auth__link', type: 'button', onclick: () => forgotView(email.value) }, 'Esqueci minha senha'),
  ) as HTMLFormElement;
  const fail = (msg: string, field: HTMLInputElement) => {
    status.textContent = msg;
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', 'login-status');
    field.focus();
  };
  for (const f of [email, pass]) f.addEventListener('input', () => f.removeAttribute('aria-invalid'));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.textContent = '';
    if (!email.value.trim()) return fail('Digite seu e-mail.', email);
    if (!email.validity.valid) return fail('Esse e-mail não parece certo. Confira se tem @ e o domínio (ex.: nome@gmail.com).', email);
    if (!pass.value) return fail('Digite sua senha.', pass);
    submit.disabled = true;
    submit.textContent = 'Entrando…';
    const { error } = await sb().auth.signInWithPassword({ email: email.value.trim(), password: pass.value });
    submit.disabled = false;
    submit.textContent = 'Entrar';
    if (error) {
      pass.value = '';
      fail(errMsg(error), /e-mail ou senha/i.test(errMsg(error)) ? pass : email);
    }
  });
  screen(
    h('p', { class: 'auth__kicker' }, 'Acesso restrito'),
    h('h1', { class: 'auth__title' }, 'Painel de notícias do Aqui é Rio Preto'),
    h('p', { class: 'auth__intro' }, 'É aqui que a equipe escreve, agenda e publica as matérias de Notícias (página inicial e ', h('a', { href: '/acontece/' }, '/acontece/'), ') e cadastra os ', h('a', { href: '/parceiros/' }, 'Parceiros'), '.'),
    note ? h('p', { class: 'auth__note' }, note) : null,
    form,
    h('details', { class: 'auth__help' },
      h('summary', {}, 'Ainda não tenho acesso'),
      h('p', {}, 'O login é criado por quem administra o site (não existe cadastro aberto). Peça para te cadastrarem como editor com o seu e-mail. Depois de entrar, o menu “Como publicar” explica tudo passo a passo.'),
    ),
    h('a', { class: 'auth__back', href: '/' }, icon('i-arrow', 'icon icon--back'), 'Voltar para o site'),
  );
  email.focus();
}

function forgotView(prefill = '') {
  const email = h('input', { type: 'email', required: true, value: prefill, autocomplete: 'username', inputmode: 'email' }) as HTMLInputElement;
  const status = h('p', { class: 'auth__status auth__status--info', role: 'status' });
  const submit = h('button', { class: 'pbtn pbtn--primary pbtn--block', type: 'submit' }, 'Enviar link') as HTMLButtonElement;
  const form = h('form', { class: 'auth__form', novalidate: true },
    h('label', { class: 'pfield' }, h('span', {}, 'E-mail cadastrado'), email),
    status,
    submit,
    h('button', { class: 'auth__link', type: 'button', onclick: () => loginView() }, 'Voltar para o login'),
  ) as HTMLFormElement;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.textContent = '';
    if (!email.value.trim() || !email.validity.valid) {
      status.textContent = 'Digite o e-mail que você usa para entrar no painel.';
      email.focus();
      return;
    }
    submit.disabled = true;
    const { error } = await sb().auth.resetPasswordForEmail(email.value.trim(), { redirectTo: `${location.origin}/painel/` });
    submit.disabled = false;
    status.textContent = error
      ? errMsg(error)
      : 'Pronto! Se o e-mail estiver cadastrado, chega em alguns minutos um link para criar uma nova senha (veja também o spam). O link abre esta mesma página.';
  });
  screen(
    h('h1', { class: 'auth__title' }, 'Recuperar senha'),
    h('p', { class: 'auth__intro' }, 'Mandamos um link para o seu e-mail. Ao abrir, você cria uma senha nova e já entra no painel.'),
    form,
  );
  email.focus();
}

export function newPasswordForm(onDone: () => void) {
  const pass = h('input', { type: 'password', required: true, minlength: 8, autocomplete: 'new-password' }) as HTMLInputElement;
  const pass2 = h('input', { type: 'password', required: true, minlength: 8, autocomplete: 'new-password' }) as HTMLInputElement;
  const status = h('p', { class: 'auth__status', role: 'alert' });
  const submit = h('button', { class: 'pbtn pbtn--primary pbtn--block', type: 'submit' }, 'Salvar nova senha') as HTMLButtonElement;
  const form = h('form', { class: 'auth__form' },
    h('label', { class: 'pfield' }, h('span', {}, 'Nova senha (mínimo 8 caracteres)'), pass),
    h('label', { class: 'pfield' }, h('span', {}, 'Repita a senha'), pass2),
    status,
    submit,
  ) as HTMLFormElement;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (pass.value !== pass2.value) {
      status.textContent = 'As senhas não são iguais.';
      return;
    }
    submit.disabled = true;
    const { error } = await sb().auth.updateUser({ password: pass.value });
    submit.disabled = false;
    if (error) status.textContent = errMsg(error);
    else {
      toast('Senha atualizada.');
      onDone();
    }
  });
  return form;
}

function notEditor(email: string) {
  screen(
    h('h1', { class: 'auth__title' }, 'Sem acesso de editor'),
    h('p', {}, `A senha está certa e o usuário ${email} entrou, mas ainda não está na lista de editores, então não pode publicar.`),
    h('p', { class: 'auth__muted' }, 'Quem administra o site libera o acesso no Supabase → SQL Editor, rodando:'),
    h('pre', { class: 'auth__code' }, `insert into public.editors (user_id, email, name)\nselect id, email, 'Equipe Aqui é Rio Preto' from auth.users\nwhere email = '${email}';`),
    h('button', { class: 'pbtn pbtn--ghost pbtn--block', type: 'button', onclick: () => void sb().auth.signOut() }, 'Sair'),
  );
}

/* ------------------------------ app ------------------------------ */
const NAV = [
  { href: '#/materias', label: 'Publicações', short: 'Lista', icon: 'i-layers' },
  { href: '#/nova', label: 'Nova publicação', short: 'Nova', icon: 'i-plus', primary: true },
  { href: '#/categorias', label: 'Categorias', short: 'Categorias', icon: 'i-pin' },
  { href: '#/parceiros', label: 'Parceiros', short: 'Parceiros', icon: 'i-handshake' },
  ...(FEATURES.importar ? [{ href: '#/importar', label: 'Importar', short: 'Importar', icon: 'i-arrow-down' }] : []),
  { href: '#/ajustes', label: 'Ajustes', short: 'Ajustes', icon: 'i-star' },
  { href: '#/ajuda', label: 'Como publicar', short: 'Ajuda', icon: 'i-help' },
];

let main: HTMLElement | null = null;

function shell() {
  main = h('main', { class: 'pmain', id: 'conteudo', tabindex: '-1' });
  const nav = h('nav', { class: 'pnav', 'aria-label': 'Painel' },
    ...NAV.map((n) =>
      h('a', { href: n.href, class: `pnav__link${n.primary ? ' pnav__link--primary' : ''}`, 'data-route': n.href, 'aria-label': n.label },
        icon(n.icon),
        h('span', { class: 'pnav__label', 'aria-hidden': 'true' }, n.label),
        h('span', { class: 'pnav__short', 'aria-hidden': 'true' }, n.short),
      ),
    ),
  );
  const side = h('aside', { class: 'pside' },
    brand(),
    nav,
    h('div', { class: 'pside__foot' },
      h('a', { class: 'pside__site', href: '/', target: '_blank', rel: 'noopener' }, icon('i-arrow-up-right'), 'Ver o site'),
      h('p', { class: 'pside__me' }, h('strong', {}, me?.name && me.name !== 'Redação' ? me.name : 'Equipe Aqui é Rio Preto'), h('small', {}, me?.email ?? '')),
      h('button', { class: 'pbtn pbtn--ghost pbtn--sm', type: 'button', onclick: async () => {
        await sb().auth.signOut();
      } }, 'Sair'),
    ),
  );
  root.replaceChildren(h('div', { class: 'app' }, side, main));
}

let lastHash = location.hash;
async function route() {
  if (!me) return;
  if (dirty.on && location.hash !== lastHash) {
    if (!window.confirm('Há alterações não salvas. Sair mesmo assim?')) {
      history.replaceState(null, '', lastHash || '#/materias');
      return;
    }
    dirty.on = false;
  }
  lastHash = location.hash;
  if (!main) shell();
  const hash = location.hash || '#/materias';
  document.querySelectorAll<HTMLAnchorElement>('.pnav__link').forEach((a) => {
    const on =
      hash === a.dataset.route ||
      (a.dataset.route === '#/materias' && /^#\/(editar|materia)\//.test(hash)) ||
      (a.dataset.route === '#/parceiros' && hash.startsWith('#/parceiros/'));
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const [, view, arg, arg2] = hash.split('/');
  const target = main!;
  target.replaceChildren(h('p', { class: 'ploading' }, 'Carregando…'));
  try {
    if (view === 'nova') await editorView(target, null);
    else if (view === 'editar' && arg) await editorView(target, decodeURIComponent(arg));
    else if (view === 'materia' && arg) await editBySlug(target, decodeURIComponent(arg));
    else if (view === 'ajuda') helpView(target, arg);
    else if (view === 'categorias') await categoriesView(target);
    else if (view === 'parceiros' && arg === 'novo') await partnerEditorView(target, null);
    else if (view === 'parceiros' && arg === 'editar' && arg2) await partnerEditorView(target, { id: decodeURIComponent(arg2) });
    else if (view === 'parceiros' && arg === 'endereco' && arg2) await partnerEditorView(target, { slug: decodeURIComponent(arg2) });
    else if (view === 'parceiros') await partnersView(target);
    else if (view === 'importar' && FEATURES.importar) await (await import('./views/importer')).importView(target);
    else if (view === 'ajustes') await settingsView(target, me);
    else await listView(target);
  } catch (err) {
    target.replaceChildren(h('div', { class: 'pempty' }, h('p', {}, `Erro: ${errMsg(err)}`)));
  }
  target.focus({ preventScroll: true });
  if (view !== 'ajuda' || !arg) window.scrollTo(0, 0);
}

/** Link "Editar esta matéria" da barra do site: chega com o endereço (slug), não com o id. */
async function editBySlug(target: HTMLElement, slug: string) {
  const { data, error } = await sb().from('posts').select('id').eq('slug', slug).maybeSingle();
  if (error) throw error;
  if (!data) {
    target.replaceChildren(
      h('div', { class: 'pempty' },
        h('p', {}, `Não encontrei nenhuma publicação com o endereço “${slug}”. Ela pode ter sido excluída ou o endereço mudou.`),
        h('a', { class: 'pbtn pbtn--ghost', href: '#/materias' }, 'Ver todas as publicações'),
      ),
    );
    return;
  }
  const id = (data as { id: string }).id;
  history.replaceState(null, '', `#/editar/${id}`);
  lastHash = location.hash;
  await editorView(target, id);
}
window.addEventListener('hashchange', () => void route());

async function enter() {
  const { data } = await sb().auth.getUser();
  const user = data.user;
  if (!user) return loginView();
  const { data: row, error } = await sb().from('editors').select('name,email').eq('user_id', user.id).maybeSingle();
  if (error) return loginView(errMsg(error));
  if (!row) return notEditor(user.email ?? '');
  me = row as Editor;
  main = null;
  await route();
}

/**
 * Links que chegam por e-mail (Esqueci minha senha):
 * - novo formato: /painel/?token_hash=…&type=recovery → confirmado aqui com verifyOtp,
 *   funciona em qualquer navegador/aparelho (pediu no computador, abriu no celular);
 * - formato antigo (?code=…) só funciona no navegador que pediu;
 * - link vencido/usado volta com error_code na URL.
 */
const LINK_EXPIRED = 'Este link expirou ou já foi usado. Peça outro em “Esqueci minha senha”.';
function readAuthLink() {
  const q = new URLSearchParams(location.search);
  const hashParams = /(^#|&)(error|error_code|error_description)=/.test(location.hash) ? new URLSearchParams(location.hash.slice(1)) : null;
  return {
    tokenHash: q.get('token_hash'),
    type: q.get('type'),
    code: q.get('code'),
    error: q.get('error_code') || q.get('error') || hashParams?.get('error_code') || hashParams?.get('error') || null,
  };
}
function cleanAuthLink() {
  history.replaceState(null, '', location.pathname + (location.hash.startsWith('#/') ? location.hash : ''));
}

async function boot() {
  if (!supabaseReady) return notConfigured();
  let recovering = false;
  sb().auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') {
      recovering = true;
      screen(h('h1', { class: 'auth__title' }, 'Criar nova senha'), newPasswordForm(() => {
        recovering = false;
        void enter();
      }));
    } else if (event === 'SIGNED_OUT') {
      me = null;
      main = null;
      loginView();
    } else if (event === 'SIGNED_IN' && !me && !recovering) {
      window.setTimeout(() => void enter(), 0);
    }
  });
  const link = readAuthLink();
  if (link.tokenHash && link.type === 'recovery') {
    cleanAuthLink();
    recovering = true;
    loginView('Abrindo o link…');
    const { error } = await sb().auth.verifyOtp({ token_hash: link.tokenHash, type: 'recovery' });
    // deu certo: o evento PASSWORD_RECOVERY já abriu "Criar nova senha"
    if (error) {
      recovering = false;
      loginView(LINK_EXPIRED);
    }
    return;
  }
  if (link.error) {
    cleanAuthLink();
    const { data } = await sb().auth.getSession();
    if (data.session) await enter();
    else loginView(LINK_EXPIRED);
    return;
  }
  const { data } = await sb().auth.getSession();
  if (link.code) cleanAuthLink();
  if (!recovering) {
    if (data.session) await enter();
    else loginView(link.code ? 'Este link de senha só abre no navegador em que foi pedido. Peça outro em “Esqueci minha senha” (o novo funciona em qualquer aparelho).' : undefined);
  }
}

void boot();
