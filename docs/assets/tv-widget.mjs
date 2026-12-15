import { isDagestanDestination } from './tourvisor-adapter.mjs';

export const agencyPage = 'https://248672.tourpage.ru/';

// Public tv-country and tv-departure attributes on tourvisor.ru/tours/.
// Only values checked against Tourvisor itself are used. See docs/tv-proof.md.
const countries = {
  EG: [1, 'Египет'], TH: [2, 'Таиланд'], IN: [3, 'Индия'], TR: [4, 'Турция'],
  TN: [5, 'Тунис'], GR: [6, 'Греция'], MV: [8, 'Мальдивы'], AE: [9, 'ОАЭ'],
  LK: [12, 'Шри-Ланка'], CN: [13, 'Китай'], VN: [16, 'Вьетнам'],
};

export const departures = [
  [1, 'Москва'], [5, 'Санкт-Петербург'], [27, 'Волгоград'], [23, 'Владивосток'],
  [3, 'Екатеринбург'], [10, 'Казань'], [17, 'Калининград'], [12, 'Красноярск'],
  [94, 'Махачкала'], [39, 'Минеральные Воды'], [8, 'Нижний Новгород'],
  [9, 'Новосибирск'], [21, 'Омск'], [28, 'Оренбург'], [2, 'Пермь'],
  [7, 'Самара'], [31, 'Саратов'], [56, 'Сочи'], [13, 'Сургут'], [14, 'Тюмень'],
  [4, 'Уфа'], [20, 'Хабаровск'], [6, 'Челябинск'],
].map(([id, name]) => ({ id, name }));

const normalize = text => String(text ?? '').trim().toLowerCase().replace(/ё/g, 'е').replace(/[\s–‑-]+/g, ' ');
function isDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value;
}

export function nativeParams(selection = {}) {
  const { origin, originId, from, to } = selection;
  if (isDagestanDestination(selection) || normalize(selection.name) === 'дагестан') return null;
  const country = countries[String(selection.country || '').toUpperCase()];
  const city = departures.find(d => normalize(origin)
    ? normalize(d.name) === normalize(origin)
    : d.id === Number(originId));
  const params = new URLSearchParams();
  if (country) params.set('country', country[0]);
  if (city) params.set('departure', city.id);
  if (isDate(from)) {
    const day = from.split('-').reverse().join('.');
    // Both ends of tv-flydates are DEPARTURE dates. Convert return to tour length.
    params.set('flydates', day + ',' + day);
  }
  const nights = Number(selection.nights) || (isDate(from) && isDate(to)
    ? (Date.parse(to) - Date.parse(from)) / 86400000 : 0);
  if (Number.isInteger(nights) && nights > 0 && nights <= 99) params.set('nights', nights + ',' + nights);
  return params;
}

const active = new WeakMap();
// Retry after a short delay or a reload if the agency's domain is still being changed.
let nextNativeAttempt = 0;
const nativeDomain = 'djami-travel.itechhub.ru';
function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

