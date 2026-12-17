import { $, $$, gsap } from './gsap';

/** Quanto o contador espera pelo número ao vivo antes de começar a contar (ms). */
const WAIT_LIVE = 900;

/**
 * Preloader curto (só na primeira visita da sessão): a capivara entra, o nome sobe,
 * o contador vai até o número de seguidores e o painel sobe revelando o site.
 * Resolve um pouco antes do fim, para o hero começar a animar por baixo da cortina.
 *
 * `followers` é o mesmo número ao vivo que o resto do site usa (initStats → /api/instagram).
 * O contador espera por ele até WAIT_LIVE ms; se a resposta chegar depois, o alvo é corrigido
 * no meio da contagem. Só sem resposta da API vale `fallback` (o mesmo número que o HTML já mostra).
 */
export function runIntro(followers: Promise<number | null>, fallback: number): Promise<void> {
  const html = document.documentElement;
  const pre = $('.preloader');
  if (!pre || !html.classList.contains('is-intro')) return Promise.resolve();

  const panel = $('.preloader__panel', pre)!;
  const capy = $('.preloader__capy', pre);
  const words = $$('.preloader__line > span', pre);
  const evs = $$('.ev', pre);
  const count = $('[data-preload-count]', pre);
  const counter = { p: 0 };
  let live: number | null = null;
  const show = () => {
    if (count) count.textContent = String(Math.round(counter.p * (live ?? fallback))).padStart(3, '0');
  };

  return new Promise((resolve) => {
    gsap.set(evs, { '--ev-x': '0%' });
    const intro = gsap
      .timeline({ defaults: { ease: 'expo.out' } })
      .from(capy, { scale: 0, rotate: -40, duration: 1, ease: 'back.out(2)' })
      .from(words, { yPercent: 120, duration: 0.9, stagger: 0.07 }, 0.15)
      .to(evs, { '--ev-x': '18%', duration: 0.6, ease: 'back.out(3)' }, 0.75);

    const exit = () =>
      gsap
        .timeline({ delay: Math.max(0, intro.duration() - intro.time()) + 0.15 })
        .to(panel, { yPercent: -100, borderBottomLeftRadius: '50% 14vh', borderBottomRightRadius: '50% 14vh', duration: 1.05, ease: 'expo.inOut' })
        .add(() => resolve(), '-=0.6')
        .add(() => {
          html.classList.remove('is-intro');
          try {
            sessionStorage.setItem('arp:intro', '1');
          } catch {
            /* modo privado */
          }
        });

    let started = false;
    const startCount = () => {
      if (started) return;
      started = true;
      gsap.to(counter, { p: 1, duration: 1.1, ease: 'power2.inOut', onUpdate: show, onComplete: exit });
    };
    const minStart = new Promise((r) => window.setTimeout(r, 100));
    followers
      .then((n) => {
        if (n) live = n;
        if (started) show(); // chegou no meio (ou depois) da contagem: corrige o número na tela
      })
      .catch(() => {})
      .finally(() => void minStart.then(startCount));
    window.setTimeout(startCount, WAIT_LIVE);
  });
}
