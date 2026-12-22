/* Каталог: фільтри й сортування без перезавантаження, «Показати ще», вікно фільтрів на телефоні.
   Стан живе в адресі сторінки, тож посиланням із фільтрами можна поділитися.
   Якщо запит не вдався, відкриваємо ту саму адресу звичайним переходом. */
(() => {
  let request = null;

  const catalogOf = (element) => element.closest('[data-catalog]');

  async function fetchSection(root, url, signal) {
    const target = new URL(url, location.origin);
    target.searchParams.set('section_id', root.dataset.section);
    const response = await fetch(target, { signal });
    if (!response.ok) throw new Error(`Каталог відповів ${response.status}`);
    const page = new DOMParser().parseFromString(await response.text(), 'text/html');
    page.querySelectorAll('a[href*="section_id="]').forEach((link) => {
      const href = new URL(link.getAttribute('href'), location.origin);
      href.searchParams.delete('section_id');
      link.setAttribute('href', href.pathname + href.search);
    });
    return page;
  }

  async function show(root, url, { push = true } = {}) {
    request?.abort();
    request = new AbortController();
    const { signal } = request;
    const results = root.querySelector('[data-part="results"]');
    results.setAttribute('aria-busy', 'true');
    try {
      const page = await fetchSection(root, url, signal);
      const focused = document.activeElement?.id;
      page.querySelectorAll('[data-part]').forEach((fresh) => {
        root.querySelector(`[data-part="${fresh.dataset.part}"]`)?.replaceWith(fresh);
      });
      if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
      if (push) history.pushState({ catalog: true }, '', url);
      document.dispatchEvent(new CustomEvent('orii:content', { detail: root }));
    } catch (error) {
      if (error.name !== 'AbortError') location.assign(url);
    }
  }

  async function loadMore(root, link) {
    link.setAttribute('aria-busy', 'true');
    const { signal } = (request = new AbortController());
    try {
      const page = await fetchSection(root, link.href, signal);
      const cards = [...page.querySelectorAll('[data-grid] > *')];
      root.querySelector('[data-grid]').append(...cards);
      root.querySelector('[data-more]').replaceWith(page.querySelector('[data-more]'));
      cards[0]?.querySelector('h3 a')?.focus({ preventScroll: true });
      document.dispatchEvent(new CustomEvent('orii:content', { detail: root }));
    } catch (error) {
      if (error.name !== 'AbortError') location.assign(link.href);
    }
  }

  function formUrl(form) {
    const params = new URLSearchParams();
    new FormData(form).forEach((value, key) => { if (value !== '') params.append(key, value); });
    if (params.get('sort_by') === form.elements.sort_by?.dataset.default) params.delete('sort_by');
    const query = params.toString();
    return new URL(form.getAttribute('action'), location.origin).pathname + (query ? `?${query}` : '');
  }

  /* Повзунки й поля ціни показують одне значення; крайнє положення означає «без обмеження» */
  function syncPrice(source) {
    const box = source.closest('[data-price]');
    const range = (side) => box.querySelector(`[data-price-range="${side}"]`);
    const input = (side) => box.querySelector(`[data-price-input="${side}"]`);
    const max = Number(range('to').max);
    if (source.dataset.priceRange) {
      const side = source.dataset.priceRange;
      if (side === 'from') source.value = Math.min(source.value, range('to').value);
      else source.value = Math.max(source.value, range('from').value);
      const edge = side === 'from' ? 0 : max;
      input(side).value = Number(source.value) === edge ? '' : source.value;
    } else {
      range('from').value = input('from').value || 0;
      range('to').value = input('to').value || max;
    }
    box.style.setProperty('--a', `${(range('from').value / max) * 100}%`);
    box.style.setProperty('--b', `${(range('to').value / max) * 100}%`);
  }

  function openFilters(root) {
    const dialog = root.querySelector('[data-filter-dialog]');
    root.querySelector('[data-filter-slot]').append(root.querySelector('[data-catalog-form]'));
    dialog.showModal();
    dialog.addEventListener('close', () => {
      root.querySelector('[data-filter-home]').append(root.querySelector('[data-catalog-form]'));
      root.querySelector('[data-filter-open]')?.focus({ preventScroll: true });
    }, { once: true });
  }

  document.addEventListener('input', (event) => {
    if (event.target.closest('[data-price]')) syncPrice(event.target);
  });
  document.addEventListener('change', (event) => {
    const form = event.target.form;
    if (!form?.matches('[data-catalog-form]')) return;
    if (event.target.closest('[data-price]')) {
      const from = form.querySelector('[data-price-input="from"]');
      const to = form.querySelector('[data-price-input="to"]');
      if (from.value !== '' && to.value !== '' && Number(from.value) > Number(to.value)) [from.value, to.value] = [to.value, from.value];
      syncPrice(from);
    }
    show(catalogOf(form), formUrl(form));
  });
  document.addEventListener('submit', (event) => {
    if (!event.target.matches('[data-catalog-form]')) return;
    event.preventDefault();
    show(catalogOf(event.target), formUrl(event.target));
  });
  document.addEventListener('click', (event) => {
    const root = event.target.closest('[data-catalog]');
    if (!root || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const link = event.target.closest('[data-catalog-link]');
    if (link) {
      event.preventDefault();
      show(root, link.getAttribute('href'));
    }
    const more = event.target.closest('[data-load-more]');
    if (more) {
      event.preventDefault();
      if (more.getAttribute('aria-busy') !== 'true') loadMore(root, more);
    }
    if (event.target.closest('[data-filter-open]')) openFilters(root);
    if (event.target.closest('[data-filter-close]')) root.querySelector('[data-filter-dialog]').close();
  });
  matchMedia('(min-width: 861px)').addEventListener('change', () => document.querySelector('[data-filter-dialog][open]')?.close());
  window.addEventListener('popstate', () => {
    const root = document.querySelector('[data-catalog]');
    if (root) show(root, location.pathname + location.search, { push: false });
  });
})();