// Called only on an explicit request to see tours. Never on map/typing events.
export function mountTourvisor(host, selection = {}) {
  active.get(host)?.();
  const params = nativeParams(selection);
  host.replaceChildren();
  if (!params) return () => {};

  const { country, name, onStatus } = selection;
  const code = String(country || '').toUpperCase();
  const regionName = /^[A-Z]{2}$/.test(code) ? new Intl.DisplayNames(['ru'], { type: 'region' }).of(code) : '';
  const countryName = countries[code]?.[1] || selection.countryName || regionName || name;
  const box = element('section', 'dj-tv');
  box.setAttribute('aria-label', 'Поиск туров Tourvisor');
  box.style.cssText = 'width:100%;min-width:0;max-width:100%;color:inherit';
  const message = element('p', 'dj-tv__notice');
  message.setAttribute('role', 'status');
  message.style.cssText = 'margin:0 0 12px;line-height:1.4;font-size:1rem;color:inherit';
  const viewport = element('div', 'dj-tv__viewport');
  viewport.style.cssText = 'max-width:100%;overflow-x:auto;overscroll-behavior-x:contain';
  box.append(message, viewport);
  host.append(box);

  let stopped = false, timeout, settled, observer;
  function cancelNative() {
    clearTimeout(timeout);
    clearTimeout(settled);
    observer?.disconnect();
  }
  function cleanup() {
    stopped = true;
    cancelNative();
    box.remove();
    if (active.get(host) === cleanup) active.delete(host);
  }
  active.set(host, cleanup);
  function status(state, mode, text, extra = {}) {
    if (stopped) return;
    box.dataset.mode = mode;
    box.dataset.state = state;
    message.textContent = text;
    onStatus?.({ state, mode, message: text, ...extra });
  }
  function frameFor(src, title) {
    const frame = element('iframe', 'dj-tv__frame');
    frame.title = title;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = src;
    frame.style.cssText = 'display:block;width:100%;max-width:none;height:clamp(520px,78vh,950px);border:0;background:#f5f6f8';
    return frame;
  }

  function showAgency(afterFailure=false) {
    if (stopped || box.dataset.mode==='tourpage') return;
    if (afterFailure) nextNativeAttempt=Date.now()+120000;
    cancelNative();
    const frame = frameFor(agencyPage, 'Поиск туров на странице агентства «Джами» в Tourvisor');
    // TourPage switches layouts on touch capability, not on viewport width alone.
    // In a narrow desktop browser let guests scroll the complete form horizontally.
    const hint = element('p', 'dj-tv__scroll', 'Прокрутите форму вправо до кнопки поиска →');
    hint.style.cssText = 'margin:0 0 10px;color:inherit;font-size:.94rem';
    const desktop = navigator.maxTouchPoints === 0;
    const width = () => {
      const narrow = desktop && viewport.clientWidth < 960;
      hint.hidden = !narrow;
      frame.style.minWidth = narrow ? '960px' : '0px';
      viewport.tabIndex = narrow ? 0 : -1;
    };
    viewport.style.height = '';
    viewport.before(hint);
    viewport.replaceChildren(frame);
    width();
    observer = new ResizeObserver(width);
    observer.observe(viewport);

    const link = element('a', 'dj-tv__external', 'Открыть форму в отдельной вкладке ↗');
    link.href = agencyPage;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.style.cssText = 'display:inline-block;padding:12px 0;font-size:.95rem;line-height:1.4;color:inherit;text-decoration:underline;text-underline-offset:3px';
    box.append(link);
    // Cross-origin iframe load never proves a rendered form or selected country.
    status('manual', 'tourpage', selection.name
      ? 'Выберите город вылета и направление в форме Tourvisor. Выбор с карты не переносится.'
      : 'Выберите город вылета, направление и даты. Заявку на выбранный тур получит «Джами».');
  }

  // Only the requested iTechHub address may attempt native initialization. Tourvisor
  // enforces the binding. No credentials, alternate origins or proxying of the widget.
  if (location.protocol!=='https:' || location.hostname !== nativeDomain || Date.now()<nextNativeAttempt) {
    showAgency();
    return cleanup;
  }

  const url = new URL('./tv-host.html', import.meta.url);
  url.search = params;
  url.searchParams.set('module','9982908');
  const frame = frameFor(url.toString(), 'Поиск туров Tourvisor');
  // Keep the normal viewport during initialization, including on touch devices.
  frame.style.opacity = '0';
  frame.inert = true;
  viewport.style.height = '1px';
  function inspect() {
    if (stopped || frame.parentNode !== viewport) return;
    const doc = frame.contentDocument;
    const form = doc?.querySelector('.tv-search-form');
    if (!form || form.dataset.loadFailed) return showAgency(true);
    const fields = [...form.querySelectorAll('input:not([type=hidden])')].filter(i=>i.getClientRects().length);
    const text = normalize([form.innerText, ...fields.map(i=>i.value)].join(' '));
    // tv-loaded alone is also set after a rejected settings request.
    if (!text || !/вылет|турист|найти|взросл|ночей/.test(text)) {
      if (!settled && form.classList.contains('tv-loaded') && !text && !form.childElementCount) {
        settled=setTimeout(()=>{if(!stopped && !form.childElementCount)showAgency(true)},1200);
      }
      return;
    }
    nextNativeAttempt=0;
    const matched = Boolean(params.get('country') && text.includes(normalize(countryName)));
    cancelNative();
    frame.style.opacity = '';
    frame.inert = false;
    viewport.style.height = '';
    const note = matched
      ? 'Проверьте город вылета, даты и число туристов в форме Tourvisor.'
      : 'Уточните страну' + (countryName ? ' «' + countryName + '»' : '') + ' и параметры поездки в форме Tourvisor.';
    status('ready', 'native', note, { countryMatched: matched });
  }
  frame.addEventListener('load', () => {
    if (stopped || frame.parentNode !== viewport) return;
    const doc = frame.contentDocument;
    if (!doc?.body) return showAgency(true);
    observer = new MutationObserver(inspect);
    observer.observe(doc.body, { childList: true, subtree: true, characterData: true, attributes: true });
    inspect();
  }, { once: true });
  status('loading', 'native', 'Открываем поиск Tourvisor…');
  viewport.replaceChildren(frame);
  timeout = setTimeout(()=>showAgency(true), 9000);
  return cleanup;
}
