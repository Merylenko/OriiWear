/* Кошик: додавання без переходу, бічна панель, зміна кількості.
   Суми рахує Shopify, сюди приходить уже готова розмітка секцій. */
(() => {
  const drawer = document.querySelector('[data-cart-drawer]');
  if (!drawer) return;
  const onCartPage = Boolean(document.querySelector('[data-cart-page]'));
  const liveIds = () => [...document.querySelectorAll('[data-cart-live]')].map((part) => part.dataset.cartLive);

  function render(sections) {
    const focused = document.activeElement?.id;
    Object.entries(sections ?? {}).forEach(([id, html]) => {
      const fresh = new DOMParser().parseFromString(html ?? '', 'text/html').querySelector(`[data-cart-live="${id}"]`);
      if (fresh) document.querySelector(`[data-cart-live="${id}"]`)?.replaceWith(fresh);
    });
    if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
    const count = Number(drawer.querySelector('[data-cart-live]').dataset.count);
    document.querySelectorAll('[data-cart-count]').forEach((badge) => {
      badge.textContent = count;
      badge.hidden = count === 0;
    });
  }
  async function post(url, body) {
    const isForm = body instanceof FormData;
    if (isForm) {
      body.set('sections', liveIds().join(','));
      body.set('sections_url', location.pathname);
    }
    const response = await fetch(`${url}.js`, {
      method: 'POST',
      headers: { Accept: 'application/json', ...(isForm ? {} : { 'Content-Type': 'application/json' }) },
      body: isForm ? body : JSON.stringify({ ...body, sections: liveIds(), sections_url: location.pathname }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof data.description === 'string' ? data.description : data.message || drawer.dataset.error);
    return data;
  }
  const say = (box, error) => {
    if (!box) return;
    box.textContent = error instanceof TypeError ? drawer.dataset.error : error.message;
    box.hidden = false;
  };

  async function add(body, form) {
    const button = form.querySelector('[type="submit"]');
    const box = form.querySelector('[data-form-error]');
    if (box) box.hidden = true;
    button.disabled = true;
    try {
      const data = await post(drawer.dataset.addUrl, body);
      render(data.sections);
      const added = drawer.querySelector('[data-cart-added]');
      if (added) added.hidden = false;
      if (!drawer.open) drawer.showModal();
    } catch (error) {
      say(box, error);
    } finally {
      button.disabled = false;
    }
  }

  document.addEventListener('submit', (event) => {
    const form = event.target;
    if (form.matches('[data-add-form]')) {
      event.preventDefault();
      add(new FormData(form), form);
    }
    if (form.matches('[data-add-look]')) {
      event.preventDefault();
      const items = [...form.querySelectorAll('[data-look-item]')].map((item) => {
        const field = item.querySelector('select, input:checked, input[type="hidden"]');
        return field?.value ? { id: Number(field.value), quantity: 1 } : null;
      }).filter(Boolean);
      if (items.length) add({ items }, form);
    }
  });
  document.addEventListener('click', async (event) => {
    const { target } = event;
    if (target.closest('[data-cart-open]') && !onCartPage && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      drawer.showModal();
    }
    if (target === drawer || target.closest('[data-cart-close]')) drawer.close();
    const control = target.closest('[data-qty]');
    if (!control) return;
    event.preventDefault();
    const live = control.closest('[data-cart-live]');
    if (live.getAttribute('aria-busy') === 'true') return;
    live.setAttribute('aria-busy', 'true');
    try {
      const data = await post(drawer.dataset.changeUrl, { id: control.closest('[data-line]').dataset.line, quantity: Number(control.dataset.qty) });
      render(data.sections);
    } catch (error) {
      live.removeAttribute('aria-busy');
      say(live.querySelector('[data-cart-error]'), error);
    }
  });
})();
