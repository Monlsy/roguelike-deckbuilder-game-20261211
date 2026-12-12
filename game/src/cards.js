// cards.js — every card definition in Ember Sigil. All names and effects are original.
// A card instance is { id, upgraded } — its live stats come from cardStats() here.
export const CARD_DEFS = {
  strike:      { name: 'Strike',       cost: 1, type: 'attack', dmg: 6,  text: 'Deal 6 damage.', up: { dmg: 3 } },
  defend:      { name: 'Defend',       cost: 1, type: 'skill',  blk: 5,  text: 'Gain 5 Block.', up: { blk: 3 } },
  heavy:       { name: 'Heavy Slash',  cost: 2, type: 'attack', dmg: 11, text: 'Deal 11 damage.', up: { dmg: 4 } },
  jab:         { name: 'Quick Jab',    cost: 0, type: 'attack', dmg: 3,  text: 'Deal 3 damage.', up: { dmg: 2 } },
  ember:       { name: 'Ember Slash',  cost: 1, type: 'attack', dmg: 5, burn: 2, text: 'Deal 5 damage. Apply 2 Burn.', up: { dmg: 2, burn: 1 } },
  cinder:      { name: 'Cinder Burst', cost: 1, type: 'attack', dmg: 4, all: true, text: 'Deal 4 damage to ALL enemies.', up: { dmg: 3 } },
  flame:       { name: 'Flame Lash',   cost: 1, type: 'attack', dmg: 4, vuln: 2, text: 'Deal 4 damage. Apply 2 Vulnerable.', up: { dmg: 3, vuln: 1 } },
  guard:       { name: 'Iron Wall',    cost: 2, type: 'skill',  blk: 12, text: 'Gain 12 Block.', up: { blk: 5 } },
  stance:      { name: 'Guard Stance', cost: 1, type: 'skill',  blk: 8, draw: 1, text: 'Gain 8 Block. Draw 1 card.', up: { blk: 3, draw: 1 } },
  rally:       { name: 'Rally Cry',    cost: 1, type: 'skill',  str: 2, text: 'Gain 2 Strength.', up: { str: 1 } },
  weaken:      { name: 'Hex Sigil',    cost: 1, type: 'skill',  weak: 2, all: true, text: 'Apply 2 Weak to ALL enemies.', up: { weak: 1 } },
  leech:       { name: 'Leech Bite',   cost: 1, type: 'attack', dmg: 4, heal: 4, text: 'Deal 4 damage. Heal 4 HP.', up: { dmg: 2, heal: 2 } },
  double:      { name: 'Twin Cut',     cost: 1, type: 'attack', dmg: 4, hits: 2, text: 'Deal 4 damage twice.', up: { dmg: 2 } },
  focus:       { name: 'Focus Mind',   cost: 0, type: 'skill',  draw: 2, text: 'Draw 2 cards.', up: { draw: 1 } },
  shatter:     { name: 'Shatter',      cost: 2, type: 'attack', dmg: 9, vuln: 1, text: 'Deal 9 damage. Apply 1 Vulnerable.', up: { dmg: 4 } },
  bulwark:     { name: 'Bulwark',      cost: 1, type: 'skill',  blk: 6, str: 1, text: 'Gain 6 Block and 1 Strength.', up: { blk: 3 } },
};

export const STARTER_DECK = [
  'strike', 'strike', 'strike', 'strike', 'strike',
  'defend', 'defend', 'defend', 'defend',
  'heavy',
];

export const REWARD_POOL = [
  'heavy', 'ember', 'cinder', 'flame', 'guard', 'stance', 'rally',
  'weaken', 'leech', 'double', 'focus', 'shatter', 'bulwark', 'jab',
];

export function cardStats(card) {
  const def = CARD_DEFS[card.id];
  const s = { ...def, id: card.id, name: def.name + (card.upgraded ? '+' : '') };
  if (card.upgraded && def.up) {
    for (const k of Object.keys(def.up)) s[k] = (s[k] || 0) + def.up[k];
  }
  return s;
}

export function cardText(card) {
  const s = cardStats(card);
  const parts = [];
  if (s.dmg) parts.push(`Deal ${s.dmg} damage${s.hits ? ' ' + s.hits + 'x' : ''}${s.all ? ' to ALL enemies' : ''}.`);
  if (s.blk) parts.push(`Gain ${s.blk} Block.`);
  if (s.draw) parts.push(`Draw ${s.draw} card${s.draw > 1 ? 's' : ''}.`);
  if (s.str) parts.push(`Gain ${s.str} Strength.`);
  if (s.weak) parts.push(`Apply ${s.weak} Weak${s.all ? ' to ALL enemies' : ''}.`);
  if (s.vuln) parts.push(`Apply ${s.vuln} Vulnerable.`);
  if (s.burn) parts.push(`Apply ${s.burn} Burn.`);
  if (s.heal) parts.push(`Heal ${s.heal} HP.`);
  return parts.join(' ');
}

export function makeCard(id) { return { id, upgraded: false }; }
export function upgradeCard(card) { card.upgraded = true; return card; }
