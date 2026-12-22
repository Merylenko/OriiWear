/* Спільна поведінка теми: меню, обране, стрічка категорій, відкладене завантаження глобуса */
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

/* Випадне меню */
let openTrigger = null;
function closeMega(returnFocus = false) {
  if (!openTrigger) return;
  document.getElementById(openTrigger.dataset.mega).hidden = true;
  document.querySelector('[data-mega-dim]').hidden = true;
  openTrigger.setAttribute('aria-expanded', 'false');
  if (returnFocus) openTrigger.focus();
  openTrigger = null;
}
function toggleMega(trigger) {
  const same = trigger === openTrigger;
  closeMega();
  if (same) return;
  document.getElementById(trigger.dataset.mega).hidden = false;
  document.querySelector('[data-mega-dim]').hidden = false;
  trigger.setAttribute('aria-expanded', 'true');
  openTrigger = trigger;
  document.getElementById(trigger.dataset.mega).querySelector('input')?.focus();
}

/* Обране: зберігається в браузері покупця */
const FAV_KEY = 'orii:favorites';
function readFavorites() {
  try {
    const list = JSON.parse(localStorage.getItem(FAV_KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
function toggleFavorite(handle) {
  const list = readFavorites();
  const next = list.includes(handle) ? list.filter((item) => item !== handle) : [handle, ...list];
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(next));
  } catch {
    return; // сховище вимкнене: сердечко не вмикаємо, щоб не обіцяти зайвого
  }
  paintFavorites();
}
function paintFavorites(root = document) {
  const list = readFavorites();
  root.querySelectorAll('[data-fav]').forEach((button) => button.setAttribute('aria-pressed', String(list.includes(button.dataset.fav))));
  document.querySelectorAll('[data-fav-count]').forEach((badge) => {
    badge.textContent = list.length;
    badge.hidden = list.length === 0;
  });
}
async function loadFavorites(root) {
  const grid = root.querySelector('[data-favorites-grid]');
  const cards = await Promise.all(readFavorites().map(async (handle) => {
    try {
      const response = await fetch(`${root.dataset.productsUrl}/${encodeURIComponent(handle)}?section_id=favorite-card`);
      if (!response.ok) return null;
      return new DOMParser().parseFromString(await response.text(), 'text/html').querySelector('.pc');
    } catch {
      return null;
    }
  }));
  grid.replaceChildren(...cards.filter(Boolean));
  root.querySelector('[data-favorites-loading]').hidden = true;
  root.querySelector('[data-favorites-empty]').hidden = grid.children.length > 0;
  root.querySelector('[data-favorites-head]').hidden = grid.children.length === 0;
  paintFavorites(grid);
}

/* Стрічка категорій: стрілки видно, лише коли є куди гортати */
function initRail(root) {
  const track = root.querySelector('[data-rail-track]');
  const nav = root.querySelector('[data-rail-nav]');
  const buttons = [...root.querySelectorAll('[data-rail-go]')];
  const update = () => {
    const max = track.scrollWidth - track.clientWidth;
    nav.hidden = max <= 4;
    buttons[0].disabled = track.scrollLeft <= 4;
    buttons[1].disabled = track.scrollLeft >= max - 4;
  };
  buttons.forEach((button) => button.addEventListener('click', () => {
    track.scrollBy({ left: Number(button.dataset.railGo) * track.clientWidth * 0.5, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  }));
  track.addEventListener('scroll', update, { passive: true });
  new ResizeObserver(update).observe(track);
}

/* Глобус важить близько 90 КБ, тому вантажимо його, коли до нього догортали */
function initWorld(root) {
  const observer = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    try {
      const [{ start }, map] = await Promise.all([import(root.dataset.src), import(root.dataset.map)]);
      start(root, map);
    } catch (error) {
      root.querySelector('[data-world-map]').hidden = true;
      console.error('Глобус не завантажився', error);
    }
  }, { rootMargin: '600px' });
  observer.observe(root);
}

function init(root = document) {
  root.querySelectorAll('[data-rail]').forEach(initRail);
  root.querySelectorAll('[data-world]').forEach(initWorld);
  root.querySelectorAll('[data-favorites-page]').forEach(loadFavorites);
  paintFavorites(root);
}

document.addEventListener('click', (event) => {
  const target = event.target;
  const trigger = target.closest('[data-mega]');
  if (trigger && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    toggleMega(trigger);
    return;
  }
  if (openTrigger && !target.closest('.mega')) closeMega();
  const opener = target.closest('[data-dialog]');
  if (opener) document.getElementById(opener.dataset.dialog).showModal();
  if (target.closest('[data-dialog-close]') || target.matches('.dlg')) target.closest('dialog').close();
  const favorite = target.closest('[data-fav]');
  if (favorite) toggleFavorite(favorite.dataset.fav);
  if (target.closest('[data-menu-open]')) document.querySelector('[data-menu]').showModal();
  if (target.closest('[data-menu-close]')) document.querySelector('[data-menu]').close();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMega(true);
  if (event.key === ' ' && event.target.matches?.('[data-mega]')) {
    event.preventDefault();
    toggleMega(event.target);
  }
});
document.addEventListener('focusin', (event) => {
  if (openTrigger && !event.target.closest('.hdr-sec')) closeMega();
});
document.addEventListener('change', (event) => {
  if (event.target.matches('[data-autosubmit]')) event.target.form.requestSubmit();
});
document.addEventListener('orii:content', (event) => paintFavorites(event.detail));
matchMedia('(min-width: 861px)').addEventListener('change', () => {
  closeMega();
  document.querySelector('[data-menu]')?.close();
});
window.addEventListener('storage', (event) => {
  if (event.key === FAV_KEY) paintFavorites();
});
document.addEventListener('shopify:section:load', (event) => init(event.target));

/* Після надсилання форми з вікна Shopify повертає на сторінку з якорем цієї форми: показуємо відповідь там само */
if (location.hash) {
  document.querySelectorAll('[data-dialog-hash]').forEach((dialog) => {
    if (location.hash === `#${dialog.dataset.dialogHash}` && dialog.querySelector('.okm, .al')) dialog.showModal();
  });
}

init();
