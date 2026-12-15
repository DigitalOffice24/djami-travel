/* «Джами» — общее для всех страниц: Метрика и цели, метки источника, отправка заявок (контракт lead-endpoint),
   на внутренних страницах — меню, тема, лента дней. Главная (page-home) свои меню/тему/ленту берёт из home.js (образец D). Без зависимостей. */
(function () {
  var D = window.DJAMI || {}, doc = document, root = doc.documentElement;
  var home = doc.body.classList.contains('page-home');
  var THEMES = ['dusk', 'day', 'brand'];

  /* --- Метрика: подключается только при заданном ID --- */
  var clientId = '';
  function goal(name, params) {
    try { if (D.metrika && window.ym) { if (params) window.ym(Number(D.metrika), 'reachGoal', name, params); else window.ym(Number(D.metrika), 'reachGoal', name); } } catch (e) {}
  }
  if (D.metrika) {
    (function (m, e, t, r, i, k, a) { m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); }; m[i].l = 1 * new Date(); k = e.createElement(t); a = e.getElementsByTagName(t)[0]; k.async = 1; k.src = r; a.parentNode.insertBefore(k, a); })(window, doc, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym');
    window.ym(Number(D.metrika), 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false });
    try { window.ym(Number(D.metrika), 'getClientID', function (id) { clientId = id || ''; }); } catch (e) {}
  }
  doc.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-goal]');
    if (a) { goal(a.getAttribute('data-goal')); return; }
    var l = e.target.closest && e.target.closest('a[href]');
    if (!l) return;
    var h = l.getAttribute('href') || '';
    if (h.indexOf('mailto:') === 0) goal('cta_email');
    else if (/\.pdf($|\?)/i.test(h)) goal('guide_download');
  });

  /* --- метки источника: сохраняются на первом заходе --- */
  var KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'yclid'];
  var marks = {};
  try { marks = JSON.parse(localStorage.getItem('djami-marks') || '{}'); } catch (e) {}
  var q = new URLSearchParams(location.search), fresh = false;
  KEYS.forEach(function (k) { if (q.get(k) && !marks[k]) { marks[k] = q.get(k); fresh = true; } });
  if (fresh) { try { localStorage.setItem('djami-marks', JSON.stringify(marks)); } catch (e) {} }

  /* --- отправка заявки: JSON по контракту lead-endpoint (POST /api/lead) --- */
  function normPhone(v) {
    var d = String(v).replace(/\D/g, '');
    if (d.length === 11 && (d[0] === '8' || d[0] === '7')) d = '7' + d.slice(1);
    else if (d.length === 10) d = '7' + d;
    return d.length === 11 ? '+7 ' + d.slice(1, 4) + ' ' + d.slice(4, 7) + '-' + d.slice(7, 9) + '-' + d.slice(9) : null;
  }
  function common(kind) {
    return { form_kind: kind, consent_pd: true, consent_at: new Date().toISOString(), consent_text_version: 'draft-1', page_url: location.href, referrer: doc.referrer, utm: marks, yclid: marks.yclid || '', ym_client_id: clientId || '' };
  }
  var OKMSG = 'Заявка принята. Мы свяжемся с вами в рабочее время.', BADMSG = 'Не получилось отправить. Позвоните или напишите в WhatsApp — данные в форме сохранены.';
  var sending = false;
  function post(kind, data, ok, fail) {
    if (sending) return; sending = true;
    if (!D.endpoint) { sending = false; ok(false); return; }
    fetch(D.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); sending = false; goal('lead_form_submit', { form: kind }); ok(true); })
      .catch(function () { sending = false; fail(BADMSG); });
  }

  /* форма-«фраза» на главной (валидацию и показ ответа делает home.js) */
  window.djamiSend = function (f, ok, fail) {
    var g = function (n) { return f.elements[n] ? String(f.elements[n].value || '').trim() : ''; };
    if (g('website')) { ok(); return; }                               /* поле-ловушка */
    var parts = [];
    if (g('month')) parts.push('Приедем ' + g('month')); if (g('group')) parts.push('нас: ' + g('group'));
    if (g('wish')) parts.push('Важно: ' + g('wish')); if (g('call')) parts.push('Позвонить: ' + g('call'));
    var data = common('price');
    data.name = g('name') || 'Не указано'; data.phone = normPhone(g('phone')) || g('phone');
    data.offer = g('program'); data.comment = parts.join('. ');
    data.consent_marketing = !!(f.elements.consent_marketing && f.elements.consent_marketing.checked);
    post('price', data, function () { ok(); }, fail);
  };
  var phraseForm = doc.querySelector('form.form');
  if (phraseForm) { var op = false; phraseForm.addEventListener('focusin', function () { if (!op) { op = true; goal('lead_form_open', { form: 'price' }); } }); }

  // Only a click on the link opens a draft. No CRM call, lead event or automatic message.
  doc.querySelectorAll('[data-draft]').forEach(function (panel) {
    var link = panel.querySelector('[data-compose]');
    var url = new URL(link.href);
    function draft() {
      var parts = [panel.dataset.draft === 'corporate'
        ? 'Здравствуйте! Прошу рассчитать поездку для команды.'
        : 'Здравствуйте! Помогите, пожалуйста, подобрать поездку.'];
      panel.querySelectorAll('.ff').forEach(function (box) {
        var text = box.querySelector('input,textarea').value.trim();
        if (text) parts.push(box.querySelector('label').textContent.trim() + ' — ' + text);
      });
      url.searchParams.set('text',parts.join('\n'));
      link.href=url.href;
    }
    panel.addEventListener('input',draft);
    link.addEventListener('click',draft);
    draft();
  });

  /* --- формы внутренних страниц: корпоративная, гайд, «узнать цену» --- */
  [].forEach.call(doc.querySelectorAll('form.lead'), function (f) {
    var opened = false, kind = f.getAttribute('data-form');
    var ok = f.querySelector('.lead__ok'), err = f.querySelector('.lead__err'), sbtn = f.querySelector('button[type=submit]');
    f.addEventListener('focusin', function () { if (!opened) { opened = true; goal('lead_form_open', { form: kind }); } });
    f.addEventListener('input', function () { if (f.getAttribute('data-sent')) { f.removeAttribute('data-sent'); sbtn.disabled = false; sbtn.classList.remove('is-done'); ok.textContent = ''; } });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sending || f.getAttribute('data-sent')) return;             /* двойное нажатие не создаёт вторую заявку */
      err.hidden = true; ok.textContent = '';
      [].forEach.call(f.querySelectorAll('.ff__err,.chk__err'), function (n) { n.parentNode.removeChild(n); });
      var bad = null;
      [].forEach.call(f.querySelectorAll('[required]'), function (el) {
        var invalid = el.type === 'checkbox' ? !el.checked : !String(el.value).trim();
        if (el.name === 'phone' && !invalid && !normPhone(el.value)) invalid = true;
        el.setAttribute('aria-invalid', invalid ? 'true' : 'false');
        if (invalid) {                                                  /* сообщение у поля, введённое не стирается */
          var m = doc.createElement('small'); m.className = el.type === 'checkbox' ? 'chk__err' : 'ff__err'; m.setAttribute('role', 'alert');
          m.textContent = el.type === 'checkbox' ? 'Нужно согласие.' : el.name === 'phone' ? 'Проверьте номер: 10–11 цифр.' : 'Заполните поле.';
          el.parentNode.appendChild(m);
        }
        if (invalid && !bad) bad = el;
      });
      if (bad) { bad.focus(); return; }
      if (f.elements.website && f.elements.website.value) { ok.textContent = OKMSG; return; }
      var data = common(kind);
      [].forEach.call(f.elements, function (el) { if (el.name && el.type !== 'checkbox' && !/^(website|utm|yclid|ym_client_id|page_url|referrer|form_kind)$/.test(el.name)) data[el.name] = el.value; });
      data.phone = normPhone(data.phone);
      data.consent_marketing = !!f.elements.consent_marketing.checked;
      sbtn.disabled = true;
      post(kind, data, function (real) {
        ok.textContent = real ? OKMSG : 'Заявка проверена. В режиме просмотра данные остаются у вас.';
        var after = doc.querySelector('.guide-after'); if (after && kind === 'guide') after.hidden = false;
        if (real) { f.setAttribute('data-sent', '1'); sbtn.classList.add('is-done'); } else sbtn.disabled = false;   /* после успеха кнопка неактивна до правки полей */
      }, function (m) { err.textContent = m; err.hidden = false; sbtn.disabled = false; });
    });
  });

  if (home) return;

  /* --- внутренние страницы: меню, тема (как в образце D, три темы) --- */
  var mb = doc.querySelector('.site-header__menu'), menu = doc.getElementById('menu'), open = false;
  function setMenu(o, focusBtn) {
    open = o; menu.classList.toggle('is-open', o); if (o) menu.removeAttribute('inert'); else menu.setAttribute('inert', '');
    mb.setAttribute('aria-expanded', o ? 'true' : 'false'); mb.textContent = o ? 'Закрыть' : 'Меню'; root.classList.toggle('menu-open', o);
    if (o) { var a = menu.querySelector('a'); if (a) a.focus({ preventScroll: true }); } else if (focusBtn) mb.focus({ preventScroll: true });
  }
  if (mb && menu) {
    mb.addEventListener('click', function () { setMenu(!open, true); });
    menu.addEventListener('click', function (e) { if (e.target.closest('.menu__list a')) setMenu(false, false); });
    doc.addEventListener('keydown', function (e) { if (open && e.key === 'Escape') setMenu(false, true); });
  }
  var themeBtns = [].slice.call(doc.querySelectorAll('.theme-opt'));
  function syncTheme() { var cur = root.getAttribute('data-theme') || 'dusk'; themeBtns.forEach(function (b) { var on = b.dataset.themeValue === cur; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; }); }
  function setTheme(t) {
    if (t === 'day' || t === 'brand') root.setAttribute('data-theme', t); else root.removeAttribute('data-theme');
    try { localStorage.setItem('djami-theme', t); } catch (e) {}
    syncTheme();
  }
  themeBtns.forEach(function (b) {
    b.addEventListener('click', function () { setTheme(b.dataset.themeValue); });
    b.addEventListener('keydown', function (e) {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key) < 0) return;
      e.preventDefault();
      var g = [].slice.call(b.parentNode.querySelectorAll('.theme-opt')), o = g[(g.indexOf(b) + 1) % g.length];
      setTheme(o.dataset.themeValue); o.focus();
    });
  });
  syncTheme();

  /* --- лента дней (как на главной): полоса прокрутки, стрелки, перетаскивание мышью --- */
  [].forEach.call(doc.querySelectorAll('.days'), function (days) {
    var bar = days.parentNode.querySelector('.days-bar'), thumb = bar && bar.querySelector('.days-bar__thumb'), drag = null, moved = 0;
    function update() {
      var sw = days.scrollWidth, cw = days.clientWidth;
      days.classList.toggle('has-more', cw > 0 && days.scrollLeft < sw - cw - 2);
      if (!bar) return;
      if (!cw || sw <= cw + 1) { bar.hidden = true; return; }
      bar.hidden = false; thumb.style.width = (cw / sw * 100) + '%'; thumb.style.left = (days.scrollLeft / sw * 100) + '%';
    }
    days.addEventListener('scroll', update, { passive: true }); window.addEventListener('resize', update);
    days.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault();
      days.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * 340, behavior: 'smooth' });
    });
    days.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse' || e.button !== 0 || days.scrollWidth <= days.clientWidth + 1) return; drag = { x: e.clientX, sl: days.scrollLeft }; moved = 0; days.classList.add('is-dragging'); });
    days.addEventListener('pointermove', function (e) { if (!drag) return; var dx = e.clientX - drag.x; moved = Math.max(moved, Math.abs(dx)); days.scrollLeft = drag.sl - dx; });
    function end() { drag = null; days.classList.remove('is-dragging'); }
    days.addEventListener('pointerup', end); days.addEventListener('pointercancel', end); days.addEventListener('dragstart', function (e) { e.preventDefault(); });
    update(); if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(update);
  });
})();
