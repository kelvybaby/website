import './style.css';
import { carouselRow, WheelIntent } from './carousel';
import { count, places, startCity, sample, path } from './places';
import { $, sphere, small, reduce, button } from './dom';
import { smooth, mod, wrap, clamp, project, spinStep } from './geometry';
import { sun, updateLight, paint } from './earth';
import { credits, viewer, setupGallery, stepPhoto, openAlbum as showAlbum } from './gallery';

const idleMs = 3000;
let manualPause = false,
  keyboardFocus = false;
function delaySpin(ms = idleMs) {
  waitUntil = performance.now() + ms;
}
interface Marker {
  el: HTMLElement;
  dot: HTMLButtonElement;
  thumb: HTMLButtonElement;
  line: HTMLElement;
  stem: HTMLElement;
  growth: number;
  offsetX: number;
  offsetY: number;
  visible: boolean;
  shown: boolean;
  alpha: number;
}
interface Preview {
  pin: Marker;
  x: number;
  y: number;
  w: number;
  h: number;
  fade: number;
  priority: number;
}
const wheel = $('#wheel'),
  play = $<HTMLButtonElement>('#play');
const intent = new WheelIntent();
const coarse = matchMedia('(pointer:coarse)');
let pitch = 24;
function fitWheel() {
  pitch = coarse.matches ? 36 : 24;
  wheel.style.height = 8 * pitch + 'px';
  wheel.style.setProperty('--pitch', pitch + 'px');
}
fitWheel();
coarse.onchange = fitWheel;
let lastX = -1,
  lastY = -1;
function trackPointer(e: PointerEvent) {
  lastX = e.clientX;
  lastY = e.clientY;
}
window.addEventListener('pointermove', trackPointer, true);
window.addEventListener('pointerdown', trackPointer, true);
const marks: Marker[] = [],
  rows: HTMLButtonElement[] = [];
const featured = button('Open photograph', () => openAlbum(index));
featured.id = 'featured';
featured.innerHTML = '<img alt="">';
$('#stage').append(featured);
const ns = 'http://www.w3.org/2000/svg';
const frame = document.createElementNS(ns, 'svg');
frame.id = 'frame';
$('#stage').append(frame);
const labels = places.map((p, i) => {
  const text = document.createElementNS(ns, 'text');
  text.setAttribute('text-anchor', 'middle');
  text.setAttribute('dominant-baseline', 'central');
  text.textContent = p.city.toUpperCase();
  frame.append(text);
  text.onclick = () => choose(i);
  return text;
});
let frameWidth = 0,
  frameHeight = 0;
function fitFrame() {
  frameWidth = frame.clientWidth;
  frameHeight = frame.clientHeight;
}
// Slide the names around the two side rails. Upper labels stay upright
// and the wrap occurs in the gap between them, away from the selection.
function drawLabel(i: number, d: number) {
  const label = labels[i],
    w = frameWidth,
    h = frameHeight;
  const side = Math.sign(d),
    a = Math.abs(d);
  const xInset = w * 0.026;
  const slots = [
    [w / 2, h - 9, 0],
    [w * 0.824, h - 9, 0],
    [w - xInset, h * 0.69, -90],
    [w - xInset, h * 0.31, -90],
    [w * 0.81, 9, 0],
    [w / 2, 9, 0],
  ];
  const k = Math.min(4, Math.floor(a)),
    u = clamp(a - k, 0, 1);
  const [x, y, angle] = slots[k].map((v, j) => v + (slots[k + 1][j] - v) * u);
  const turn = k === 1 || k === 3;
  const opacity = (turn ? 1 - 0.93 * Math.sin(Math.PI * u) : 1) * clamp(5 - a, 0, 1);
  label.setAttribute('transform', `translate(${side < 0 ? w - x : x} ${y}) rotate(${angle * side})`);
  label.classList.toggle('active', i === index);
  label.style.opacity = String(opacity);
  label.style.pointerEvents = opacity > 0.4 ? 'auto' : 'none';
}
new ResizeObserver(fitFrame).observe(frame);
let swipe: { x: number; y: number; r: DOMRect; base: number; dx: number; dy: number } | null = null;
frame.onpointerdown = (e) => {
  const r = frame.getBoundingClientRect(),
    x = e.clientX - r.left,
    y = e.clientY - r.top;
  swipe = { x, y, r, base: index, dx: y > r.height / 2 ? 1 : -1, dy: x > r.width / 2 ? -1 : 1 };
};
frame.onpointermove = (e) => {
  if (!swipe) return;
  const d =
    (swipe.x + swipe.r.left - e.clientX) * swipe.dx + (swipe.y + swipe.r.top - e.clientY) * swipe.dy;
  if (Math.abs(d) < 8) return;
  frame.setPointerCapture(e.pointerId);
  choose(swipe.base + Math.round(d / 65));
};
frame.onpointercancel = frame.onpointerup = () => (swipe = null);
let index = Math.max(
    0,
    places.findIndex((p) => p.city === startCity),
  ),
  lon = places[index].lon,
  lat = 23;
