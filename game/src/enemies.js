// enemies.js — original enemy roster and their telegraphed intents.
// An intent is chosen at the start of the player's turn and shown before the enemy acts:
//   attack {n} — deal n damage   |   block {n} — gain n Block
//   buff — gain Strength         |   debuff — apply Weak to the player
export const ENEMY_DEFS = {
  imp: {
    name: 'Cinder Imp', rune: 'IMP', color: '#e2583e', hp: [24, 30],
    moves: [
      { kind: 'attack', n: 7, w: 3 },
      { kind: 'attack', n: 5, w: 2 },
      { kind: 'buff', w: 1 },
    ],
  },
  wolf: {
    name: 'Thorn Wolf', rune: 'WLF', color: '#7fae5a', hp: [30, 38],
    moves: [
      { kind: 'attack', n: 9, w: 3 },
      { kind: 'attack', n: 6, w: 2 },
      { kind: 'debuff', w: 1 },
    ],
  },
  bat: {
    name: 'Gloom Bat', rune: 'BAT', color: '#8a6fd6', hp: [20, 26],
    moves: [
      { kind: 'attack', n: 5, w: 3 },
      { kind: 'attack', n: 8, w: 2 },
      { kind: 'block', n: 8, w: 1 },
    ],
  },
  golem: {
    name: 'Stone Golem', rune: 'GLM', color: '#9a8f7a', hp: [42, 50],
    moves: [
      { kind: 'attack', n: 11, w: 2 },
      { kind: 'block', n: 12, w: 2 },
      { kind: 'buff', w: 1 },
    ],
  },
  wisp: {
    name: 'Ash Wisp', rune: 'WSP', color: '#5aa7c7', hp: [18, 24],
    moves: [
      { kind: 'attack', n: 6, w: 3 },
      { kind: 'debuff', w: 2 },
      { kind: 'block', n: 6, w: 1 },
    ],
  },
  knight: {
    name: 'Hollow Knight', rune: 'KNT', color: '#c7a23a', hp: [52, 58],
    moves: [
      { kind: 'attack', n: 12, w: 3 },
      { kind: 'attack', n: 8, w: 2 },
      { kind: 'buff', w: 1 },
      { kind: 'block', n: 10, w: 1 },
    ],
  },
  boss: {
    name: 'The Hollow King', rune: 'KNG', color: '#b03060', hp: [86, 86],
    moves: [
      { kind: 'attack', n: 14, w: 3 },
      { kind: 'attack', n: 9, w: 2 },
      { kind: 'debuff', w: 2 },
      { kind: 'buff', w: 1 },
      { kind: 'block', n: 14, w: 1 },
    ],
  },
};

export const ENCOUNTERS = {
  early: [['imp'], ['wolf'], ['bat'], ['imp', 'wisp'], ['bat', 'wolf']],
  mid: [['golem'], ['wolf', 'imp'], ['bat', 'bat', 'wisp'], ['golem', 'wisp']],
  elite: [['knight'], ['golem', 'imp']],
  boss: [['boss']],
};

export function spawnEnemy(rng, id, floor) {
  const def = ENEMY_DEFS[id];
  const hp = def.hp[0] + Math.floor(rng() * (def.hp[1] - def.hp[0] + 1)) + Math.floor(floor / 2);
  return {
    id, name: def.name, rune: def.rune, color: def.color,
    hp, maxHp: hp, block: 0, str: 0, weak: 0, vuln: 0, burn: 0,
    intent: null, dead: false,
  };
}

export function pickIntent(rng, enemy) {
  const def = ENEMY_DEFS[enemy.id];
  let total = 0;
  for (const m of def.moves) total += m.w;
  let roll = rng() * total;
  for (const m of def.moves) {
    roll -= m.w;
    if (roll <= 0) {
      enemy.intent = { kind: m.kind, n: m.n || 0 };
      return enemy.intent;
    }
  }
  enemy.intent = { kind: 'attack', n: 6 };
  return enemy.intent;
}

export function intentLabel(intent, enemy) {
  if (!intent) return '';
  const str = enemy.str || 0;
  if (intent.kind === 'attack') return `⚔ ${Math.max(0, intent.n + str)}`;
  if (intent.kind === 'block') return `🛡 ${intent.n}`;
  if (intent.kind === 'buff') return '✦ +2 STR';
  if (intent.kind === 'debuff') return '☠ WEAK';
  return '';
}
