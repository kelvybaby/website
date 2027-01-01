export function $<T extends Element = HTMLElement>(selector: string): T {
  const node = document.querySelector<T>(selector);
  if (!node) throw Error('Missing element ' + selector);
  return node;
}
export const small = matchMedia('(max-width:740px)'),
  reduce = matchMedia('(prefers-reduced-motion:reduce)');
export const sphere = $('#sphere');
export const button = (label: string, action: () => void) => {
  const b = document.createElement('button');
  b.ariaLabel = label;
  b.onclick = action;
  return b;
};