let target: number | null = null,
  playing = !reduce.matches,
  drag: { x: number; y: number; t: number } | null = null,
  velocity = 0,
  hover = -1,
  held = false,
  waitUntil = performance.now();
let row = index,
  previous = -1,
  last = performance.now(),
  wheelDrag: { start: number; base: number } | null = null;
const rowGap = (a: number, b: number) => mod(a - b + count / 2, count) - count / 2;
function nearest() {
  let best = 0;
  for (let i = 1; i < count; i++)
    if (Math.abs(wrap(places[i].lon - lon)) < Math.abs(wrap(places[best].lon - lon))) best = i;
  return best;
}
function updatePlay() {
  play.classList.toggle('running', playing);
  play.textContent = playing ? 'Pause' : 'Spin';
  play.ariaLabel = playing ? 'Pause rotation' : 'Start rotation';
}
let returnedCity: number | null = null;
function choose(i: number, linger = true) {
  returnedCity = null;
  intent.cancel();
  index = mod(i, count);
  target = index;
  velocity = 0;
  if (linger) delaySpin();
}
function resume() {
  intent.cancel();
  waitUntil = performance.now() + 850;
  hover = -1;
  held = false;
}
play.onclick = () => {
  playing = !playing;
  returnedCity = null;
  manualPause = !playing;
  target = null;
  velocity = 0;
  resume();
  delaySpin(0);
  updatePlay();
};
reduce.onchange = () => {
  playing = !reduce.matches && !manualPause;
  velocity = 0;
  delaySpin(0);
  updatePlay();
};
updatePlay();
function openAlbum(i: number, j = 0, fromWheel = false) {
  // Only an explicit list selection should change the view behind the album.
  // A pin is already in sight, so preserve the user's camera angle.
  if (fromWheel && (index !== i || target === i)) {
    lon = places[i].lon;
    lat = 23;
  }
  target = null;
  index = i;
  intent.cancel();
  velocity = 0;
  wheelDrag = null;
  showAlbum(i, j);
}
setupGallery(showAlbum);
function releaseDialog() {
  const rect = wheel.getBoundingClientRect();
  const inside = lastX >= rect.left && lastX <= rect.right && lastY >= rect.top && lastY <= rect.bottom;
  reading = false;
  resume();
  intent.dismiss(inside, performance.now());
  wheelOffset = 0;
  delaySpin();
}
viewer.onclose = () => {
  if (!$('#atlas').hidden) returnedCity = index;
  releaseDialog();
};
credits.onclose = releaseDialog;
const openButton = $('#open');
openButton.onclick = () => openAlbum(index);
// Keep the album stable while someone aims at the button or tabs to it.
let reading = false;
for (const control of [openButton, featured]) {
  const hold = () => {
    reading = true;
  };
  const release = () => {
    reading = false;
    delaySpin(550);
  };
  control.onfocus = hold;
  control.onblur = release;
  control.onpointerenter = (e) => {
    if (e.pointerType === 'mouse') hold();
  };
  control.onpointerleave = release;
}

