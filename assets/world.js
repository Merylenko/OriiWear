/* Інтерактивний глобус: куди вже поїхали посилки ORIЇ.
   Розмітка й відгуки рендеряться в Liquid, тут лише карта і перемикання. */
const D = Math.PI / 180;
const STEP = 0.62; // крок сітки суходолу в world-data.js, градуси
const ZOOM_MIN = 0.4;
const ZOOM_MAX = 7;
const PLACES = {
  ua: { lat: 49.2, lon: 31.5, z: 1.45 },
  us: { lat: 39, lon: -97, z: 0.85 },
  gb: { lat: 54, lon: -2.5, z: 1.75 },
  bg: { lat: 42.7, lon: 25.3, z: 1.9 },
  jp: { lat: 36.5, lon: 138.5, z: 1.5 },
  ca: { lat: 56, lon: -100, z: 0.85 },
  pl: { lat: 52, lon: 19.3, z: 1.8 },
  de: { lat: 51, lon: 10.3, z: 1.8 },
  cz: { lat: 49.8, lon: 15.4, z: 1.9 },
  sk: { lat: 48.7, lon: 19.6, z: 1.9 },
  at: { lat: 47.5, lon: 14.3, z: 1.9 },
  ch: { lat: 46.8, lon: 8.2, z: 1.9 },
  it: { lat: 42.8, lon: 12.6, z: 1.7 },
  es: { lat: 40.2, lon: -3.6, z: 1.7 },
  pt: { lat: 39.6, lon: -8.1, z: 1.9 },
  fr: { lat: 46.6, lon: 2.4, z: 1.7 },
  nl: { lat: 52.2, lon: 5.5, z: 1.9 },
  be: { lat: 50.6, lon: 4.6, z: 1.9 },
  ie: { lat: 53.2, lon: -8, z: 1.9 },
  no: { lat: 61.5, lon: 9, z: 1.5 },
  se: { lat: 60.5, lon: 15.5, z: 1.5 },
  fi: { lat: 62.5, lon: 26, z: 1.5 },
  dk: { lat: 56, lon: 9.4, z: 1.9 },
  ee: { lat: 58.7, lon: 25.7, z: 1.9 },
  lv: { lat: 56.9, lon: 24.9, z: 1.9 },
  lt: { lat: 55.3, lon: 23.9, z: 1.9 },
  hu: { lat: 47.2, lon: 19.4, z: 1.9 },
  ro: { lat: 45.9, lon: 25, z: 1.9 },
  md: { lat: 47.1, lon: 28.6, z: 1.9 },
  il: { lat: 31.5, lon: 35, z: 1.9 },
  au: { lat: -25, lon: 134, z: 0.9 }
};
/* Порядок збігається з контурами LN.c у world-data.js; stitch: розмір стібка, градуси */
const STITCHED = [['ua', 0.08], ['us', 0.17], ['gb', 0.12], ['bg', 0.1], ['jp', 0.13]];
const PALETTE = { r: '#812800', c: '#c53c10', k: '#241915', y: '#a4992f', g: '#303c30' };
const PALETTE_ON = { r: '#c53c10', c: '#e0632e', k: '#141414', y: '#b8a92c', g: '#303c30' };

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const onSphere = (lat, lon) => [Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D), Math.cos(lat * D) * Math.cos(lon * D)];

function decodeLand(source) {
  const values = [];
  source.split(',').forEach((token) => {
    const length = parseInt(token.slice(1), 36);
    for (let i = 0; i < length; i++) values.push(+token[0]);
  });
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const points = [];
  let k = 0;
  for (let lat = 90 - STEP / 2; lat > -90; lat -= STEP) {
    const n = Math.max(1, Math.round((360 * Math.cos(lat * D)) / STEP));
    for (let i = 0; i < n; i++, k++) {
      if (!values[k]) continue;
      const la = lat + (random() - 0.5) * STEP * 0.8;
      const lo = -180 + ((i + 0.5 + (random() - 0.5) * 0.8) * 360) / n;
      if (values[k] === 1) points.push(...onSphere(la, lo));
    }
  }
  return new Float32Array(points);
}

