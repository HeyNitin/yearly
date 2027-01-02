/**
 * categories.js
 * The kinds of slip. Four come built in; people add their own. Only what they
 * added or changed is saved. No browser code here.
 * Picking one is optional. Wherever slips are listed by kind (the year-end
 * opening), those with none go under "Others".
 */

export const DEFAULT_CATEGORIES = [
  { id: 'happy', name: 'Happy memory', color: '#ffc93c' },
  { id: 'exciting', name: 'Exciting day', color: '#ff6f91' },
  { id: 'grateful', name: 'Grateful for', color: '#5cc98a' },
  { id: 'proud', name: 'Proud moment', color: '#7b9dff' }
];

export const SWATCHES = ['#ff8a3d', '#e5484d', '#b77bff', '#2ec5c5', '#9ccc3c', '#f48fd6', '#4aa8ff', '#c89b6d'];
export const MAX_NAME = 20;
export const MAX_OWN = 8;

const isCategory = (item) => typeof item?.id === 'string' && typeof item.name === 'string' &&
  /^#[0-9a-f]{6}$/i.test(item.color);

// Built-in ones with any changes, then their own. A removed one stays in the
// list, marked hidden, so older slips keep its name and colour.
export function allCategories(saved) {
  const changed = new Map(saved.map((item) => [item.id, item]));
  return [
    ...DEFAULT_CATEGORIES.map((item) => ({ ...item, builtIn: true, ...changed.get(item.id) })),
    ...saved.filter(({ id }) => !DEFAULT_CATEGORIES.some((item) => item.id === id))
  ];
}

// Joins two saved lists. The later change to a category wins.
export function mergeCategories(mine, theirs) {
  const joined = new Map(mine.map((item) => [item.id, item]));
  (Array.isArray(theirs) ? theirs : []).filter(isCategory).forEach((item) => {
    const have = joined.get(item.id);
    if (!have || (item.updated || 0) > (have.updated || 0)) joined.set(item.id, item);
  });
  return [...joined.values()];
}
