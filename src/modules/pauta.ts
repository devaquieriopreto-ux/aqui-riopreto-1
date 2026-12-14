import { $, $$, gsap, reduceMotion } from './gsap';

export type PautaData = {
  kind: string;
  kindOther: string;
  where: string;
  when: string;
  whenDate: string;
  what: string;
  media: string;
  instagram: string;
  anon: boolean;
};

const brDate = (iso: string) => {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
};

const handle = (v: string) =>
  v.trim().replace(/^@+/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '');

/** Mensagem do Direct a partir das escolhas (só entra o que foi respondido). */
export function buildPauta(d: PautaData) {
  const kind = d.kind === 'outro' ? d.kindOther.trim() || 'uma sugestão' : d.kind || 'uma sugestão';
  const lines: string[] = [];
  const where = d.where.trim();
  if (where) lines.push(`📍 Onde: ${where}`);
  const when = d.when === 'data' ? brDate(d.whenDate) : d.when;
  if (when) lines.push(`🕒 Quando: ${when}`);
  const what = d.what.trim();
  if (what) lines.push(`📝 ${what}`);

  const media = d.media ? `Tenho ${d.media} pra mandar aqui na conversa.` : '';
  const ig = handle(d.instagram);
  let credit = '';
  if (d.anon) credit = 'Prefiro não ser identificado.';
  else if (ig) credit = `Se publicar, o crédito é @${ig}.`;

  return [`Oi, Aqui é Rio Preto! Vim pelo site e tenho ${kind} pra mandar.`, lines.join('\n'), [media, credit].filter(Boolean).join('\n')]
    .filter(Boolean)
    .join('\n\n');
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // navegadores antigos / sem permissão: seleção + execCommand
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
    document.body.append(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

/** Montador de sugestão (página Sugestões): copia a mensagem e abre o Direct do Instagram. */
export function initPauta() {
  const form = $<HTMLFormElement>('[data-pauta-form]');
  const text = $<HTMLTextAreaElement>('[data-pauta-text]');
  const send = $<HTMLAnchorElement>('[data-pauta-send]');
  if (!form || !text || !send) return;
  const reset = $<HTMLButtonElement>('[data-pauta-reset]');
  const hint = $('[data-pauta-hint]');
  const status = $('[data-pauta-status]');
  const bubble = text.closest<HTMLElement>('.dm__bubble');
  const hintDefault = hint?.innerHTML ?? '';
  let edited = false;
  let last = '';

  const read = (): PautaData => {
    const fd = new FormData(form);
    const s = (k: string) => String(fd.get(k) ?? '');
    return {
      kind: s('kind'),
      kindOther: s('kind_other'),
      where: s('where'),
      when: s('when'),
      whenDate: s('when_date'),
      what: s('what'),
      media: s('media'),
      instagram: s('instagram'),
      anon: fd.get('anon') === '1',
    };
  };

  const grow = () => {
    text.style.height = 'auto';
    text.style.height = `${text.scrollHeight}px`;
  };

  const syncOthers = (focusName?: string) => {
    $$<HTMLElement>('[data-other-for]', form).forEach((field) => {
      const name = field.dataset.otherFor!;
      const on = $$<HTMLInputElement>(`input[name="${name}"][data-other]`, form).some((i) => i.checked);
      if (field.hidden === !on) return;
      field.hidden = !on;
      const input = field.querySelector<HTMLInputElement>('input');
      if (on && input && focusName === name) {
        if (!reduceMotion) gsap.from(field, { height: 0, opacity: 0, duration: 0.45, ease: 'power3.out', clearProps: 'all' });
        input.focus({ preventScroll: true });
      }
    });
  };

  const update = (e?: Event) => {
    const target = e?.target as HTMLInputElement | undefined;
    syncOthers(target?.name);
    // "não me identifique" e @ não combinam: o @ fica desativado
    const anon = form.elements.namedItem('anon') as HTMLInputElement | null;
    const ig = form.elements.namedItem('instagram') as HTMLInputElement | null;
    if (anon && ig) ig.disabled = anon.checked;
    if (edited) return;
    const message = buildPauta(read());
    if (message === last) return;
    last = message;
    text.value = message;
    grow();
    if (status) status.textContent = '';
    if (bubble && !reduceMotion && e) gsap.fromTo(bubble, { scale: 0.97 }, { scale: 1, duration: 0.5, ease: 'back.out(3)', overwrite: true });
  };

  const setEdited = (on: boolean) => {
    edited = on;
    if (reset) reset.hidden = !on;
    bubble?.classList.toggle('is-edited', on);
    if (hint)
      hint.innerHTML = on
        ? '<svg class="icon" aria-hidden="true"><use href="#i-edit" /></svg> Mensagem editada por você: as escolhas acima não mudam mais o texto.'
        : hintDefault;
  };

  text.addEventListener('input', () => {
    if (!edited) setEdited(true);
    grow();
  });
  reset?.addEventListener('click', () => {
    setEdited(false);
    last = '';
    update();
    text.focus();
  });

  // o link abre o Direct normalmente (nova aba); antes disso, a mensagem vai pra área de transferência
  send.addEventListener('click', () => {
    const msg = text.value.trim();
    void copy(msg).then((ok) => {
      if (!status) return;
      status.textContent = ok
        ? 'Mensagem copiada! No Direct, é só colar e anexar a foto ou o vídeo.'
        : 'Não deu para copiar automaticamente. Selecione o texto da mensagem, copie e cole no Direct.';
      status.classList.toggle('is-error', !ok);
    });
  });

  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('submit', (e) => e.preventDefault());
  window.addEventListener('resize', grow, { passive: true });
  update();
}
