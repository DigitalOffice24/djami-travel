// Native details and anchor links keep all programs and pictures accessible without JS.
(() => {
  const page = document.querySelector('.dr');
  if (!page) return;
  const offer = page.querySelector('#request [name="offer"]');
  const contact = page.querySelector('#request [data-goal="cta_whatsapp"]');
  page.querySelectorAll('[data-dr-offer]').forEach(link => {
    link.addEventListener('click', () => {
      if (contact) {
        const url = new URL(contact.href);
        url.searchParams.set('text', 'Здравствуйте! Хочу узнать даты и стоимость поездки. ' + link.dataset.drOffer);
        contact.href = url.toString();
      }
      if (!offer) return;
      offer.value = link.dataset.drOffer;
      offer.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });

  page.querySelectorAll('.dr-gallery').forEach(gallery => {
    const links = [...gallery.querySelectorAll('nav a')];
    if (!links.length) return;
    const show = selected => {
      links.forEach(link => {
        const current = link === selected;
        const figure = document.getElementById(link.hash.slice(1));
        figure.hidden = !current;
        if (current) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    };
    gallery.querySelectorAll('figure').forEach(figure => figure.setAttribute('aria-live','polite'));
    links.forEach(link => link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(link);
    }));
    show(links.find(link => link.hash === location.hash) || links[0]);
  });

  function openRoute() {
    if (!/^#(?:route|stop)-/.test(location.hash)) return;
    const target = document.getElementById(location.hash.slice(1));
    const row = target?.closest('details.dr-row');
    if (!row) return;
    row.open = true;
    if (target.matches('figure')) {
      row.querySelector('a[href="#' + target.id + '"]')?.click();
    }
    target.scrollIntoView({block:'start'});
  }
  openRoute();
  window.addEventListener('hashchange', openRoute);
})();
