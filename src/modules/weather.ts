import { $ } from './gsap';
import { site } from '../config';

/** `time` = horário da leitura: segundos Unix (atual) ou "AAAA-MM-DDTHH:MM" no fuso de Rio Preto (formato antigo). */
type Reading = { temperature_2m: number; weather_code: number; is_day: number; time?: number | string };
/** `at` = quando buscamos; `obs` = quando o Open-Meteo mediu. Ambos em ms. */
type Stored = { at: number; obs: number; data: Reading };

const CACHE_KEY = 'arp:weather:v2';
const MIN = 60 * 1000;
/** O Open-Meteo recalcula o "agora" a cada 15 min: buscar mais vezes que isso não traz dado novo. */
const REFRESH = 15 * MIN;
/** Depois de uma falha, tenta de novo mais cedo. */
const RETRY = 5 * MIN;
/** Até aqui a leitura vale como "agora" (15 min do Open-Meteo + cache da Vercel). */
const LIVE_MAX = 75 * MIN;
/** Leitura mais velha que isso não é exibida: o chip some. */
const SHOW_MAX = 3 * 60 * MIN;

const describe = (code: number, day: boolean): { icon: string; label: string; note?: string } => {
  if (code === 0) return { icon: day ? 'i-sun' : 'i-moon', label: 'céu limpo' };
  if (code === 1) return { icon: day ? 'i-sun' : 'i-moon', label: 'poucas nuvens' };
  if (code === 2) return { icon: day ? 'i-cloud-sun' : 'i-cloud-moon', label: 'parcialmente nublado' };
  if (code === 3) return { icon: 'i-cloud', label: 'nublado' };
  if (code === 45 || code === 48) return { icon: 'i-fog', label: 'neblina', note: 'neblina' };
  if (code >= 51 && code <= 57) return { icon: 'i-rain', label: 'garoa', note: 'garoando' };
  if (code === 65 || code === 67 || code === 81 || code === 82) return { icon: 'i-rain', label: 'chuva forte', note: 'chuva forte' };
  if ((code >= 61 && code <= 67) || code === 80) return { icon: 'i-rain', label: 'chuva', note: 'chovendo' };
  if (code >= 95) return { icon: 'i-storm', label: 'tempestade', note: 'tempestade, cuidado' };
  return { icon: 'i-cloud', label: 'nublado' };
};

const mood = (t: number) => {
  if (t >= 36) return 'Rio Preto sendo Rio Preto';
  if (t >= 31) return 'calorzinho básico';
  if (t >= 25) return 'agradável (pra Rio Preto)';
  if (t >= 19) return 'fresquinho';
  return 'frio raro, aproveita';
};

const isReading = (d: unknown): d is Reading =>
  !!d &&
  typeof (d as Reading).temperature_2m === 'number' &&
  Number.isFinite((d as Reading).temperature_2m) &&
  typeof (d as Reading).weather_code === 'number';

/** Horário da leitura em ms. Rio Preto não tem horário de verão desde 2019: UTC-3 fixo. */
const observedAt = (d: Reading, fallback: number) => {
  let t = NaN;
  if (typeof d.time === 'number') t = d.time * 1000;
  else if (typeof d.time === 'string') t = Date.parse(`${d.time}:00-03:00`);
  return Number.isFinite(t) ? Math.min(t, Date.now()) : fallback;
};

const hhmm = (ms: number) =>
  new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: site.city.tz }).format(ms).replace(':', 'h');

const load = (): Stored | null => {
  try {
    const s = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as Stored | null;
    return s && typeof s.at === 'number' && typeof s.obs === 'number' && isReading(s.data) ? s : null;
  } catch {
    return null;
  }
};

const save = (data: Reading): Stored => {
  const now = Date.now();
  const s = { at: now, obs: observedAt(data, now), data };
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(s));
  } catch {
    /* modo privado / sem espaço: segue sem cache */
  }
  return s;
};

const withTimeout = async (url: string, ms = 5000) => {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    const json = res.ok ? ((await res.json()) as { current?: unknown }) : null;
    return isReading(json?.current) ? json.current : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
};

/** 1º: nossa função /api/clima (cache de 15 min na Vercel; a chave opcional fica no servidor). */
const fromProxy = () => withTimeout('/api/clima', 4000);

/** Plano B: Open-Meteo direto do navegador (gratuito, sem chave). */
const fromOpenMeteo = () => {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: String(site.city.lat),
    longitude: String(site.city.lon),
    current: 'temperature_2m,weather_code,is_day',
    timezone: site.city.tz,
    timeformat: 'unixtime',
  }).toString();
  return withTimeout(url.toString());
};

const render = (chip: HTMLElement, s: Stored | null) => {
  const age = s ? Date.now() - s.obs : Infinity;
  if (!s || age > SHOW_MAX) {
    // sem dado confiável: melhor não mostrar nada do que mostrar algo inventado
    chip.hidden = true;
    return;
  }

  const stale = age > LIVE_MAX;
  const t = Math.round(s.data.temperature_2m);
  const { icon, label, note } = describe(s.data.weather_code, s.data.is_day === 1);
  const when = hhmm(s.obs);

  chip.classList.toggle('weather--stale', stale);
  $('.weather__label', chip)!.textContent = stale ? 'Rio Preto' : 'Rio Preto agora';
  $('[data-weather-temp]', chip)!.textContent = `${t}°C`;
  $('[data-weather-note]', chip)!.textContent = stale ? `medido às ${when}` : (note ?? mood(t));
  $('[data-weather-icon]', chip)?.setAttribute('href', `#${icon}`);
  chip.setAttribute(
    'aria-label',
    stale
      ? `Rio Preto: ${t} graus, ${label}. Última leitura às ${when}, pode estar desatualizada`
      : `Rio Preto agora: ${t} graus, ${label}`,
  );
  chip.title = stale ? `${label} · última leitura às ${when}, pode estar desatualizada` : `${label} · atualizado às ${when}`;
  chip.hidden = false;
};

/**
 * Temperatura ao vivo de Rio Preto (Open-Meteo).
 * - Atualiza sozinha a cada 15 min, só com a aba visível (aba em segundo plano não gasta requisição).
 * - Cache no localStorage, compartilhado entre abas: dentro de 15 min ninguém busca de novo.
 * - API fora do ar? Mostra a última leitura válida (até 3 h), marcada como "medido às HHhMM".
 *   Sem leitura recente, o selo simplesmente não aparece.
 */
export function initWeather() {
  const chip = $<HTMLElement>('[data-weather]');
  if (!chip) return;

  let timer = 0;
  let busy = false;

  const schedule = (ms: number) => {
    window.clearTimeout(timer);
    if (document.visibilityState === 'visible') timer = window.setTimeout(update, Math.max(ms, 30 * 1000));
  };

  async function update() {
    if (busy) return;
    busy = true;
    let s = load();
    let failed = false;
    if (!s || Date.now() - s.at >= REFRESH) {
      const data = (await fromProxy()) ?? (await fromOpenMeteo());
      if (data) s = save(data);
      else failed = true;
    }
    render(chip!, s);
    busy = false;
    schedule(failed ? RETRY : REFRESH - (Date.now() - (s?.at ?? 0)));
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void update();
    else window.clearTimeout(timer);
  });

  void update();
}
