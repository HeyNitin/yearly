/**
 * Local development only, loaded on localhost and never part of the extension:
 * a pencil beside the date that stands in another day for today, and the
 * popup layouts B to F to compare with A.
 */

const KEY = 'yearly-dev-design';
const DESIGNS = {
  a: 'One sheet', b: 'Month beside', c: 'Side panel',
  d: 'Type one line', e: 'Week on top', f: 'Kind first'
};

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const pad = (n) => String(n).padStart(2, '0');
const format = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const toDate = (text) => new Date(`${text}T12:00:00`);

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

function designs() {
  const card = document.querySelector('#day-popup');
  if (!card) return;
  const find = (selector) => card.querySelector(selector);
  const form = find('.day-form');
  const name = find('#day-name');
  const date = find('#day-date');
  const coming = find('.day-coming');

  const goTo = (day) => {
    date.value = day;
    date.dispatchEvent(new Event('change'));
  };
  const choose = (field, value) => {
    const input = find(`input[name="${field}"][value="${value}"]`);
    if (!input) return;
    input.checked = true;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };

  // B: a month beside the day
  const month = el('div', { className: 'dev-month' });
  const side = el('div', { className: 'dev-side' }, month);
  const drawMonth = () => {
    const chosen = toDate(date.value || format(new Date()));
    const first = new Date(chosen.getFullYear(), chosen.getMonth(), 1, 12);
    const title = el('h3', { textContent: first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) });
    const cells = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => el('b', { textContent: d }));
    for (let i = 0; i < (first.getDay() + 6) % 7; i++) cells.push(el('i'));
    for (const day = new Date(first); day.getMonth() === first.getMonth(); day.setDate(day.getDate() + 1)) {
      const value = format(day);
      const button = el('button', { type: 'button', textContent: day.getDate() });
      button.classList.toggle('chosen', value === date.value);
      button.addEventListener('click', () => goTo(value));
      cells.push(button);
    }
    month.replaceChildren(title, el('div', { className: 'dev-grid' }, ...cells));
  };

  // D: one line, read into the same choices
  const line = el('input', { type: 'text', className: 'dev-line', placeholder: 'Walk every weekday at 7am', autocomplete: 'off' });
  line.setAttribute('aria-label', 'Type it in one line');
  const examples = el('div', { className: 'dev-examples' }, el('span', { textContent: 'Or try' }),
    ...['Walk every weekday at 7am', "Asha's birthday", 'Pay rent monthly at 9am', 'Call home every sunday at 8pm']
      .map((text) => {
        const button = el('button', { type: 'button', textContent: text });
        button.addEventListener('click', () => {
          line.value = text;
          read();
          line.focus();
        });
        return button;
      }));
  const read = () => {
    let text = line.value;
    let kind = 'task';
    let repeat = '';
    let time = '';
    const take = (pattern) => {
      const found = text.match(pattern);
      if (found) text = text.replace(pattern, ' ');
      return found;
    };
    const at = take(/\b(?:at )?(\d{1,2})(?::(\d\d))?\s*(am|pm)\b/i);
    if (at) time = `${pad((Number(at[1]) % 12) + (at[3].toLowerCase() === 'pm' ? 12 : 0))}:${at[2] || '00'}`;
    const names = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    let days = null;
    if (take(/\b(every )?weekdays?\b/i)) repeat = 'weekdays';
    else if (take(/\b(every )?weekends?\b/i)) repeat = 'weekends';
    else if (take(/\b(every ?day|daily)\b/i)) repeat = 'daily';
    else if (take(/\b(every week|weekly)\b/i)) repeat = 'weekly';
    else if (take(/\b(every month|monthly)\b/i)) repeat = 'monthly';
    else if (take(/\b(every year|yearly)\b/i)) repeat = 'yearly';
    else {
      days = names.map((day, i) => (take(new RegExp(`\\b(every )?${day}s?\\b`, 'i')) ? i : null))
        .filter((day) => day !== null);
      if (days.length) repeat = 'custom';
    }
    if (/\bbirthday\b/i.test(text)) kind = 'birthday';
    else if (/\banniversary\b/i.test(text)) kind = 'anniversary';
    else if (/\btrip\b/i.test(text)) kind = 'trip';

    choose('day-kind', kind);
    if (repeat === 'custom') {
      card.querySelectorAll('input[name="day-on"]').forEach((box) => {
        box.checked = days.includes(Number(box.value));
      });
      const first = find('input[name="day-on"]:checked');
      first.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      choose('day-repeat', repeat || (['task', 'trip'].includes(kind) ? 'once' : 'yearly'));
    }
    const clock = find('#day-time');
    clock.value = time;
    clock.dispatchEvent(new Event('input', { bubbles: true }));
    name.value = text.replace(/\s+/g, ' ').trim();
  };
  line.addEventListener('input', read);
  form.addEventListener('submit', () => {
    line.value = '';
  });

  // E: the week on top, and rows that open
  const week = el('div', { className: 'dev-week' });
  const drawWeek = () => {
    const chosen = toDate(date.value || format(new Date()));
    const day = new Date(chosen);
    day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
    week.replaceChildren(...Array.from({ length: 7 }, () => {
      const value = format(day);
      const button = el('button', { type: 'button' },
        el('small', { textContent: day.toLocaleDateString('en-US', { weekday: 'short' }) }),
        el('strong', { textContent: day.getDate() }));
      button.classList.toggle('chosen', value === date.value);
      button.addEventListener('click', () => goTo(value));
      day.setDate(day.getDate() + 1);
      return button;
    }));
  };
  card.querySelectorAll('.day-field').forEach((row) => {
    const label = row.querySelector('.day-label');
    const value = el('span', { className: 'dev-value' });
    label.after(value);
    label.addEventListener('click', () => row.classList.toggle('open'));
    value.addEventListener('click', () => row.classList.toggle('open'));
  });
  const values = () => card.querySelectorAll('.day-field').forEach((row) => {
    const picked = [...row.querySelectorAll('input:checked')].map((input) =>
      input.closest('label').title || input.closest('label').textContent.trim());
    const own = row.querySelector('input[type="time"]')?.value;
    const text = picked.join(', ') || own || (row.dataset.row === 'colour' ? 'Own colour' : 'Off');
    const value = row.querySelector('.dev-value');
    if (value.textContent !== text) value.textContent = text;
  });

  // F: pick what it is first
  card.querySelectorAll('input[name="day-kind"]').forEach((input) =>
    input.addEventListener('click', () => card.classList.add('dev-picked')));

  find('.day-head').after(week);
  form.prepend(line, examples);
  card.prepend(side);
  const body = el('div', { className: 'dev-main' });
  [...card.children].filter((child) => child !== side && child !== coming).forEach((child) => body.append(child));
  card.insertBefore(body, coming);

  const refresh = () => {
    if (card.hidden) {
      card.classList.remove('dev-picked');
      return;
    }
    drawMonth();
    drawWeek();
    values();
  };
  // The popup says when it moves to another day or opens
  new MutationObserver(refresh).observe(find('.day-heading'), { childList: true });
  new MutationObserver(refresh).observe(card, { attributes: true, attributeFilter: ['hidden'] });
  form.addEventListener('change', values);
  form.addEventListener('click', () => setTimeout(values));

  const bar = el('div', { className: 'dev-bar' }, el('span', { textContent: 'Popup design' }));
  const use = (key) => {
    card.dataset.design = key;
    card.classList.remove('dev-picked');
    // B keeps "Coming up" under its month
    if (key === 'b') side.append(coming);
    else card.append(coming);
    bar.querySelectorAll('button').forEach((button) =>
      button.setAttribute('aria-pressed', String(button.dataset.key === key)));
    try {
      localStorage.setItem(KEY, key);
    } catch {
      // Private window: A on every load
    }
  };
  Object.entries(DESIGNS).forEach(([key, label]) => {
    const button = el('button', { type: 'button', textContent: `${key.toUpperCase()} · ${label}` });
    button.dataset.key = key;
    button.addEventListener('click', () => use(key));
    bar.append(button);
  });
  document.body.append(bar);

  let saved = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    saved = null;
  }
  use(DESIGNS[saved] ? saved : 'a');
}

export function startDev() {
  document.head.append(el('link', { rel: 'stylesheet', href: new URL('./dev.css', import.meta.url).href }));
  dateEditor();
  designs();
}
