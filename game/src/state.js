// state.js — the whole run state: hero, deck, gold, relics, map, and the live combat.
// Screens: 'title' | 'map' | 'combat' | 'reward' | 'shop' | 'rest' | 'event' | 'over'
import { makeRng, shuffle } from './random.js';
import { STARTER_DECK, makeCard, REWARD_POOL } from './cards.js';
import { buildMap } from './map.js';

export const RELICS = {
  'ember-core':    { name: 'Ember Core',    icon: '🔥', text: '+1 Energy on turn 1 of combat.' },
  'sharpened':     { name: 'Sharpened Sigil', icon: '🗡', text: 'Gain 1 Strength at combat start.' },
  'blood-sigil':   { name: 'Blood Sigil',   icon: '♥', text: 'Heal 5 HP after each combat.' },
  'coin-purse':    { name: 'Coin Purse',    icon: '◈', text: 'Gain 40 gold when picked up.' },
  'guard-charm':   { name: 'Guard Charm',   icon: '🛡', text: 'Start each combat with 8 Block.' },
  'flame-heart':   { name: 'Flame Heart',   icon: '❤', text: '+8 Max HP and heal 8 HP.' },
};
export const RELIC_IDS = Object.keys(RELICS);

export function newRun(seed) {
  const rng = makeRng(seed);
  return {
    seed,
    rng,
    screen: 'title',
    floor: 0,
    hp: 70, maxHp: 70,
    gold: 60,
    deck: STARTER_DECK.map(makeCard),
    relics: [],
    map: buildMap(rng),
    node: null,
    combat: null,
    reward: null,
    shop: null,
    event: null,
    stats: { kills: 0, cardsPlayed: 0, damageDealt: 0, turns: 0 },
    result: null, // 'victory' | 'defeat'
    log: [],
    muted: false,
  };
}

export function hasRelic(run, id) { return run.relics.includes(id); }

export function addRelic(run, id) {
  if (hasRelic(run, id)) return false;
  run.relics.push(id);
  if (id === 'coin-purse') run.gold += 40;
  if (id === 'flame-heart') { run.maxHp += 8; run.hp = Math.min(run.maxHp, run.hp + 8); }
  return true;
}

export function rewardChoices(run, count) {
  return shuffle(run.rng, REWARD_POOL).slice(0, count).map(makeCard);
}

export function heal(run, n) {
  run.hp = Math.min(run.maxHp, run.hp + n);
}

export function log(run, msg) {
  run.log.unshift(msg);
  if (run.log.length > 6) run.log.length = 6;
}
