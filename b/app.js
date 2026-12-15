/* Джами — вариант Б «Коллекция маршрутов». Без библиотек. */
(function () {
  'use strict';

  var params = new URLSearchParams(location.search);
  var root = document.documentElement;
  var reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
  var shot = params.has('shot') || params.has('full');
  var full = params.has('full');

  function still() { return shot || reduceMq.matches; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- высота экрана (для скриншотов всей страницы фиксируется параметром vh) ---------- */
  function setVh() {
    // по умолчанию CSS-единица 1vh; параметр ?vh=900 нужен только для снимка всей страницы
    var fixed = parseFloat(params.get('vh'));
    if (fixed > 0) root.style.setProperty('--vh', fixed / 100 + 'px');
  }
  setVh();

  /* ---------- тема: вечерний / белый зал ---------- */
  var themeButtons = document.querySelectorAll('[data-set-theme]');
  function paintSwitch() {
    var t = root.getAttribute('data-theme');
    themeButtons.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-set-theme') === t));
    });
  }
  themeButtons.forEach(function (b) {
    b.addEventListener('click', function () {
      var t = b.getAttribute('data-set-theme');
      root.setAttribute('data-theme', t);
      try { localStorage.setItem('djami-theme', t); } catch (e) { /* хранилище недоступно */ }
      paintSwitch();
    });
  });
  var schemeMq = window.matchMedia('(prefers-color-scheme: dark)');
  var onScheme = function (e) {
    var stored = null;
    try { stored = localStorage.getItem('djami-theme'); } catch (err) { stored = null; }
    if (!stored && !params.get('theme')) {
      root.setAttribute('data-theme', e.matches ? 'dark' : 'light');
      paintSwitch();
    }
  };
  if (schemeMq.addEventListener) schemeMq.addEventListener('change', onScheme);
  paintSwitch();

  /* ---------- зал ---------- */
  var hallMq = window.matchMedia('(min-width: 1024px) and (min-height: 600px)');
  var runway = document.querySelector('.hall__runway');
  var stage = document.querySelector('.hall__stage');
  var track = document.querySelector('.hall__track');
  var exhibits = Array.prototype.slice.call(document.querySelectorAll('.exhibit'));
  var indexButtons = Array.prototype.slice.call(document.querySelectorAll('[data-go]'));
  var timeOut = document.querySelector('[data-floor-time]');
  var progress = document.querySelector('.hall__progress');

  var travel = 0, targets = [], cur = 0, goal = 0, raf = 0, active = -1, horizontal = false, forced = null;

  function headH() {
    return parseFloat(getComputedStyle(root).getPropertyValue('--head-h')) || 0;
  }
  function runwayStart() {
    // scrollY, при котором сцена «прилипает» к шапке
    return runway.getBoundingClientRect().top + window.scrollY - headH();
  }

  function clearSnaps() {
    runway.querySelectorAll('.hall__snap').forEach(function (n) { n.remove(); });
    root.classList.remove('hall-snap');
  }

  function layout() {
    horizontal = hallMq.matches;
    clearSnaps();
    if (!horizontal) {
      runway.style.height = '';
      track.style.transform = '';
      travel = 0; cur = goal = 0;
      return;
    }
    var vw = root.clientWidth;
    var stageH = stage.offsetHeight;
    travel = Math.max(0, track.scrollWidth - vw);
    runway.style.height = (full ? stageH : stageH + travel) + 'px';

    targets = exhibits.map(function (ex, i) {
      if (i === 0) return 0;
      var c = ex.offsetLeft + ex.offsetWidth / 2;
      return Math.round(clamp(c - vw / 2, 0, travel));
    });

    if (!full) {
      targets.concat([travel]).forEach(function (t) {
        var m = document.createElement('span');
        m.className = 'hall__snap';
        m.style.top = t + 'px';
        m.setAttribute('aria-hidden', 'true');
        runway.appendChild(m);
      });
      root.classList.add('hall-snap');
    }
    onScroll();
    cur = goal;
    render();
  }

  function onScroll() {
    if (!horizontal) return;
    goal = forced !== null ? forced : full ? 0 : clamp(window.scrollY - runwayStart(), 0, travel);
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function tick() {
    raf = 0;
    var k = still() ? 1 : 0.12;
    cur += (goal - cur) * k;
    if (Math.abs(goal - cur) < 0.4) cur = goal;
    render();
    if (cur !== goal) raf = requestAnimationFrame(tick);
  }

  function render() {
    track.style.transform = 'translate3d(' + (-cur).toFixed(1) + 'px,0,0)';
    if (progress) progress.style.transform = 'scaleX(' + (travel ? cur / travel : 0).toFixed(4) + ')';
    var n = 0, best = Infinity;
    targets.forEach(function (t, i) {
      var d = Math.abs(t - cur);
      if (d < best) { best = d; n = i; }
    });
    if (n !== active) {
      active = n;
      indexButtons.forEach(function (b, i) {
        if (i === n) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      });
      if (timeOut) timeOut.textContent = exhibits[n].getAttribute('data-time');
    }
  }

  function goTo(i, instant) {
    if (!horizontal) {
      exhibits[i].scrollIntoView({ behavior: instant || still() ? 'auto' : 'smooth', block: 'center' });
      return;
    }
    var y = runwayStart() + targets[i];
    window.scrollTo({ top: y, behavior: instant || still() ? 'auto' : 'smooth' });
  }

  indexButtons.forEach(function (b) {
    b.addEventListener('click', function () { goTo(parseInt(b.getAttribute('data-go'), 10)); });
  });

  // ссылки «№ 05» из собраний ведут обратно в зал, к нужному экспонату
  document.querySelectorAll('a[href^="#ex-"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href').slice(1);
      var i = exhibits.findIndex(function (ex) { return ex.id === id; });
      if (i < 0) return;
      e.preventDefault();
      goTo(i);
    });
  });

  window.addEventListener('scroll', onScroll, { passive: true });
  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { setVh(); layout(); }, 120);
  });
  if (hallMq.addEventListener) hallMq.addEventListener('change', layout);

  layout();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);

  /* ---------- формы: без отправки, только состояние «Заявка принята» ---------- */
  var interest = document.getElementById('r-interest');
  document.querySelectorAll('[data-interest]').forEach(function (a) {
    a.addEventListener('click', function () {
      if (interest) interest.value = a.getAttribute('data-interest');
    });
  });

  var messages = {
    pd: 'Без согласия на обработку персональных данных заявку отправить нельзя.',
    phone: 'Укажите телефон, чтобы менеджер мог связаться с вами.',
    fallback: 'Заполните это поле.'
  };
  document.querySelectorAll('form.slip').forEach(function (form) {
    form.querySelectorAll('input, select, textarea').forEach(function (el) {
      el.addEventListener('invalid', function () {
        if (el.validity.valid) return;
        if (el.name === 'pd') el.setCustomValidity(messages.pd);
        else if (el.name === 'phone' && el.validity.valueMissing) el.setCustomValidity(messages.phone);
        else if (el.validity.valueMissing) el.setCustomValidity(messages.fallback);
      });
      var reset = function () { el.setCustomValidity(''); };
      el.addEventListener('input', reset);
      el.addEventListener('change', reset);
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var fields = form.querySelector('.slip__fields');
      var done = form.querySelector('.slip__done');
      fields.hidden = true;
      var title = form.querySelector('.slip__title');
      if (title) title.hidden = true;
      done.hidden = false;
      done.setAttribute('role', 'status');
      var head = done.querySelector('.slip__done-title');
      if (head) head.focus({ preventScroll: false });
    });
  });

  /* ---------- свет в зале ---------- */
  window.addEventListener('load', function () {
    setTimeout(function () { root.classList.remove('lights-off'); }, 80);
  });

  /* ---------- служебное для скриншотов: ?hall=N — встать у экспоната N (8 — конец зала); ?done — показать принятые заявки ---------- */
  if (params.has('done')) {
    document.querySelectorAll('form.slip').forEach(function (f) {
      f.querySelector('.slip__fields').hidden = true;
      var t = f.querySelector('.slip__title'); if (t) t.hidden = true;
      f.querySelector('.slip__done').hidden = false;
    });
  }
  // безголовый Chrome снимает прокрученную страницу без учёта sticky, поэтому для снимка
  // зал сдвигается напрямую, без прокрутки окна — картинка та же, что при прокрутке
  var hallN = parseInt(params.get('hall'), 10);
  if (hallN >= 1 && hallN <= exhibits.length + 1) {
    var jump = function () {
      layout();
      if (!horizontal) { goTo(Math.min(hallN, exhibits.length) - 1, true); return; }
      forced = hallN === exhibits.length + 1 ? travel : targets[hallN - 1];
      goal = cur = forced; active = -1; render();
    };
    if (document.readyState === 'complete') jump(); else window.addEventListener('load', jump);
  }
  if (params.has('measure')) {
    window.addEventListener('load', function () {
      setTimeout(function () {
        var h = document.documentElement.scrollHeight;
        root.setAttribute('data-page-h', String(h));
        if (window.parent !== window) window.parent.postMessage({ pageH: h }, '*');
      }, 300);
    });
  }
})();
