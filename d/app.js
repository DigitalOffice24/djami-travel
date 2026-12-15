/* «Джами» — поведение главной. Договор: DESIGN.md (§5 раскладки, §6 состояния, §7 движение). */
(function () {
  'use strict';

  var doc = document.documentElement;
  var still = doc.classList.contains('is-still');            // ?still=1 или prefers-reduced-motion
  var mqMobile = window.matchMedia('(max-width: 767px)');

  /* ---------- Типографика: неразрывные пробелы для текстов из данных (§8) ---------- */
  function typo(s) {
    return s
      .replace(/ — /g, ' — ')
      .replace(/(^|[\s(«„])([а-яёА-ЯЁ]{1,2}) /g, '$1$2 ')
      .replace(/(^|[\s(«„])([а-яёА-ЯЁ]{1,2}) /g, '$1$2 ')
      .replace(/(\d) (?=[а-яё])/g, '$1 ');
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- Места (§5.3) и маршруты (§5.4) лежат в index.html; скрипт их только оживляет ---------- */
  var placesSection = document.getElementById('places');
  var placesList = document.querySelector('[data-places]');
  var placeItems = Array.prototype.map.call(placesList.querySelectorAll('.place'), function (art) {
    return { el: art, reveal: art.querySelector('.place__reveal') };
  });

  var routeItems = Array.prototype.map.call(document.querySelectorAll('[data-routes] .route'), function (art) {
    var item = {
      el: art,
      btn: art.querySelector('.route__head'),
      toggle: art.querySelector('.route__toggle'),
      panel: art.querySelector('.route__panel'),
      days: art.querySelector('.days'),
      bar: art.querySelector('.days-bar'),
      thumb: art.querySelector('.days-bar__thumb')
    };
    if (!art.classList.contains('is-open')) item.panel.setAttribute('inert', '');   // без скрипта панели открыты и доступны
    item.update = setupRibbon(item);
    item.btn.addEventListener('click', function () { setOpen(item, !art.classList.contains('is-open')); });
    return item;
  });

  function setOpen(item, open) {
    item.el.classList.toggle('is-open', open);
    item.btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    item.toggle.textContent = open ? 'Свернуть' : 'Программа';
    if (open) { item.panel.removeAttribute('inert'); requestAnimationFrame(item.update); }
    else item.panel.setAttribute('inert', '');
  }

  /* ---------- Лента дней: полоса, клавиши, перетаскивание мышью с инерцией (§7.3) ---------- */
  var suppressClick = false;
  function setupRibbon(item) {
    var days = item.days, bar = item.bar, thumb = item.thumb, raf = 0, drag = null;

    function update() {
      var sw = days.scrollWidth, cw = days.clientWidth;
      days.classList.toggle('has-more', cw > 0 && days.scrollLeft < sw - cw - 2);
      if (!cw || sw <= cw + 1) { bar.hidden = true; return; }
      bar.hidden = false;
      thumb.style.width = (cw / sw * 100) + '%';
      thumb.style.left = (days.scrollLeft / sw * 100) + '%';
    }
    function step() {
      var first = days.firstElementChild;
      var gap = parseFloat(getComputedStyle(days).columnGap) || 0;
      return first ? first.offsetWidth + gap : 320;
    }
    function snap() {
      var max = days.scrollWidth - days.clientWidth, best = 0, bd = Infinity;
      Array.prototype.forEach.call(days.children, function (c) {
        var t = Math.min(c.offsetLeft, max), dd = Math.abs(t - days.scrollLeft);
        if (dd < bd) { bd = dd; best = t; }
      });
      days.scrollTo({ left: best, behavior: still ? 'auto' : 'smooth' });
    }

    days.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    days.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      days.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * step(), behavior: still ? 'auto' : 'smooth' });
    });

    days.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (days.scrollWidth <= days.clientWidth + 1) return;
      cancelAnimationFrame(raf);
      drag = { x: e.clientX, sl: days.scrollLeft, moved: 0, id: e.pointerId, captured: false,
               pts: [{ x: e.clientX, t: performance.now() }] };
      days.classList.add('is-dragging');
    });
    days.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x;
      if (!drag.captured && Math.abs(dx) > 3) { try { days.setPointerCapture(drag.id); } catch (_) {} drag.captured = true; }
      drag.moved = Math.max(drag.moved, Math.abs(dx));
      days.scrollLeft = drag.sl - dx;
      var now = performance.now();
      drag.pts.push({ x: e.clientX, t: now });
      while (drag.pts.length > 2 && now - drag.pts[0].t > 80) drag.pts.shift();
    });
    function end() {
      if (!drag) return;
      var d = drag; drag = null;
      if (d.captured) { try { days.releasePointerCapture(d.id); } catch (_) {} }
      if (d.moved > 6) { suppressClick = true; setTimeout(function () { suppressClick = false; }, 0); }
      var a = d.pts[0], b = d.pts[d.pts.length - 1], v = 0;
      if (b.t > a.t && performance.now() - b.t < 100) v = (b.x - a.x) / (b.t - a.t);   // px/мс
      var vel = still ? 0 : -v * 16, t0 = performance.now();
      (function glide() {
        if (Math.abs(vel) > 0.5 && performance.now() - t0 < 900) {
          days.scrollLeft += vel; vel *= 0.92;
          raf = requestAnimationFrame(glide);
        } else {
          days.classList.remove('is-dragging');
          if (d.moved > 6) snap();
        }
      })();
    }
    days.addEventListener('pointerup', end);
    days.addEventListener('pointercancel', end);
    days.addEventListener('lostpointercapture', end);
    days.addEventListener('dragstart', function (e) { e.preventDefault(); });
    update();
    return update;
  }
  document.addEventListener('click', function (e) {
    if (suppressClick) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  /* ---------- Первый экран: смена кадров (§7.1) ---------- */
  var hero = document.querySelector('.hero');
  var heroFrames = Array.prototype.slice.call(hero.querySelectorAll('.hero__frame'));
  var parts = Array.prototype.slice.call(hero.querySelectorAll('.hero__part'));
  var pauseBtn = hero.querySelector('.hero__pause');
  var cur = 0, timer = 0, kb = [], userPaused = false, tabHidden = false, offscreen = false;

  function isPaused() { return userPaused || tabHidden || offscreen; }
  function kenBurns(i) {
    if (still) return;
    var img = heroFrames[i].querySelector('img');
    if (kb[i]) kb[i].cancel();
    if (!img.animate) return;
    kb[i] = img.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }],
                        { duration: 7800, easing: 'linear', fill: 'forwards' });
    if (isPaused()) kb[i].pause();
  }
  function setParts(n) {
    parts.forEach(function (p, i) {
      p.classList.toggle('is-on', i === n);
      if (i === n) p.removeAttribute('inert'); else p.setAttribute('inert', '');
    });
  }
  function go(next, instant) {
    var prev = cur;
    if (next === prev) return;
    heroFrames.forEach(function (f) { f.classList.remove('is-top'); });
    if (instant) {
      heroFrames.forEach(function (f, i) { f.classList.toggle('is-on', i === next); });
      hero.classList.add('hero--init');
      setParts(next);
      requestAnimationFrame(function () { requestAnimationFrame(function () { hero.classList.remove('hero--init'); }); });
    } else {
      var f = heroFrames[next];
      f.classList.add('is-top');
      void f.offsetWidth;                       // зафиксировать opacity: 0 перед переходом
      f.classList.add('is-on');
      kenBurns(next);
      setParts(next);
      setTimeout(function () {
        if (cur !== prev) { heroFrames[prev].classList.remove('is-on'); if (kb[prev]) kb[prev].cancel(); }
      }, 1800);
    }
    cur = next;
  }
  function tick() {
    var next = (cur + 1) % heroFrames.length;
    if (heroFrames[next].dataset.ready !== '1') { timer = setTimeout(tick, 500); return; }
    go(next);
    schedule();
  }
  function schedule() {
    clearTimeout(timer);
    if (still || isPaused()) return;
    timer = setTimeout(tick, 6000);
  }
  function applyPause() {
    kb.forEach(function (a) {
      if (!a || a.playState === 'finished') return;
      if (isPaused()) a.pause(); else a.play();
    });
    schedule();
  }
  function loadRestFrames() {
    heroFrames.slice(1).forEach(function (f) {
      var img = f.querySelector('img');
      if (!img.dataset.src) return;
      img.srcset = img.dataset.srcset;
      img.src = img.dataset.src;
      img.removeAttribute('data-src'); img.removeAttribute('data-srcset');
      var ok = function () { f.dataset.ready = '1'; };
      if (img.decode) img.decode().then(ok, function () { img.addEventListener('load', ok, { once: true }); });
      else img.addEventListener('load', ok, { once: true });
    });
  }

  hero.classList.add('hero--init');
  requestAnimationFrame(function () { requestAnimationFrame(function () { hero.classList.remove('hero--init'); }); });
  if (!still) {
    kenBurns(0);
    if (document.readyState === 'complete') loadRestFrames();
    else window.addEventListener('load', loadRestFrames);
    schedule();
    pauseBtn.addEventListener('click', function () {
      userPaused = !userPaused;
      pauseBtn.textContent = userPaused ? 'Продолжить смену кадров' : 'Остановить смену кадров';
      applyPause();
    });
    document.addEventListener('visibilitychange', function () { tabHidden = document.hidden; applyPause(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { offscreen = !en[0].isIntersecting; applyPause(); }).observe(hero);
    }
  }

  /* ---------- Меню (§6.2) и тема ---------- */
  var menuBtn = document.querySelector('.site-header__menu');
  var menu = document.getElementById('menu');
  var menuOpen = false;
  function setMenu(open, restoreFocus) {
    menuOpen = open;
    menu.classList.toggle('is-open', open);
    if (open) menu.removeAttribute('inert'); else menu.setAttribute('inert', '');
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.textContent = open ? 'Закрыть' : 'Меню';
    doc.classList.toggle('menu-open', open);
    if (open) { var a = menu.querySelector('a'); if (a) a.focus({ preventScroll: true }); }
    else if (restoreFocus) menuBtn.focus({ preventScroll: true });
    onScroll();
  }
  menuBtn.addEventListener('click', function () { setMenu(!menuOpen, true); });
  menu.addEventListener('click', function (e) { if (e.target.closest('.menu__list a')) setMenu(false, false); });
  document.addEventListener('keydown', function (e) {
    if (!menuOpen) return;
    if (e.key === 'Escape') { setMenu(false, true); return; }
    if (e.key !== 'Tab') return;
    var f = [menuBtn].concat(Array.prototype.slice.call(menu.querySelectorAll('a[href], button')));
    var i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    else if (i === -1) { e.preventDefault(); f[0].focus(); }
  });

  var themeBtns = Array.prototype.slice.call(menu.querySelectorAll('.theme-opt'));
  function syncTheme() {
    var day = doc.getAttribute('data-theme') === 'day';
    themeBtns.forEach(function (b) {
      var on = (b.dataset.themeValue === 'day') === day;
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
  }
  function setTheme(t) {
    if (t === 'day') doc.setAttribute('data-theme', 'day'); else doc.removeAttribute('data-theme');
    try { localStorage.setItem('djami-theme', t); } catch (e) {}
    syncTheme();
  }
  themeBtns.forEach(function (b, i) {
    b.addEventListener('click', function () { setTheme(b.dataset.themeValue); });
    b.addEventListener('keydown', function (e) {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key) < 0) return;
      e.preventDefault();
      var o = themeBtns[(i + 1) % themeBtns.length];
      setTheme(o.dataset.themeValue); o.focus();
    });
  });
  syncTheme();

  /* ---------- Заявка (§6.4) ---------- */
  var form = document.querySelector('.form');
  var done = document.querySelector('[data-done]');
  var askCol = document.querySelector('.ask__col');
  var askBody = document.querySelector('.ask__body');           // «Получить программу» ведёт прямо к полям, под кадр финала
  var month = document.getElementById('f-month');
  var phone = document.getElementById('f-phone');
  var consent = form.querySelector('.consent__input');
  var errPhone = document.getElementById('err-phone');
  var errConsent = document.getElementById('err-consent');
  var programLine = form.querySelector('[data-program-line]');
  var programName = form.querySelector('[data-program-name]');
  var programInput = form.querySelector('[data-program-input]');
  var submitted = false;

  var MONTHS = ['в январе', 'в феврале', 'в марте', 'в апреле', 'в мае', 'в июне', 'в июле',
                'в августе', 'в сентябре', 'в октябре', 'в ноябре', 'в декабре'];
  var now = new Date();
  for (var m = 0; m < 6; m++) {
    var o = document.createElement('option');
    o.textContent = MONTHS[(now.getMonth() + m) % 12];
    month.appendChild(o);
  }
  var unk = document.createElement('option');
  unk.textContent = 'ещё не знаем';
  month.appendChild(unk);

  Array.prototype.forEach.call(form.querySelectorAll('select.fld'), function (s) {
    s.addEventListener('change', function () {
      var chosen = !!s.value;
      s.classList.toggle('is-empty', !chosen);
      s.classList.toggle('is-chosen', chosen);
    });
  });

  function fmtPhone(v) {
    var dg = v.replace(/\D/g, '');
    if (!dg) return '';
    if (dg[0] === '8') dg = '7' + dg.slice(1);
    if (dg[0] !== '7') dg = '7' + dg;
    var x = dg.slice(1, 11), r = '+7';
    if (x.length) r += ' ' + x.slice(0, 3);
    if (x.length > 3) r += ' ' + x.slice(3, 6);
    if (x.length > 6) r += '-' + x.slice(6, 8);
    if (x.length > 8) r += '-' + x.slice(8, 10);
    return r;
  }
  phone.addEventListener('input', function () { phone.value = fmtPhone(phone.value); if (submitted) validate(); });

  function setErr(field, box, msg) {
    if (msg) { field.setAttribute('aria-invalid', 'true'); box.textContent = msg; box.hidden = false; }
    else { field.removeAttribute('aria-invalid'); box.textContent = ''; box.hidden = true; }
  }
  function validate() {
    var dg = phone.value.replace(/\D/g, '');
    var pm = dg.length <= 1 ? typo('Укажите телефон, чтобы мы могли ответить')
           : dg.length < 11 ? typo('В номере не хватает цифр — проверьте, пожалуйста') : '';
    setErr(phone, errPhone, pm);
    var cm = consent.checked ? '' : typo('Отметьте согласие — без него мы не можем принять заявку');
    setErr(consent, errConsent, cm);
    return !pm && !cm ? null : (pm ? phone : consent);
  }
  phone.addEventListener('blur', function () { if (submitted) validate(); });
  consent.addEventListener('change', function () { if (submitted) validate(); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    submitted = true;
    var bad = validate();
    if (bad) { bad.focus(); return; }
    askCol.style.minHeight = askCol.offsetHeight + 'px';   // на том же месте, без прыжка
    form.hidden = true;
    askCol.classList.add('is-done');
    done.hidden = false;
    done.classList.add('is-in');
    done.focus({ preventScroll: true });
    // Ничего никуда не отправляется: прототип
  });

  function setProgram(name, days) {
    if (!name) { programLine.hidden = true; programInput.value = ''; return; }
    programName.textContent = '«' + name + '»' + (days ? ', ' + typo(days) : '');
    programInput.value = name + (days ? ', ' + days : '');
    programLine.hidden = false;
  }
  form.querySelector('[data-program-clear]').addEventListener('click', function () { setProgram(''); month.focus(); });

  function headerH() { return document.querySelector('.site-header').offsetHeight; }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-program]');
    if (!a) return;
    e.preventDefault();
    setProgram(a.dataset.program, a.dataset.days);
    var y = askBody.getBoundingClientRect().top + window.scrollY - headerH() - 24;
    window.scrollTo({ top: y, behavior: still ? 'auto' : 'smooth' });
    if (!form.hidden) month.focus({ preventScroll: true });
  });

  /* ---------- Прокрутка: указатель мест (§7.2) и полоса на телефоне (§6.5) ---------- */
  var mbar = document.querySelector('.mbar');
  var ask = document.getElementById('zayavka');
  var typing = false, ticking = false;
  document.addEventListener('focusin', function (e) { if (e.target.matches('input, select, textarea')) { typing = true; onScroll(); } });
  document.addEventListener('focusout', function (e) { if (e.target.matches('input, select, textarea')) { typing = false; onScroll(); } });

  function updatePlaces() {
    var vh = window.innerHeight, line = vh * 0.5, active = -1;
    placeItems.forEach(function (it, i) {
      var p = 1;
      if (!still) p = clamp((0.92 * vh - it.reveal.getBoundingClientRect().top) / (0.55 * vh), 0, 1);
      it.el.style.setProperty('--p', p.toFixed(4));
      if (it.el.getBoundingClientRect().top <= line) active = i;
    });
    var lr = placesList.getBoundingClientRect();
    if (still || lr.top > line || lr.bottom < line) active = -1;
    placesSection.classList.toggle('has-active', active >= 0);
    placeItems.forEach(function (it, i) { it.el.classList.toggle('is-active', i === active); });
  }
  function updateBar() {
    var vh = window.innerHeight;
    var pastHero = hero.getBoundingClientRect().bottom <= headerH() + 1;
    var r = ask.getBoundingClientRect();
    var vis = Math.max(0, Math.min(vh, r.bottom) - Math.max(0, r.top));
    var formVisible = r.height > 0 && vis / Math.min(r.height, vh) >= 0.3;
    var show = mqMobile.matches && pastHero && !formVisible && !menuOpen && !typing;
    mbar.classList.toggle('is-visible', show);
    if (show) mbar.removeAttribute('inert'); else mbar.setAttribute('inert', '');
  }
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; updatePlaces(); updateBar(); });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { onScroll(); routeItems.forEach(function (r) { r.update(); }); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { routeItems.forEach(function (r) { r.update(); }); });
  updatePlaces(); updateBar();

  /* Крючок для снимков приёмки (не интерфейс) */
  window.djami = { heroGo: function (i) { go(i, true); clearTimeout(timer); }, heroPause: function () { userPaused = true; applyPause(); } };
})();
