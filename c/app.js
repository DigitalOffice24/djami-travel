/* Джами — вариант В «Дверь». Разговор у двери, темы, формы. Без библиотек. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var params = new URLSearchParams(location.search);

  /* ?still (снимки): картинки грузим сразу, без ленивой загрузки */
  if (root.classList.contains('still')) {
    Array.prototype.forEach.call(document.images, function (img) { img.loading = 'eager'; img.decoding = 'sync'; });
  }

  /* ---------- Тема ---------- */
  var toggle = document.querySelector('.theme-toggle');
  function syncToggle() {
    var dark = root.getAttribute('data-theme') === 'dark';
    toggle.querySelector('.tt-label').textContent = dark ? 'Светлая тема' : 'Тёмная тема';
    toggle.setAttribute('aria-label', dark ? 'Включить светлую тему' : 'Включить тёмную тему');
  }
  toggle.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('djami-theme', next); } catch (e) {}
    syncToggle();
  });
  try {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
      var stored = null;
      try { stored = localStorage.getItem('djami-theme'); } catch (_) {}
      if (!stored && !params.get('theme')) { root.setAttribute('data-theme', e.matches ? 'dark' : 'light'); syncToggle(); }
    });
  } catch (e) {}
  syncToggle();

  /* ---------- Разговор ---------- */
  var MONTHS = ['в январе', 'в феврале', 'в марте', 'в апреле', 'в мае', 'в июне', 'в июле',
    'в августе', 'в сентябре', 'в октябре', 'в ноябре', 'в декабре'];

  var STEPS = {
    people: { q: 'Сколько вас будет?', opts: ['до 10', '10–20', '20–40', 'больше 40'],
      sum: function (v) { return v + ' человек'; } },
    days: { q: 'Сколько дней?', opts: ['3 дня', '5 дней', '7 дней'] },
    where: { q: 'Куда именно?', opts: ['Турция', 'ОАЭ', 'Египет', 'Куба', 'Мальдивы', 'Пока не решили'],
      sum: function (v) { return v === 'Пока не решили' ? 'направление обсудим' : v; } },
    when: { q: 'Когда?', opts: MONTHS.concat(['даты гибкие']), cls: 'months' }
  };

  var PATHS = {
    mountains: { label: 'Горы Дагестана', steps: ['days', 'when'], kind: 'price' },
    team: { label: 'Тур для команды', steps: ['people', 'days', 'when'], kind: 'team' },
    abroad: { label: 'За границу', steps: ['where', 'when'], kind: 'price' }
  };

  var state = { path: null, a: {}, edit: null, sent: false, method: null, time: null };

  var answers = document.querySelector('.answers');
  var answerBtns = Array.prototype.slice.call(answers.querySelectorAll('.answer'));
  var hint = document.querySelector('.hint');
  var flow = document.getElementById('flow');
  var summary = document.getElementById('summary');
  var step = document.getElementById('step');
  var contact = document.getElementById('contact');
  var contactQ = document.getElementById('contact-q');
  var accepted = document.getElementById('accepted');

  function current() {
    if (!state.path) return null;
    if (state.edit) return state.edit;
    var s = PATHS[state.path].steps;
    for (var i = 0; i < s.length; i++) if (!state.a[s[i]]) return s[i];
    return 'contact';
  }

  function parts() {
    var p = PATHS[state.path];
    var out = [{ text: p.label }];
    p.steps.forEach(function (k) {
      var v = state.a[k];
      if (v) out.push({ text: STEPS[k].sum ? STEPS[k].sum(v) : v, key: k });
    });
    return out;
  }

  function summaryText() { return parts().map(function (p) { return p.text; }).join(' · '); }

  function renderSummary(el, editable) {
    el.innerHTML = parts().map(function (p, i) {
      var dot = i ? '<span class="dot" aria-hidden="true">·</span> ' : '';
      var body = (p.key && editable)
        ? '<button type="button" class="sum-part" data-edit="' + p.key + '" aria-label="Изменить: ' + p.text + '">' + p.text + '</button>'
        : '<span>' + p.text + '</span>';
      return '<span class="grp">' + dot + body + '</span>';
    }).join(' ');
  }

  function renderStep(k) {
    var s = STEPS[k];
    var chosen = state.a[k];
    step.innerHTML =
      '<p class="step-q" id="step-q" tabindex="-1">' + s.q + '</p>' +
      '<div class="choices ' + (s.cls || '') + (chosen ? ' has-choice' : '') + '" role="group" aria-labelledby="step-q">' +
      s.opts.map(function (o) {
        return '<button type="button" class="opt" data-step="' + k + '" data-v="' + o + '" aria-pressed="' + (o === chosen) + '">' + o + '</button>';
      }).join('') +
      '</div>';
  }

  function reveal(el) {
    if (reduce) return;
    el.classList.remove('enter');
    void el.offsetWidth;
    el.classList.add('enter');
  }

  function bringIntoView(el) {
    var r = el.getBoundingClientRect();
    var bottomSafe = window.innerHeight - (window.innerWidth <= 760 ? 90 : 40);
    if (r.top < 40 || r.top > bottomSafe - 160) {
      window.scrollBy({ top: r.top - window.innerHeight * 0.3, behavior: reduce ? 'auto' : 'smooth' });
    }
  }

  function render(focus) {
    answers.classList.toggle('has-choice', !!state.path);
    answerBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.path === state.path)); });
    hint.hidden = !!state.path;
    flow.hidden = !state.path;
    if (!state.path) return;

    var cur = current();
    var target;

    if (state.sent) {
      summary.hidden = true;
      step.hidden = true; contact.hidden = true;
      accepted.hidden = false;
      var s = accepted.querySelector('.summary');
      if (!s) { s = document.createElement('p'); s.className = 'summary'; accepted.insertBefore(s, accepted.querySelector('.btn')); }
      renderSummary(s, false);
      reveal(accepted);
      target = accepted;
    } else {
      accepted.hidden = true;
      summary.hidden = false;
      renderSummary(summary, true);
      if (cur === 'contact') {
        step.hidden = true; step.innerHTML = '';
        contact.hidden = false;
        contact.dataset.kind = PATHS[state.path].kind;
        reveal(contact);
        target = contactQ;
      } else {
        contact.hidden = true;
        step.hidden = false;
        renderStep(cur);
        reveal(step);
        target = step.querySelector('.step-q');
      }
    }

    if (focus && target) {
      try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
      bringIntoView(target);
    }
  }

  function reset() {
    state = { path: null, a: {}, edit: null, sent: false, method: null, time: null };
    contact.reset();
    Array.prototype.forEach.call(contact.querySelectorAll('.opt'), function (b) { b.setAttribute('aria-pressed', 'false'); });
    Array.prototype.forEach.call(contact.querySelectorAll('.choices'), function (c) { c.classList.remove('has-choice'); });
    contact.querySelector('.err').textContent = '';
  }

  answerBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var p = b.dataset.path;
      if (state.path === p && !state.sent) { render(true); return; }
      var keepContact = { method: state.method, time: state.time };
      reset();
      state.method = keepContact.method; state.time = keepContact.time;
      state.path = p;
      render(true);
    });
  });

  step.addEventListener('click', function (e) {
    var b = e.target.closest('.opt');
    if (!b) return;
    state.a[b.dataset.step] = b.dataset.v;
    state.edit = null;
    render(true);
  });

  summary.addEventListener('click', function (e) {
    var b = e.target.closest('.sum-part');
    if (!b) return;
    state.edit = b.dataset.edit;
    render(true);
  });

  contact.addEventListener('click', function (e) {
    var b = e.target.closest('.opt');
    if (!b) return;
    var group = b.parentNode;
    Array.prototype.forEach.call(group.querySelectorAll('.opt'), function (o) { o.setAttribute('aria-pressed', String(o === b)); });
    group.classList.add('has-choice');
    state[b.dataset.k] = b.dataset.v;
  });

  /* ---------- Проверка форм ---------- */
  function validate(form) {
    var el = form.elements;
    var errs = [];
    [el.name, el.phone, el.consent].forEach(function (f) { f.removeAttribute('aria-invalid'); });
    if (!el.name.value.trim()) errs.push([el.name, 'Напишите, как к вам обращаться.']);
    if (el.phone.value.replace(/\D/g, '').length < 10) errs.push([el.phone, 'Укажите телефон, по нему с вами свяжется менеджер.']);
    if (!el.consent.checked) errs.push([el.consent, 'Отметьте согласие на обработку персональных данных, без него заявку не передать.']);
    var out = form.querySelector('.err');
    if (errs.length) {
      errs.forEach(function (x) { x[0].setAttribute('aria-invalid', 'true'); });
      out.textContent = errs[0][1];
      errs[0][0].focus();
      return false;
    }
    out.textContent = '';
    return true;
  }

  contact.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validate(contact)) return;
    contact.elements.request.value = summaryText();
    contact.elements.method.value = state.method || '';
    contact.elements.time.value = state.time || '';
    state.sent = true;
    render(true);
  });

  document.getElementById('restart').addEventListener('click', function () {
    reset();
    render(false);
    var ask = document.getElementById('ask');
    try { ask.focus({ preventScroll: true }); } catch (e) { ask.focus(); }
    ask.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  });

  var guideForm = document.getElementById('guide-form');
  var guideAccepted = document.getElementById('guide-accepted');
  guideForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validate(guideForm)) return;
    guideForm.hidden = true;
    guideAccepted.hidden = false;
    reveal(guideAccepted);
    guideAccepted.focus({ preventScroll: true });
  });

  /* ---------- Состояния по адресу: ?step=… (для скриншотов и показа) ---------- */
  var PRESETS = {
    'mountains-1': { path: 'mountains', a: {} },
    'team-1': { path: 'team', a: {} },
    'abroad-1': { path: 'abroad', a: {} },
    mountains: { path: 'mountains', a: { days: '5 дней', when: 'в мае' } },
    team: { path: 'team', a: { people: '10–20', days: '5 дней', when: 'в мае' } },
    abroad: { path: 'abroad', a: { where: 'Мальдивы', when: 'в феврале' } },
    sent: { path: 'mountains', a: { days: '5 дней', when: 'в мае' }, sent: true }
  };
  var preset = PRESETS[params.get('step')];
  if (preset) {
    state.path = preset.path;
    state.a = Object.assign({}, preset.a);
    state.sent = !!preset.sent;
    render(false);
    if (params.get('step') !== 'sent' && /^(team|mountains|abroad)$/.test(params.get('step'))) {
      // Покажем пример: выбран способ связи и время
      var m = contact.querySelector('[data-k="method"][data-v="WhatsApp"]');
      var t = contact.querySelector('[data-k="time"][data-v="вечером"]');
      [m, t].forEach(function (b) { b.click(); });
    }
    var askEl = document.getElementById('ask');
    var y = askEl.getBoundingClientRect().top + window.scrollY - (window.innerWidth <= 760 ? 20 : 104);
    window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
  }

  /* Высота страницы — для полностраничных снимков (headless --dump-dom) */
  window.addEventListener('load', function () {
    root.setAttribute('data-page-h', String(document.documentElement.scrollHeight));
  });
})();
