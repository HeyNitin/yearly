/**
 * Local development only, loaded on localhost and never part of the extension:
 * a pencil beside the date that stands in another day for today.
 */

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const pad = (n) => String(n).padStart(2, '0');
const format = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
// The pencil. The choice goes in the address as ?on=, which theme-init.js reads
// before anything asks for the date.
function dateEditor() {
  const url = new URL(location.href);
  const on = url.searchParams.get('on');
  const go = (date) => {
    if (date) url.searchParams.set('on', date);
    else url.searchParams.delete('on');
    location.assign(url);
  };

  const input = el('input', { type: 'date', value: on || format(new Date()), tabIndex: -1 });
  input.setAttribute('aria-label', 'Pretend today is');
  const pencil = el('button', { type: 'button', className: 'dev-pencil', textContent: '✎', title: 'Change today (local only)' });
  pencil.addEventListener('click', (e) => {
    e.stopPropagation();
    try {
      input.showPicker();
    } catch {
      input.focus();
    }
  });
  input.addEventListener('click', (e) => e.stopPropagation());
  input.addEventListener('change', () => /^20\d\d-\d\d-\d\d$/.test(input.value) && go(input.value));

  const box = el('span', { className: 'dev-date' }, pencil, input);
  if (on) {
    const back = el('button', { type: 'button', className: 'dev-back', textContent: 'Back to today' });
    back.addEventListener('click', (e) => {
      e.stopPropagation();
      go(null);
    });
    box.append(back);
  }
  document.getElementById('date-display').append(box);
}

export function startDev() {
  document.head.append(el('link', { rel: 'stylesheet', href: new URL('./dev.css', import.meta.url).href }));
  dateEditor();
}
