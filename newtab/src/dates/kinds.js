/**
 * kinds.js
 * The kinds of entry you can add, and the colour each one starts with. A colour
 * belongs to the kind, so changing it changes every entry of that kind.
 * Festivals keep their own orange (--mark-festival). No browser code here.
 */

export const KINDS = [
  { id: 'task', label: 'Task', color: '#2f80ed' },
  { id: 'birthday', label: 'Birthday', color: '#f260b0' },
  { id: 'anniversary', label: 'Anniversary', color: '#9b6bff' },
  { id: 'special', label: 'Other day', color: '#34b56a' }
];

// A special day with no type, or one this copy doesn't know, is an "Other day"
export const kindOf = ({ task, type }) =>
  (task ? 'task' : ['birthday', 'anniversary'].includes(type) ? type : 'special');

export const colorOf = (kind, chosen = {}) =>
  (/^#[0-9a-f]{6}$/i.test(chosen[kind]) ? chosen[kind] : KINDS.find(({ id }) => id === kind).color);
