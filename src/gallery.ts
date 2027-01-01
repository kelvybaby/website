import { $, button, reduce } from './dom';
import { places, path, nameOf } from './places';
import { mod } from './geometry';

export const viewer = $<HTMLDialogElement>('#viewer');
export const credits = $<HTMLDialogElement>('#credits');
const large = $<HTMLImageElement>('#large'),
  strip = $('#strip');
let album = 0,
  photo = 0;
export function showPhoto(i: number) {
  const p = places[album];
  photo = mod(i, p.photos.length);
  large.src = path(p.photos[photo]);
  large.alt = p.city + ' photograph ' + (photo + 1);
  if (!reduce.matches) large.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 250 });
  $('#label').textContent = nameOf(p);
  $('output').textContent = photo + 1 + ' / ' + p.photos.length;
  $('#pager').hidden = strip.hidden = p.photos.length < 2;
  Array.from(strip.children).forEach((el, k) => el.setAttribute('aria-current', String(k === photo)));
  const current = strip.children[photo];
  current?.scrollIntoView({
    inline: 'center',
    block: 'nearest',
    behavior: reduce.matches ? 'instant' : 'smooth',
  });
}
function thumbnail(id: number, label: string, action: () => void) {
  const b = button(label, action),
    img = new Image();
  img.loading = 'lazy';
  img.alt = '';
  img.src = path(id, true);
  b.append(img);
  return b;
}
export function openAlbum(i: number, j = 0) {
  album = i;
  const p = places[i];
  strip.replaceChildren(
    ...p.photos.map((id, k) => thumbnail(id, 'Photo ' + (k + 1), () => showPhoto(k))),
  );
  viewer.showModal();
  showPhoto(j);
}
export function setupGallery(open: (i: number, j: number) => void) {
  const albums = $('#albums');
  $('.galleryTitle p').textContent =
    places.length + ' places  /  ' + places.reduce((total, p) => total + p.photos.length, 0) + ' photos';
  places.forEach((p, i) => {
    const group = document.createElement('section'),
      h = document.createElement('h3'),
      row = document.createElement('div');
    h.textContent = nameOf(p);
    row.className = 'photos';
    group.append(h, row);
    albums.append(group);
    p.photos.forEach((id, j) =>
      row.append(thumbnail(id, 'View ' + p.city + ' photo ' + (j + 1), () => open(i, j))),
    );
  });
}
$('#creditsButton').onclick = () => credits.showModal();
$('#pager button').onclick = () => showPhoto(photo - 1);
$('#pager button:last-child').onclick = () => showPhoto(photo + 1);
$('#close').onclick = () => viewer.close();
viewer.onclick = (e) => {
  if (e.target === viewer || e.target === $('#picture')) viewer.close();
};
credits.onclick = (e) => {
  const box = credits.getBoundingClientRect();
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
    credits.close();
};
let swipeX = 0;
large.draggable = false;
large.onpointerdown = (e) => {
  swipeX = e.clientX;
  large.setPointerCapture(e.pointerId);
};
large.onpointerup = (e) => {
  const shift = swipeX - e.clientX;
  if (Math.abs(shift) > 30) showPhoto(photo + Math.sign(shift));
};
export function stepPhoto(d: number) {
  showPhoto(photo + d);
}
