/* Підказки пошуку: рядок «sections/predictive-search», запит після паузи в друкуванні */
(() => {
  const input = document.querySelector('[data-suggest-input]');
  if (!input) return;
  const box = document.querySelector('[data-suggest]');
  const popular = document.querySelector('[data-suggest-popular]');
  const clear = document.querySelector('[data-suggest-clear]');
  let timer = null;
  let request = null;

  async function suggest() {
    const query = input.value.trim();
    clear.hidden = query === '';
    if (popular) popular.hidden = query.length > 1;
    request?.abort();
    if (query.length < 2) {
      box.replaceChildren();
      return;
    }
    request = new AbortController();
    const { signal } = request;
    const url = new URL(box.dataset.suggest, location.origin);
    url.search = new URLSearchParams({ q: query, 'resources[type]': 'query,collection,product', 'resources[limit]': '4', 'resources[limit_scope]': 'each', section_id: 'predictive-search' });
    try {
      const response = await fetch(url, { signal });
      if (!response.ok) return;
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      box.replaceChildren(...page.querySelector('[data-suggest-result]').children);
    } catch (error) {
      if (error.name !== 'AbortError') box.replaceChildren(); // без підказок лишається звичайний пошук за Enter
    }
  }
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(suggest, 250);
  });
  clear.addEventListener('click', () => {
    input.value = '';
    suggest();
    input.focus();
  });
})();