places.forEach((p, i) => {
  const el = document.createElement('div');
  el.className = 'marker';
  const dot = button(p.city, () => openAlbum(i)),
    thumb = button('View ' + p.city, () => openAlbum(i)),
    line = document.createElement('div');
  dot.className = 'dot';
  thumb.className = 'thumb';
  line.className = 'line';
  thumb.innerHTML = '<img alt="" draggable="false" src="' + path(p.photos[0], true) + '">';
  const stem = document.createElement('div');
  stem.className = 'stem';
  dot.tabIndex = thumb.tabIndex = -1;
  el.append(stem, line, dot, thumb);
  $('#markers').append(el);
  for (const btn of [dot, thumb]) {
    // A rotating photo passing under an idle cursor must not stop the globe.
    btn.onpointermove = (e) => {
      if (e.pointerType === 'mouse' && !drag && !held && (e.movementX || e.movementY)) {
        hover = i;
        velocity = 0;
      }
    };
    btn.onpointerleave = () => {
      if (hover === i && !held) {
        hover = -1;
        waitUntil = performance.now() + 450;
      }
    };
  }
  marks.push({
    el,
    dot,
    thumb,
    line,
    stem,
    growth: 0,
    offsetX: 0,
    offsetY: 0,
    shown: false,
    visible: false,
    alpha: 0,
  });
  const b = button(p.city, () => openAlbum(i, 0, true));
  b.textContent = p.city;
  b.className = 'place';
  b.tabIndex = -1;
  b.onfocus = () => {
    if (b.matches(':focus-visible')) {
      if (!viewer.open && i !== index) choose(i);
      keyboardFocus = true;
    }
  };
  b.onblur = () => {
    if (keyboardFocus) {
      keyboardFocus = false;
      delaySpin();
    }
  };
  wheel.append(b);
  rows.push(b);
});
$('#sample').textContent = sample ? 'Sample collection' : '';
$('#sampleCredit').hidden = !sample;
function info() {
  if (previous === index) return;
  previous = index;
  const p = places[index];
  $('#featured img').setAttribute('src', path(p.photos[0], true));
  if (small.matches && !reduce.matches)
    featured.animate([{ opacity: 0.18 }, { opacity: 1 }], { duration: 340 });
  featured.ariaLabel = 'Open ' + p.city + ' album';
  $('#coordinates').textContent =
    Math.abs(p.lat).toFixed(2) +
    '°' +
    (p.lat < 0 ? 'S' : 'N') +
    '  ' +
    Math.abs(p.lon).toFixed(2) +
    '°' +
    (p.lon < 0 ? 'W' : 'E');
  $('#title').textContent = p.city;
  $('#country').textContent = p.country === p.city ? 'Southeast Asia' : p.country;
  if (!reduce.matches)
    $('#info').animate(
      [
        { opacity: 0.4, transform: 'translateY(5px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 320 },
    );
  $('#open').ariaLabel = 'View ' + p.city + ' album';
  $('#open span').textContent =
    'View ' + p.photos.length + ' photo' + (p.photos.length === 1 ? '' : 's');
}
function drawRows() {
  rows.forEach((b, i) => {
    const d = rowGap(i, row),
      mobile = small.matches;
    if (mobile) {
      drawLabel(i, d);
      return;
    }
    const { y, scale, opacity } = carouselRow(d, pitch);
    const facing = project(places[i], lon, lat)[2];
    const brightness = i === index ? 1 : 0.59 + 0.41 * smooth(facing / 0.6);
    b.style.transform = `translateY(calc(-50% + ${y}px)) scaleY(${scale})`;
    b.style.opacity = String(opacity * brightness);
    b.style.pointerEvents = opacity > 0.18 ? 'auto' : 'none';
    b.classList.toggle('active', i === index);
    b.tabIndex = i === index ? 0 : -1;
  });
}
function segment(el: HTMLElement, x: number, y: number) {
  el.style.width = Math.hypot(x, y) + 'px';
  el.style.transform = 'rotate(' + Math.atan2(y, x) + 'rad)';
}
function drawPins(size: number, dt: number, now: number) {
  const r = size / 2,
    w = clamp(size * 0.16, 55, 92),
    h = (w * 2) / 3;
  const previews: Preview[] = [];
  const approach = reduce.matches ? 1 : 1 - Math.exp(-dt * 13);
  const selecting = held || !playing || small.matches || target !== null || now < waitUntil;
  places.forEach((p, i) => {
    const pin = marks[i],
      { el, thumb, line, stem } = pin;
    const [x, y, z] = project(p, lon, lat);
    el.hidden = z <= 0;
    if (el.hidden) {
      pin.growth = 0;
      pin.visible = false;
      pin.shown = false;
      pin.alpha = 0;
      return;
    }
    const named = selecting && index === i && (held || hover < 0) && !drag;
    const hot = hover === i || named;
    const rise = smooth(z / 0.22);
    const height = r * 0.085 * rise;
    const hx = (r + height) * x,
      hy = (r + height) * y;
    const day = smooth((x * sun.x - y * sun.y + 0.24 * z + 0.3) / 0.7);
    el.style.setProperty(
      '--pin',
      'rgb(' +
        Math.round(141 + 114 * day) +
        ' ' +
        Math.round(168 + 42 * day) +
        ' ' +
        Math.round(255 - 113 * day) +
        ')',
    );
    el.style.transform = 'translate(' + (r + hx) + 'px,' + (r + hy) + 'px)';
    el.style.opacity = String(rise);
    el.classList.toggle('hot', hot);
    segment(stem, -height * x, -height * y);
    pin.growth += ((hot ? 1 : 0) - pin.growth) * approach;
    el.style.zIndex = String(hot ? 50 : Math.round(z * 20 + pin.growth * 20));
    const fade = smooth((z - 0.22) / 0.34);
    thumb.hidden = line.hidden = small.matches || fade < 0.005;
    if (thumb.hidden) {
      pin.visible = false;
      pin.shown = false;
      pin.alpha = 0;
      return;
    }
    // Keep each picture on the outward side of its pin, then move the
    // selected one clear of the wheel so the ring remains visible.
    const distance = Math.max(0.075, Math.hypot(x, y));
    const scale = (0.76 + 0.24 * fade) * (1 + 0.55 * pin.growth);
    const dx = named ? -(w * scale * 0.5 + 18) : (x / distance) * (w * 0.5 + 13);
    const dy = named ? 0 : (y / distance) * (h * 0.5 + 13);
    const rate = pin.visible ? approach : 1;
    pin.visible = true;
    pin.offsetX += (dx - pin.offsetX) * rate;
    pin.offsetY += (dy - pin.offsetY) * rate;
    const leftBound =
      hot && Math.abs(hy) < (h * scale) / 2 + 115 ? -0.248 * innerWidth : -innerWidth * 0.52 + 8;
    const cx = clamp(
      pin.offsetX,
      leftBound - hx + (w * scale) / 2,
      innerWidth * 0.48 - 8 - hx - (w * scale) / 2,
    );
    const safeY = innerHeight / 2 - Math.min(78, innerHeight * 0.09) - (h * scale) / 2;
    const cy = clamp(pin.offsetY, -safeY - hy, safeY - hy);
    thumb.style.width = w + 'px';
    thumb.style.height = h + 'px';
    thumb.style.transform =
      'translate(' + (cx - w / 2) + 'px,' + (cy - h / 2) + 'px) scale(' + scale + ')';
    previews.push({
      pin,
      x: hx + cx,
      y: hy + cy,
      w: w * scale,
      h: h * scale,
      fade,
      priority: hot ? 10 : z + (pin.shown ? 0.09 : 0),
    });
    segment(line, cx, cy);
  });
  // Only show a cover if it has room. Every city keeps its clickable pin.
  const occupied: Preview[] = [];
  for (const box of previews.sort((a, b) => b.priority - a.priority)) {
    const { pin, x, y, w, h, fade } = box;
    const crowded = occupied.some(
      (o) => Math.abs(x - o.x) < (w + o.w) * 0.48 && Math.abs(y - o.y) < (h + o.h) * 0.48,
    );
    const overTitle = x - w / 2 < -0.26 * innerWidth && Math.abs(y) < h / 2 + 115;
    pin.shown = box.priority === 10 || (!crowded && !overTitle);
    if (pin.shown) occupied.push(box);
    const opacity = pin.shown ? fade : 0;
    pin.alpha = (pin.alpha ?? 0) + (opacity - (pin.alpha ?? 0)) * approach;
    pin.thumb.style.opacity = pin.line.style.opacity = String(pin.alpha);
    pin.thumb.style.pointerEvents = pin.alpha > 0.35 ? 'auto' : 'none';
    pin.thumb.inert = !pin.shown;
  }
}
let lastLayout = '',
  settleUntil = 0;
let lastPaint: { key: string; paint: typeof paint } | undefined;
function tick(now: number) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  if (!viewer.open && !credits.open && !$('#atlas').hidden) {
    const preview = intent.take(now);
    if (preview !== -1) {
      held = true;
      hover = preview;
      choose(preview, false);
    }
    if (!drag) {
      if (target !== null) {
        const d = wrap(places[target].lon - lon),
          m = reduce.matches ? 1 : 1 - Math.exp(-dt * 4.6);
        lon += d * m;
        lat += (23 - lat) * m;
        if (Math.abs(d) < 0.08 && Math.abs(lat - 23) < 0.08) target = null;
      } else if (Math.abs(velocity) > 0.4) {
        lon += velocity * dt;
        velocity *= Math.exp(-dt * 5);
        if (Math.abs(velocity) <= 0.4 && small.matches) choose(nearest());
      } else if (
        playing &&
        !reading &&
        !keyboardFocus &&
        !swipe &&
        !wheelDrag &&
        !intent.pending &&
        !held &&
        hover < 0 &&
        now > waitUntil
      ) {
        returnedCity = null;
        const turn = spinStep(dt, now - waitUntil);
        lon = wrap(lon + turn);
        lat = Math.abs(23 - lat) < 0.01 ? 23 : lat + (23 - lat) * (1 - Math.exp(-turn / 8));
      }
    }
    if (target === null) index = hover >= 0 ? hover : (returnedCity ?? nearest());
    if (held) {
      const delta = wheelOffset * (reduce.matches ? 1 : 1 - Math.exp(-dt * 15));
      row += delta;
      wheelOffset -= delta;
    } else if (!intent.pending) {
      wheelOffset = 0;
      // Interpolate between consecutive meridians so the drum keeps moving
      // during wide ocean crossings and turns smoothly through the dateline.
      let goal = index;
      if (
        !small.matches &&
        target === null &&
        hover < 0 &&
        returnedCity === null &&
        (playing || drag || Math.abs(velocity) > 0.4)
      ) {
        const east = places.findIndex((p) => p.lon > wrap(lon)),
          west = mod(east < 0 ? count - 1 : east - 1, count);
        const span = mod(places[mod(west + 1, count)].lon - places[west].lon, 360) || 360;
        goal = west + mod(lon - places[west].lon, 360) / span;
      }
      row += rowGap(goal, row) * (reduce.matches ? 1 : 1 - Math.exp(-dt * 7));
    }
    const size = sphere.clientWidth;
    updateLight(dt);
    const key = [lon, lat, size, devicePixelRatio, sun.x, sun.y].join(',');
    if (!lastPaint || key !== lastPaint.key || lastPaint.paint !== paint) {
      paint(lon, lat, size);
      lastPaint = { key, paint };
    }
    // Let easing finish, then stop touching the DOM while paused or at rest.
    const layout = [
      key,
      row.toFixed(4),
      index,
      hover,
      held,
      playing,
      !!drag,
      now < waitUntil,
      target,
      pitch,
      frameWidth,
      frameHeight,
      innerWidth,
      innerHeight,
    ].join(':');
    if (layout !== lastLayout) {
      lastLayout = layout;
      settleUntil = now + 750;
    }
    if (now <= settleUntil) {
      drawPins(size, dt, now);
      drawRows();
      info();
    }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
sphere.onpointerdown = (e) => {
  if (!e.isPrimary) return;
  returnedCity = null;
  sphere.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, t: performance.now() };
  target = null;
  velocity = 0;
  resume();
};
sphere.onpointermove = (e) => {
  if (!drag || !e.isPrimary) return;
  const k = 132 / sphere.clientWidth,
    dx = (drag.x - e.clientX) * k,
    now = performance.now();
  lon += dx;
  lat = clamp(lat + (e.clientY - drag.y) * k, -85, 85);
  velocity = clamp((dx * 1000) / Math.max(9, now - drag.t), -260, 260);
  drag = { x: e.clientX, y: e.clientY, t: now };
};
sphere.onlostpointercapture = () => {
  if (!drag) return;
  if (performance.now() - drag.t > 95 || reduce.matches) velocity = 0;
  drag = null;
  delaySpin();
  if (small.matches && !velocity) choose(nearest());
};
wheel.onpointerleave = () => {
  intent.leave();
  if (!wheelDrag && held) resume();
};
let lastScroll = -Infinity,
  wheelOffset = 0;
$('#atlas').onwheel = (e) => {
  if (e.ctrlKey || viewer.open || credits.open) return;
  e.preventDefault();
  const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
  if (Math.abs(d) < 2 || performance.now() - lastScroll < 150) return;
  lastScroll = performance.now();
  if (held) {
    wheelOffset += Math.sign(d);
    hover = mod(index + Math.sign(d), count);
    choose(hover, false);
  } else choose(index + Math.sign(d));
};
wheel.onpointerdown = (e) => {
  intent.cancel();
  wheelDrag = { start: e.clientY, base: index };
};
wheel.onpointermove = (e) => {
  if (!wheelDrag) {
    if (e.pointerType !== 'mouse' || small.matches || performance.now() - lastScroll < 250) return;
    const i = rows.indexOf(e.target as HTMLButtonElement);
    if (i < 0 || i === hover) intent.cancel();
    else intent.point(i, performance.now());
    return;
  }
  const d = wheelDrag.start - e.clientY;
  if (Math.abs(d) < 9 && !wheel.hasPointerCapture(e.pointerId)) return;
  wheel.setPointerCapture(e.pointerId);
  hover = -1;
  held = false;
  choose(wheelDrag.base + Math.round(d / pitch));
};
window.addEventListener('pointerup', () => {
  wheelDrag = null;
  swipe = null;
});
window.addEventListener('pointercancel', () => {
  wheelDrag = null;
  swipe = null;
});
function mode(grid: boolean) {
  reading = false;
  intent.leave();
  $('#gallery').hidden = !grid;
  document.body.classList.toggle('gallery', grid);
  $('#atlas').hidden = grid;
  $('#globeTab').ariaPressed = String(!grid);
  $('#galleryTab').ariaPressed = String(grid);
  resume();
}
$('#globeTab').onclick = () => mode(false);
$('#galleryTab').onclick = () => mode(true);
document.onkeydown = (e) => {
  if (credits.open || e.metaKey || e.ctrlKey || e.altKey) return;
  const d =
    e.key === 'ArrowLeft' || e.key === 'ArrowUp'
      ? -1
      : e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : 0;
  if (!d) return;
  if (viewer.open) stepPhoto(d);
  else if (!$('#atlas').hidden) {
    e.preventDefault();
    resume();
    choose(index + d);
    if (keyboardFocus) rows[index].focus({ preventScroll: true });
  }
};
small.onchange = () => {
  reading = false;
  resume();
  choose(index, false);
};
