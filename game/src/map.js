// map.js — the branching run map: rows of rooms, one room per row, boss at the end.
// The player picks any node in the current row; completing it unlocks the next row.
import { shuffle } from './random.js';

export const NODE_TYPES = {
  combat: { label: 'Combat', icon: '⚔', color: '#e2583e' },
  elite:  { label: 'Elite',  icon: '☠', color: '#c0392b' },
  shop:   { label: 'Shop',   icon: '◈', color: '#c7a23a' },
  rest:   { label: 'Rest',   icon: '✚', color: '#5aa77a' },
  event:  { label: 'Event',  icon: '?', color: '#8a6fd6' },
  boss:   { label: 'Boss',   icon: '♛', color: '#b03060' },
};

const ROW_PLANS = [
  ['combat', 'combat', 'combat'],
  ['combat', 'event', 'combat'],
  ['combat', 'shop', 'combat'],
  ['elite', 'combat', 'event'],
  ['combat', 'rest', 'combat'],
  ['shop', 'combat', 'combat'],
  ['elite', 'rest', 'combat'],
  ['combat', 'combat', 'event'],
  ['boss'],
];

export function buildMap(rng) {
  const rows = ROW_PLANS.map((plan, r) => {
    const types = r === ROW_PLANS.length - 1 ? plan : shuffle(rng, plan);
    return types.map((type, i) => ({
      id: `r${r}n${i}`, row: r, col: i, type,
      done: false, current: r === 0,
    }));
  });
  return { rows, row: 0, totalRows: rows.length };
}

export function currentRowNodes(map) {
  return map.rows[map.row] || [];
}

export function advanceMap(map) {
  for (const n of map.rows[map.row]) n.current = false;
  map.row++;
  if (map.row < map.rows.length) {
    for (const n of map.rows[map.row]) n.current = true;
  }
}