function decodeRings(source) {
  return source.split(';').map((ring) => {
    const deltas = ring.split(' ').map(Number);
    const out = [];
    let x = 0;
    let y = 0;
    for (let i = 0; i < deltas.length; i += 2) {
      x += deltas[i];
      y += deltas[i + 1];
      out.push(...onSphere(y / 10, x / 10));
    }
    return out;
  });
}

function graticule() {
  const rings = [];
  for (let lon = -180; lon < 180; lon += 15) {
    const ring = [];
    for (let lat = -80; lat <= 80; lat += 2) ring.push(...onSphere(lat, lon));
    rings.push(ring);
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    const ring = [];
    for (let lon = -180; lon <= 180; lon += 2) ring.push(...onSphere(lat, lon));
    rings.push(ring);
  }
  return rings;
}

/* Стібки орнаменту лежать у дотичній площині країни, тут переносимо їх на сферу */
function decodeStitches(rows, place, degrees) {
  const st = degrees * D;
  const A = onSphere(place.lat, place.lon);
  const E = [Math.cos(place.lon * D), 0, -Math.sin(place.lon * D)];
  const N = [A[1] * E[2] - A[2] * E[1], A[2] * E[0] - A[0] * E[2], A[0] * E[1] - A[1] * E[0]];
  const full = {};
  const coarse = {};
  for (const key in rows) {
    const j = +key;
    const [first, run] = rows[key];
    let i = first;
    for (let k = 0; k < run.length;) {
      let color = run[k];
      let count = 1;
      if (color === '~') {
        color = run[k + 1];
        const end = run.indexOf('~', k + 2);
        count = parseInt(run.slice(k + 2, end), 36);
        k = end + 1;
      } else k++;
      for (let t = 0; t < count; t++, i++) {
        if (color === '.') continue;
        const u = i * st;
        const w = j * st;
        const x = A[0] + u * E[0] + w * N[0];
        const y = A[1] + u * E[1] + w * N[1];
        const z = A[2] + u * E[2] + w * N[2];
        const l = Math.hypot(x, y, z);
        (full[color] = full[color] || []).push(x / l, y / l, z / l);
        if (!(i & 1) && !(j & 1)) (coarse[color] = coarse[color] || []).push(x / l, y / l, z / l);
      }
    }
  }
  return { full, coarse, E, N, st, half: 0.44 * st };
}

