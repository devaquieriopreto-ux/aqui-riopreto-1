import { h, icon, toast, confirmDialog } from './ui';
import { richText } from './richtext';
import { compressImage, uploadImage } from './image';
import { errMsg } from './sb';
import { embedSrc } from '../news/render';
import { safeUrl } from '../lib/sanitize';
import type { Block } from '../news/types';

type BlockCtl = { el: HTMLElement; value: () => Block | null; type: Block['type'] };
const BLOCK_LABEL: Record<Block['type'], string> = { text: 'Texto', image: 'Imagem', embed: 'Vídeo / Instagram', link: 'Link externo' };

const field = (label: string, input: HTMLElement, hint?: string) =>
  h('label', { class: 'pfield' }, h('span', {}, label), input, hint ? h('small', {}, hint) : null);

/**
 * Editor de conteúdo em blocos (texto formatado, imagem, vídeo/Instagram, link).
 * O mesmo das matérias e dos parceiros: o site desenha os dois com news/render.ts.
 */
export function blockEditor(changed: () => void, opts: { folder?: string; empty?: string } = {}) {
  const blocksBox = h('div', { class: 'pblocks' });
  let blocks: BlockCtl[] = [];


  function makeBlock(b: Block): BlockCtl {
    let value: () => Block | null;
    let body: HTMLElement;
    if (b.type === 'text') {
      const rte = richText(b.html, changed);
      body = rte.el;
      value = () => {
        const html = rte.value();
        return rte.text().trim() ? { type: 'text', html } : null;
      };
    } else if (b.type === 'image') {
      const url = h('input', { class: 'pinput', type: 'url', value: b.url ?? '', placeholder: 'https://…' }) as HTMLInputElement;
      const alt = h('input', { class: 'pinput', value: b.alt ?? '', placeholder: 'Descrição da imagem' }) as HTMLInputElement;
      const caption = h('input', { class: 'pinput', value: b.caption ?? '', placeholder: 'Legenda (opcional)' }) as HTMLInputElement;
      const credit = h('input', { class: 'pinput', value: b.credit ?? '', placeholder: 'Crédito (opcional)' }) as HTMLInputElement;
      const prev = h('div', { class: 'pblock__img' });
      const file = h('input', { type: 'file', accept: 'image/*', class: 'visually-hidden' }) as HTMLInputElement;
      const show = () => {
        const s = safeUrl(url.value, false);
        prev.replaceChildren(s ? h('img', { src: s, alt: '' }) : h('span', {}, 'Sem imagem'));
      };
      file.addEventListener('change', async () => {
        const f = file.files?.[0];
        if (!f) return;
        prev.replaceChildren(h('span', {}, 'Enviando…'));
        try {
          url.value = await uploadImage(await compressImage(f), opts.folder ?? 'materias');
          show();
          changed();
        } catch (err) {
          toast(errMsg(err), 'error');
          show();
        }
      });
      url.addEventListener('change', show);
      show();
      body = h('div', { class: 'pblock__grid' },
        h('div', {}, prev, h('label', { class: 'pbtn pbtn--ghost pbtn--sm pblock__upload' }, icon('i-image'), 'Enviar arquivo', file)),
        h('div', { class: 'pblock__fields' }, field('Endereço da imagem', url), field('Descrição (alt)', alt), field('Legenda', caption), field('Crédito', credit)),
      );
      value = () => {
        const s = safeUrl(url.value, false);
        return s ? { type: 'image', url: s, alt: alt.value.trim(), caption: caption.value.trim() || undefined, credit: credit.value.trim() || undefined } : null;
      };
    } else if (b.type === 'embed') {
      const url = h('input', { class: 'pinput', type: 'url', value: b.url ?? '', placeholder: 'https://www.youtube.com/watch?v=… ou https://www.instagram.com/p/…' }) as HTMLInputElement;
      const prev = h('p', { class: 'pblock__hint' });
      const check = () => {
        const e = embedSrc(url.value.trim());
        prev.textContent = !url.value.trim() ? 'Cole o link de um vídeo do YouTube ou de um post/Reels do Instagram.' : e ? `✓ ${e.kind === 'youtube' ? 'Vídeo do YouTube' : 'Post do Instagram'} reconhecido.` : 'Link não reconhecido: vai aparecer como link comum.';
        prev.classList.toggle('is-ok', Boolean(e));
      };
      url.addEventListener('input', check);
      check();
      body = h('div', {}, field('Link do vídeo ou post', url), prev);
      value = () => {
        const s = safeUrl(url.value, false);
        return s ? { type: 'embed', url: s } : null;
      };
    } else {
      const url = h('input', { class: 'pinput', type: 'url', value: b.url ?? '', placeholder: 'https://…' }) as HTMLInputElement;
      const label = h('input', { class: 'pinput', value: b.label ?? '', placeholder: 'Texto do link, ex.: Veja a programação completa' }) as HTMLInputElement;
      body = h('div', { class: 'pblock__fields pblock__fields--row' }, field('Endereço', url), field('Texto do botão', label));
      value = () => {
        const s = safeUrl(url.value);
        return s ? { type: 'link', url: s, label: label.value.trim() || undefined } : null;
      };
    }
    const ctl: BlockCtl = { el: h('section', { class: `pblock pblock--${b.type}` }), value, type: b.type };
    const move = (dir: -1 | 1) => {
      const i = blocks.indexOf(ctl);
      const j = i + dir;
      if (j < 0 || j >= blocks.length) return;
      [blocks[i], blocks[j]] = [blocks[j]!, blocks[i]!];
      redraw();
      changed();
      ctl.el.querySelector<HTMLButtonElement>(dir < 0 ? '[data-up]' : '[data-down]')?.focus();
    };
    ctl.el.append(
      h('header', { class: 'pblock__head' },
        h('span', { class: 'pblock__type' }, BLOCK_LABEL[b.type]),
        h('div', { class: 'pblock__tools' },
          h('button', { type: 'button', class: 'pbtn pbtn--icon', 'aria-label': 'Subir bloco', 'data-up': '', onclick: () => move(-1) }, icon('i-arrow-up-right', 'icon icon--up')),
          h('button', { type: 'button', class: 'pbtn pbtn--icon', 'aria-label': 'Descer bloco', 'data-down': '', onclick: () => move(1) }, icon('i-arrow-down')),
          h('button', {
            type: 'button',
            class: 'pbtn pbtn--icon pbtn--icon-danger',
            'aria-label': 'Remover bloco',
            onclick: async () => {
              const v = ctl.value();
              if (v && !(await confirmDialog({ title: 'Remover este bloco?', ok: 'Remover', danger: true }))) return;
              blocks = blocks.filter((x) => x !== ctl);
              redraw();
              changed();
            },
          }, icon('i-close')),
        ),
      ),
      body,
    );
    return ctl;
  }

  const redraw = () => {
    blocksBox.replaceChildren(...blocks.map((b) => b.el));
    if (!blocks.length) blocksBox.append(h('p', { class: 'pblocks__empty' }, opts.empty ?? 'Nenhum bloco ainda. Comece com um texto.'));
  };
  const addBlock = (type: Block['type']) => {
    const empty: Record<Block['type'], Block> = {
      text: { type: 'text', html: '' },
      image: { type: 'image', url: '' },
      embed: { type: 'embed', url: '' },
      link: { type: 'link', url: '' },
    };
    const ctl = makeBlock(empty[type]);
    blocks.push(ctl);
    redraw();
    ctl.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    ctl.el.querySelector<HTMLElement>('[contenteditable], input')?.focus({ preventScroll: true });
    changed();
  };
  const addBar = h('div', { class: 'padd', role: 'group', 'aria-label': 'Adicionar bloco' },
    h('span', { class: 'padd__label' }, 'Adicionar:'),
    h('button', { type: 'button', class: 'pbtn pbtn--ghost pbtn--sm', onclick: () => addBlock('text') }, icon('i-edit'), 'Texto'),
    h('button', { type: 'button', class: 'pbtn pbtn--ghost pbtn--sm', onclick: () => addBlock('image') }, icon('i-image'), 'Imagem'),
    h('button', { type: 'button', class: 'pbtn pbtn--ghost pbtn--sm', onclick: () => addBlock('embed') }, icon('i-reels'), 'Vídeo / Instagram'),
    h('button', { type: 'button', class: 'pbtn pbtn--ghost pbtn--sm', onclick: () => addBlock('link') }, icon('i-link'), 'Link'),
  );

  return {
    /** Lista de blocos + barra "Adicionar". */
    box: blocksBox,
    addBar,
    /** Blocos preenchidos, na ordem (os vazios ficam de fora). */
    values: () => blocks.map((b) => b.value()).filter((b): b is Block => Boolean(b)),
    /** Troca todo o conteúdo (sem nada, começa com um bloco de texto vazio). */
    set(list: Block[]) {
      blocks = (list.length ? list : [{ type: 'text', html: '' } as Block]).map(makeBlock);
      redraw();
    },
  };
}
