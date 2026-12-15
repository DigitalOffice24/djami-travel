/* Джами, вариант А. Тема «День / Вечер», часы дня, формы прототипа. */
(function () {
  'use strict';
  var KEY = 'djami-theme';
  var root = document.documentElement;
  var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function systemTheme() { return media && media.matches ? 'dark' : 'light'; }
  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* без хранилища тоже работает */ } }

  var forced = null;
  try {
    var q = new URLSearchParams(window.location.search).get('theme');
    if (q === 'dark' || q === 'light') forced = q;
  } catch (e) { /* старый браузер */ }

  var saved = read();
  if (saved !== 'dark' && saved !== 'light') saved = null;
  root.setAttribute('data-theme', forced || saved || systemTheme());

  function setTheme(v, remember) {
    root.setAttribute('data-theme', v);
    if (remember) save(v);
    var btns = document.querySelectorAll('[data-theme-set]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', String(btns[i].getAttribute('data-theme-set') === v));
    }
  }

  if (media && media.addEventListener) {
    media.addEventListener('change', function () {
      if (!forced && !read()) setTheme(systemTheme(), false);
    });
  }

  function init() {
    setTheme(root.getAttribute('data-theme'), false);

    /* ?eager=1 — загрузить все кадры сразу (для снимков всей страницы) */
    try {
      if (new URLSearchParams(window.location.search).get('eager') === '1') {
        var imgs = document.querySelectorAll('img[loading="lazy"]');
        for (var m = 0; m < imgs.length; m++) { imgs[m].decoding = 'sync'; imgs[m].loading = 'eager'; }
      }
    } catch (e) { /* без параметров */ }
    var themeBtns = document.querySelectorAll('[data-theme-set]');
    for (var i = 0; i < themeBtns.length; i++) {
      themeBtns[i].addEventListener('click', function () {
        setTheme(this.getAttribute('data-theme-set'), true);
      });
    }

    /* Часы дня: шкала слева и время в нижней панели */
    var hours = document.querySelectorAll('[data-hour]');
    var railLinks = document.querySelectorAll('[data-rail]');
    var barTime = document.querySelector('.bar-time');
    var rail = document.querySelector('.rail');
    function activate(id, label) {
      for (var j = 0; j < railLinks.length; j++) {
        var on = railLinks[j].getAttribute('data-rail') === id;
        if (on) railLinks[j].setAttribute('aria-current', 'true');
        else railLinks[j].removeAttribute('aria-current');
      }
      if (barTime) barTime.textContent = label;
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) activate(en.target.id, en.target.getAttribute('data-hour'));
        });
      }, { rootMargin: '0px 0px -55% 0px', threshold: 0 });
      for (var k = 0; k < hours.length; k++) io.observe(hours[k]);

      var evening = document.getElementById('evening');
      if (evening && rail) {
        var eo = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) { rail.classList.toggle('on-evening', en.isIntersecting); });
        }, { rootMargin: '-50% 0px -50% 0px', threshold: 0 });
        eo.observe(evening);
      }
      var bar = document.querySelector('.bar');
      if (evening && bar) {
        var bo = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) { bar.classList.toggle('on-evening', en.isIntersecting); });
        }, { rootMargin: '-90% 0px 0px 0px', threshold: 0 });
        bo.observe(evening);
      }
    }
    activate('h0553', '05:53');

    /* «Узнать цену» у туров и «Запросить подбор» */
    var select = document.getElementById('p-interest');
    var priceBlock = document.getElementById('price');
    var asks = document.querySelectorAll('[data-interest]');
    for (var a = 0; a < asks.length; a++) {
      asks[a].addEventListener('click', function () {
        if (select) select.value = this.getAttribute('data-interest');
        if (priceBlock) {
          priceBlock.scrollIntoView({ behavior: smooth() ? 'smooth' : 'auto', block: 'start' });
          var first = document.getElementById('p-name');
          if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, smooth() ? 600 : 0);
        }
      });
    }

    /* Формы: проверка и состояние «Заявка принята» */
    var forms = document.querySelectorAll('[data-form]');
    for (var f = 0; f < forms.length; f++) wireForm(forms[f]);

    window.addEventListener('load', measure);
    measure();
  }

  function smooth() {
    return !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  var MESSAGES = {
    name: 'Укажите имя',
    phone: 'Укажите телефон: не меньше 10 цифр',
    consent: 'Без согласия на обработку данных заявку отправить нельзя'
  };

  function errorFor(el) {
    var box = el.closest('.field, .consents');
    return box ? box.querySelector('.err') : null;
  }

  function check(el) {
    var kind = el.getAttribute('data-required');
    var ok = true;
    if (kind === 'name') ok = el.value.trim().length > 0;
    if (kind === 'phone') ok = el.value.replace(/\D/g, '').length >= 10;
    if (kind === 'consent') ok = el.checked;
    var err = errorFor(el);
    if (err) {
      if (!err.id) err.id = 'err-' + Math.random().toString(36).slice(2, 8);
      err.textContent = ok ? '' : MESSAGES[kind];
      err.hidden = ok;
      if (ok) el.removeAttribute('aria-describedby');
      else el.setAttribute('aria-describedby', err.id);
    }
    el.setAttribute('aria-invalid', String(!ok));
    return ok;
  }

  function wireForm(form) {
    var fields = form.querySelectorAll('[data-required]');
    for (var i = 0; i < fields.length; i++) {
      fields[i].addEventListener(fields[i].type === 'checkbox' ? 'change' : 'blur', function () {
        if (this.getAttribute('aria-invalid') === 'true' || this.type === 'checkbox') check(this);
      });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var firstBad = null;
      for (var j = 0; j < fields.length; j++) {
        if (!check(fields[j]) && !firstBad) firstBad = fields[j];
      }
      if (firstBad) { firstBad.focus(); return; }
      var done = form.parentNode.querySelector('.done');
      form.hidden = true;
      if (done) { done.hidden = false; done.focus({ preventScroll: true }); }
    });
  }

  /* Служебное: высота страницы и горизонтальная прокрутка — для скриншотов */
  function measure() {
    var d = document.documentElement;
    d.setAttribute('data-page-height', String(Math.ceil(d.scrollHeight)));
    var vw = d.clientWidth, wide = [];
    var all = document.body ? document.body.querySelectorAll('*') : [];
    for (var i = 0; i < all.length; i++) {
      var r = all[i].getBoundingClientRect();
      if (r.width && (r.right > vw + 1 || r.left < -1)) wide.push((all[i].className || all[i].tagName).toString().slice(0, 24));
    }
    d.setAttribute('data-overflow-x', wide.length ? wide.slice(0, 6).join('|') : 'none');
    if (window.parent !== window) {
      try { window.parent.postMessage({ djamiH: d.getAttribute('data-page-height'), ox: d.getAttribute('data-overflow-x') }, '*'); } catch (e) { /* нет родителя */ }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
