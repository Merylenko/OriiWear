/* Сторінка товару: вибір варіанта, перегляд фото, рекомендації, поля сертифіката.
   Ціна, наявність і фото приходять із сервера, тут немає власних розрахунків. */
(() => {
  let request = null;

  async function changeVariant(root, input) {
    const variants = JSON.parse(root.querySelector('[data-variants]').textContent);
    const chosen = [...root.querySelectorAll('[data-option]:checked')].map((option) => option.value);
    const position = Number(input.dataset.option) - 1;
    const variant = variants.find(({ options }) => options.every((value, i) => value === chosen[i]))
      || variants.find(({ options }) => options[position] === input.value);
    if (!variant) return;
    request?.abort();
    request = new AbortController();
    const { signal } = request;
    const address = `${root.dataset.url}?variant=${variant.id}`;
    const buy = root.querySelector('[data-part="buy"]');
    buy.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch(`${address}&section_id=${root.dataset.section}`, { signal });
      if (!response.ok) throw new Error(`Товар відповів ${response.status}`);
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      page.querySelectorAll('[data-part]').forEach((fresh) => {
        root.querySelector(`[data-part="${fresh.dataset.part}"]`)?.replaceWith(fresh);
      });
      document.getElementById(input.id)?.focus({ preventScroll: true });
      const notify = root.querySelector(`[data-notify-variant="${variant.id}"]`);
      if (notify) notify.checked = true;
      history.replaceState(history.state, '', address);
      document.dispatchEvent(new CustomEvent('orii:content', { detail: root }));
    } catch (error) {
      if (error.name !== 'AbortError') location.assign(address);
    }
  }

  function showPhoto(viewer, id) {
    const slides = [...viewer.querySelectorAll('[data-photo-slide]')];
    slides.forEach((slide, i) => {
      const current = slide.dataset.photoSlide === id;
      slide.hidden = !current;
      if (current) viewer.querySelector('[data-photo-count]').textContent = `${i + 1} / ${slides.length}`;
      else slide.querySelector('video')?.pause();
    });
    viewer.querySelectorAll('[data-photo-thumb]').forEach((thumb) => {
      const current = thumb.dataset.photoThumb === id;
      thumb.classList.toggle('on', current);
      thumb.setAttribute('aria-current', String(current));
      if (current) thumb.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  }
  function stepPhoto(viewer, step) {
    const ids = [...viewer.querySelectorAll('[data-photo-slide]')].map((slide) => slide.dataset.photoSlide);
    const index = ids.indexOf(viewer.querySelector('[data-photo-slide]:not([hidden])').dataset.photoSlide);
    showPhoto(viewer, ids[(index + step + ids.length) % ids.length]);
  }

  document.addEventListener('change', (event) => {
    const { target } = event;
    const root = target.closest('[data-product]');
    if (!root) return;
    if (target.matches('[data-option]')) changeVariant(root, target);
    if (target.name === 'gift-to') {
      const fields = root.querySelector('[data-gift-fields]');
      fields.disabled = target.value !== 'recipient';
      fields.hidden = fields.disabled;
      const date = fields.querySelector('[data-gift-date]');
      const day = (shift) => new Date(Date.now() + shift * 864e5).toLocaleDateString('sv');
      date.min = day(0);
      date.max = day(90);
      fields.querySelector('[data-gift-offset]').value = new Date().getTimezoneOffset();
    }
  });
  document.addEventListener('click', (event) => {
    const { target } = event;
    const photo = target.closest('[data-photo]');
    if (photo) {
      const viewer = document.querySelector('[data-viewer]');
      viewer.showModal();
      showPhoto(viewer, photo.dataset.photo);
    }
    const viewer = target.closest('[data-viewer]');
    if (!viewer) return;
    const thumb = target.closest('[data-photo-thumb]');
    if (thumb) showPhoto(viewer, thumb.dataset.photoThumb);
    const step = target.closest('[data-photo-step]');
    if (step) stepPhoto(viewer, Number(step.dataset.photoStep));
  });
  document.addEventListener('keydown', (event) => {
    const viewer = document.querySelector('[data-viewer][open]');
    if (viewer && event.key === 'ArrowLeft') stepPhoto(viewer, -1);
    if (viewer && event.key === 'ArrowRight') stepPhoto(viewer, 1);
  });
  let touchX = null;
  document.addEventListener('touchstart', (event) => {
    touchX = event.target.closest('.pvs') && event.touches.length === 1 && (window.visualViewport?.scale ?? 1) === 1 ? event.touches[0].clientX : null;
  }, { passive: true });
  document.addEventListener('touchend', (event) => {
    if (touchX === null) return;
    const shift = event.changedTouches[0].clientX - touchX;
    if (Math.abs(shift) > 50) stepPhoto(event.target.closest('[data-viewer]'), shift > 0 ? -1 : 1);
    touchX = null;
  });

  const observer = new IntersectionObserver((entries) => entries.forEach(async ({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    observer.unobserve(target);
    try {
      const response = await fetch(target.dataset.recommendations);
      if (!response.ok) return;
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      target.replaceChildren(...page.querySelector('[data-recommendations]').children);
      document.dispatchEvent(new CustomEvent('orii:content', { detail: target }));
    } catch (error) {
      console.error('Рекомендації не завантажились', error);
    }
  }), { rootMargin: '600px' });
  document.querySelectorAll('[data-recommendations]').forEach((block) => observer.observe(block));
})();