export function start(root, { ST, LN, CD }) {
  const box = root.querySelector('[data-world-map]');
  const wide = root.hasAttribute('data-wide');
  const markers = [...box.querySelectorAll('[data-country]')].filter((el) => PLACES[el.dataset.country]);
  if (!markers.length) return;
  const countries = markers.map((el) => ({ id: el.dataset.country, el, ...PLACES[el.dataset.country] }));
  const land = decodeLand(ST);
  const coast = decodeRings(LN.coast);
  const grid = graticule();
  const stitched = STITCHED.map(([id, degrees], index) => ({ id, index, degrees }))
    .filter(({ id }) => countries.some((country) => country.id === id))
    .map(({ id, index, degrees }) => ({ id, rings: decodeRings(LN.c[index]), cells: decodeStitches(CD[id].rows, PLACES[id], degrees) }));

  root.querySelector('[data-world-list]').hidden = false;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const g = canvas.getContext('2d');
  box.prepend(canvas);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DPR = Math.min(2, devicePixelRatio || 1);
  const view = { lam: countries[0].lon * D, phi: countries[0].lat * D, z: countries[0].z };
  let W = 0;
  let H = 0;
  let dpr = DPR;
  let R0 = 300;
  let CY = 0; // центр кулі: посередині між заголовком і карткою, коли вони лежать поверх карти
  let selected = countries[0];
  let dirty = true;
  let running = false;
  let visible = true;
  let tween = null;
  let drag = null;
  let pinch = null;
  let inertia = null;
  let last = null;
  let still = 0;
  let PX = 0;
  let PY = 0;
  let PD = 0;

  const moving = () => Boolean(tween || drag || inertia || pinch);
  function setDpr(value) {
    dpr = value;
    canvas.width = Math.round(W * value);
    canvas.height = Math.round(H * value);
  }
  function project(x, y, z, o) {
    const w = z * o.cl + x * o.sl;
    PX = o.cx + o.R * (x * o.cl - z * o.sl);
    PY = o.cy - o.R * (o.cp * y - o.sp * w);
    PD = o.sp * y + o.cp * w;
  }
  function trace(rings, o) {
    for (const ring of rings) {
      let pen = false;
      for (let i = 0; i < ring.length; i += 3) {
        project(ring[i], ring[i + 1], ring[i + 2], o);
        if (PD > 0) {
          if (pen) g.lineTo(PX, PY);
          else g.moveTo(PX, PY);
          pen = true;
        } else pen = false;
      }
    }
  }
  function stroke(rings, o, style, width) {
    g.beginPath();
    trace(rings, o);
    g.strokeStyle = style;
    g.lineWidth = width;
    g.stroke();
  }
  function drawCountry({ id, rings, cells }, o) {
    const on = selected.id === id;
    if (on) {
      g.lineJoin = 'round';
      stroke(rings, o, 'rgba(197,60,16,.22)', Math.max(4, o.R * 0.012));
    }
    g.beginPath();
    trace(rings, o);
    g.fillStyle = 'rgba(250,247,242,.9)';
    g.fill();
    const small = o.R * cells.st < 1.5;
    const q = o.R * cells.half * (small ? 2.1 : 1);
    const set = small ? cells.coarse : cells.full;
    const { E, N } = cells;
    const ex = q * (E[0] * o.cl - E[2] * o.sl);
    const ey = -q * (o.cp * E[1] - o.sp * (E[2] * o.cl + E[0] * o.sl));
    const nx = q * (N[0] * o.cl - N[2] * o.sl);
    const ny = -q * (o.cp * N[1] - o.sp * (N[2] * o.cl + N[0] * o.sl));
    const m = Math.abs(ex) + Math.abs(nx) + Math.abs(ey) + Math.abs(ny);
    for (const color in set) {
      const a = set[color];
      g.beginPath();
      for (let i = 0; i < a.length; i += 3) {
        project(a[i], a[i + 1], a[i + 2], o);
        if (PD <= 0 || PX < -m || PX > W + m || PY < -m || PY > H + m) continue;
        g.moveTo(PX - ex - nx, PY - ey - ny);
        g.lineTo(PX + ex - nx, PY + ey - ny);
        g.lineTo(PX + ex + nx, PY + ey + ny);
        g.lineTo(PX - ex + nx, PY - ey + ny);
      }
      g.fillStyle = (on ? PALETTE_ON : PALETTE)[color];
      g.fill();
    }
    stroke(rings, o, on ? '#c53c10' : 'rgba(129,40,0,.7)', on ? 1.3 : 0.9);
  }
  function draw() {
    const o = { sp: Math.sin(view.phi), cp: Math.cos(view.phi), sl: Math.sin(view.lam), cl: Math.cos(view.lam), cx: W / 2, cy: CY, R: R0 * view.z };
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.beginPath();
    g.arc(o.cx, o.cy, o.R, 0, 7);
    g.fillStyle = '#f6f1e8';
    g.fill();
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(20,20,20,.42)';
    g.stroke();
    stroke(grid, o, 'rgba(20,20,20,.12)', 0.8);
    stroke(coast, o, 'rgba(20,20,20,.38)', 0.7);
    const size = clamp(o.R * 0.0022, 1, 2);
    const step = moving() && o.R < 500 ? 6 : 3;
    g.beginPath();
    for (let i = 0; i < land.length; i += step) {
      project(land[i], land[i + 1], land[i + 2], o);
      if (PD > 0 && PX > -2 && PX < W + 2 && PY > -2 && PY < H + 2) g.rect(PX - size / 2, PY - size / 2, size, size);
    }
    g.fillStyle = 'rgba(36,25,21,.62)';
    g.fill();
    stitched.forEach((country) => drawCountry(country, o));
    for (const { el, lat, lon } of countries) {
      project(...onSphere(lat, lon), o);
      const alpha = clamp((PD - 0.12) / 0.2, 0, 1);
      el.style.transform = `translate(${PX.toFixed(1)}px,${PY.toFixed(1)}px)`;
      el.style.opacity = alpha.toFixed(2);
      el.style.pointerEvents = alpha > 0.4 ? 'auto' : 'none';
      el.tabIndex = alpha > 0.4 ? 0 : -1;
    }
  }

  function frame(now) {
    if (!visible || document.hidden) {
      running = false;
      return;
    }
    if (tween) {
      const t = Math.min(1, (now - tween.t0) / tween.duration);
      const q = ease(t);
      for (const key of ['lam', 'phi', 'z']) view[key] = tween.from[key] + (tween.to[key] - tween.from[key]) * q;
      dirty = true;
      if (t >= 1) tween = null;
    }
    if (inertia && !drag && !tween) {
      const dt = Math.min(50, now - inertia.t);
      inertia.t = now;
      view.lam += inertia.vl * dt;
      view.phi = clamp(view.phi + inertia.vp * dt, -1.3, 1.3);
      const fade = Math.exp(-dt / 420);
      inertia.vl *= fade;
      inertia.vp *= fade;
      dirty = true;
      if (Math.hypot(inertia.vl, inertia.vp) < 0.00002) inertia = null;
    }
    // під час руху малюємо легше, повна чіткість вертається після зупинки
    const busy = moving();
    if (busy) {
      still = now;
      if (dpr !== 1 && DPR > 1) {
        setDpr(1);
        dirty = true;
      }
    } else if (dpr !== DPR && now - still > 140) {
      setDpr(DPR);
      dirty = true;
    }
    if (dirty) {
      draw();
      dirty = false;
    }
    if (busy || dpr !== DPR) requestAnimationFrame(frame);
    else running = false;
  }
  function wake() {
    dirty = true;
    if (running || !visible || document.hidden) return;
    running = true;
    requestAnimationFrame(frame);
  }
  function animateTo(to) {
    inertia = null;
    if (reduce) Object.assign(view, to);
    else tween = { from: { ...view }, to: { ...view, ...to }, t0: performance.now(), duration: to.lam === undefined ? 350 : 1200 };
    wake();
  }
  function goTo(country) {
    const turn = 2 * Math.PI;
    const delta = ((((country.lon * D - view.lam + Math.PI) % turn) + turn) % turn) - Math.PI;
    animateTo({ lam: view.lam + delta, phi: country.lat * D, z: country.z });
  }

  function showReview(panel, index) {
    const reviews = [...panel.querySelectorAll('[data-review]')];
    const nav = panel.querySelector('[data-review-nav]');
    if (!nav) return;
    nav.hidden = false;
    panel.dataset.index = index;
    reviews.forEach((review, i) => { review.hidden = i !== index; });
    nav.querySelector('[data-now]').textContent = index + 1;
    nav.querySelector('[data-step="-1"]').disabled = index === 0;
    nav.querySelector('[data-step="1"]').disabled = index === reviews.length - 1;
  }
  function select(country) {
    selected = country;
    root.querySelectorAll('[data-country]').forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.country === country.id)));
    root.querySelectorAll('[data-panel]').forEach((panel) => {
      panel.hidden = panel.dataset.panel !== country.id;
      if (!panel.hidden) showReview(panel, 0);
    });
    goTo(country);
  }

  root.addEventListener('click', (event) => {
    const marker = event.target.closest('[data-country]');
    const country = marker && countries.find(({ id }) => id === marker.dataset.country);
    if (country) select(country);
    const zoom = event.target.closest('[data-zoom]');
    if (zoom) animateTo({ z: clamp((tween ? tween.to.z : view.z) * zoom.dataset.zoom, ZOOM_MIN, ZOOM_MAX) });
    if (event.target.closest('[data-zoom-all]')) animateTo({ z: (0.94 * Math.min(W / 2, H / 2)) / R0 });
    const step = event.target.closest('[data-step]');
    if (step) {
      const panel = step.closest('[data-panel]');
      showReview(panel, Number(panel.dataset.index) + Number(step.dataset.step));
    }
  });
  const pointers = new Map();
  const distance = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  };
  // без цього браузер під час обертання виділяє заголовок і картку
  canvas.addEventListener('mousedown', (event) => {
    event.preventDefault();
    getSelection()?.removeAllRanges();
  });
  canvas.addEventListener('pointerdown', (event) => {
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    canvas.setPointerCapture(event.pointerId);
    tween = null;
    inertia = null;
    last = { t: performance.now(), lam: view.lam, phi: view.phi, vl: 0, vp: 0 };
    if (pointers.size === 2) {
      pinch = { d: distance(), z: view.z };
      drag = null;
    } else drag = { x: event.clientX, y: event.clientY, lam: view.lam, phi: view.phi };
    wake();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (pinch && pointers.size === 2) {
      view.z = clamp((pinch.z * distance()) / pinch.d, ZOOM_MIN, ZOOM_MAX);
    } else if (drag) {
      const R = R0 * view.z;
      view.lam = drag.lam - (event.clientX - drag.x) / R;
      view.phi = clamp(drag.phi + (event.clientY - drag.y) / R, -1.3, 1.3);
      const t = performance.now();
      const dt = Math.max(1, t - last.t);
      const k = Math.min(1, dt / 40);
      last.vl += ((view.lam - last.lam) / dt - last.vl) * k;
      last.vp += ((view.phi - last.phi) / dt - last.vp) * k;
      Object.assign(last, { t, lam: view.lam, phi: view.phi });
    }
    wake();
  });
  const release = (event) => {
    if (!pointers.delete(event.pointerId)) return;
    const wasPinch = pinch;
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 1) {
      const [[x, y]] = [...pointers.values()];
      drag = { x, y, lam: view.lam, phi: view.phi };
    } else if (!pointers.size) {
      drag = null;
      if (!wasPinch && !reduce && performance.now() - last.t < 80 && Math.hypot(last.vl, last.vp) > 0.00005) inertia = { vl: last.vl, vp: last.vp, t: performance.now() };
    }
    wake();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (event) => {
    if (!event.ctrlKey && !event.metaKey) return; // звичайне коліщатко гортає сторінку
    event.preventDefault();
    tween = null;
    view.z = clamp(view.z * Math.exp(-event.deltaY * 0.01), ZOOM_MIN, ZOOM_MAX);
    wake();
  }, { passive: false });

  new ResizeObserver(() => {
    W = box.clientWidth;
    H = box.clientHeight;
    R0 = W * (W < 420 ? 1.1 : 0.85);
    CY = H / 2;
    if (wide) {
      R0 = W < 700 ? W * 0.95 : Math.min(W * 0.42, H * 0.62);
      const top = box.getBoundingClientRect().top;
      const from = root.querySelector('[data-world-list]').getBoundingClientRect().bottom - top;
      const to = root.querySelector('[data-world-card]').getBoundingClientRect().top - top;
      if (to - from > 80) CY = (from + to) / 2;
    }
    setDpr(DPR);
    draw();
  }).observe(box);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  }, { rootMargin: '100px' }).observe(box);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

  select(countries[0]);
}
