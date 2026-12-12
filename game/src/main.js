// main.js — boots Ember Sigil: screens, clicks, keyboard, shops, rests, events,
// deterministic ?seed= and ?shot= modes for reproducible screenshots.
import { newRun, addRelic, heal, log, RELIC_IDS, RELICS } from './state.js';
import { startCombat, playCard, enemyPhase, checkCombatEnd } from './combat.js';
import { renderAll, floatText, shake } from './render.js';
import { advanceMap, currentRowNodes } from './map.js';
import { makeCard, upgradeCard, REWARD_POOL, CARD_DEFS } from './cards.js';
import { shuffle, pick } from './random.js';
import { sfx, toggleMute, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '1', 10) || 1;
const shot = params.get('shot') || '';

let run = newRun(seed);
const ui = { selected: null, deckModal: null };

function render() { renderAll(run, ui); }

function enemyEl(i) { return document.querySelector(`.enemy[data-idx="${i}"]`); }

// ---- node entry ----
function enterNode(node) {
  node.done = true;
  run.node = node;
  run.floor = node.row;
  sfx.click();
  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
    startCombat(run, node.type);
  } else if (node.type === 'shop') {
    const cards = shuffle(run.rng, REWARD_POOL).slice(0, 3).map((id) => ({
      card: makeCard(id), price: 45 + (CARD_DEFS[id].cost * 10) + Math.floor(run.rng() * 15), sold: false,
    }));
    const relicPool = RELIC_IDS.filter((id) => !run.relics.includes(id));
    run.shop = {
      cards,
      relic: { id: relicPool.length ? pick(run.rng, relicPool) : 'coin-purse', price: 150, sold: false },
      removeUsed: false,
    };
    run.screen = 'shop';
  } else if (node.type === 'rest') {
    run.screen = 'rest';
  } else if (node.type === 'event') {
    run.event = rollEvent(run);
    run.screen = 'event';
  }
  render();
}

function rollEvent(run) {
  const events = [
    {
      title: 'The Wandering Smith', text: 'A smith by the road offers to temper your sigil — for a price, or a little of your blood.',
      choices: [
        { label: 'Pay ◈ 50 gold', hint: 'Gain a random relic', apply() {
          if (run.gold < 50) return 'You cannot afford it. The smith shrugs and walks on.';
          run.gold -= 50;
          const pool = RELIC_IDS.filter((id) => !run.relics.includes(id));
          if (!pool.length) return 'The smith has nothing new for you.';
          const id = pick(run.rng, pool);
          addRelic(run, id);
          return `The smith works the metal. You gain ${RELICS[id].name}!`;
        } },
        { label: 'Offer blood (−6 HP)', hint: 'Heal is not the price — power is', apply() {
          run.hp = Math.max(1, run.hp - 6);
          const pool = REWARD_POOL.filter((id) => !run.deck.some((c) => c.id === id));
          const id = pool.length ? pick(run.rng, pool) : 'heavy';
          run.deck.push(makeCard(id));
          return `Blood on the anvil. You gain the card ${CARD_DEFS[id].name}.`;
        } },
      ],
    },
    {
      title: 'Ember Shrine', text: 'A small shrine glows in the dark. Kneel, and the embers answer.',
      choices: [
        { label: 'Pray', hint: 'Heal 12 HP', apply() { heal(run, 12); sfx.heal(); return 'Warmth spreads through you. Healed 12 HP.'; } },
        { label: 'Take the offering', hint: 'Gain ◈ 60 gold', apply() { run.gold += 60; sfx.coin(); return 'You pocket the shrine’s gold. The embers dim, unimpressed.'; } },
      ],
    },
    {
      title: 'A Stranded Merchant', text: 'A merchant’s cart has lost a wheel. She offers a trade for a quick repair.',
      choices: [
        { label: 'Help her', hint: 'Gain a random card', apply() {
          const id = pick(run.rng, REWARD_POOL);
          run.deck.push(makeCard(id));
          return `She thanks you and presses a card into your hand: ${CARD_DEFS[id].name}.`;
        } },
        { label: 'Demand payment', hint: 'Gain ◈ 40 gold, lose 4 HP', apply() {
          run.gold += 40; run.hp = Math.max(1, run.hp - 4);
          return 'She pays, glaring. You gain 40 gold and a bruise (−4 HP).';
        } },
      ],
    },
  ];
  return pick(run.rng, events);
}

function continueToMap() {
  if (run.node && run.node.type !== 'boss') advanceMap(run);
  run.screen = 'map';
  ui.selected = null;
  ui.deckModal = null;
  render();
}

// ---- combat actions ----
function tryPlayCard(handIdx) {
  const c = run.combat;
  if (!c || c.busy || c.over) return;
  const card = c.hand[handIdx];
  if (!card) return;
  const s = CARD_DEFS[card.id];
  const needsTarget = !!s.dmg && !s.all;
  const alive = c.enemies.filter((e) => !e.dead);
  if (needsTarget && alive.length > 1 && ui.selected !== handIdx) {
    ui.selected = handIdx;
    render();
    return;
  }
  const targetIdx = needsTarget ? c.enemies.indexOf(alive[0]) : 0;
  const res = playCard(run, handIdx, targetIdx);
  ui.selected = null;
  if (!res) { render(); return; }
  if (res.error) { log(run, res.error); render(); return; }
  render();
  for (const h of res.hits) {
    const el = enemyEl(c.enemies.indexOf(h.enemy));
    if (h.dealt > 0) floatText(`-${h.dealt}`, el, 'dmg');
    else if (h.absorbed > 0) floatText('Blocked', el, 'blk');
    if (h.dealt >= 10) shake();
  }
  if (run.screen === 'combat') render();
  else render(); // reward / victory screen
}

function endTurn() {
  const c = run.combat;
  if (!c || c.busy || c.over) return;
  sfx.endTurn();
  c.busy = true;
  render();
  enemyPhase(run, (info) => {
    render();
    const heroBar = document.querySelector('.hpbar.hero');
    if (info && info.enemy) {
      const el = enemyEl(run.combat.enemies.indexOf(info.enemy));
      if (info.dealt > 0) { floatText(`-${info.dealt}`, heroBar, 'dmg'); shake(); }
      else if (info.block) floatText(`+${info.block} Block`, el, 'blk');
      else if (info.buff) floatText('+2 STR', el, 'str');
      else if (info.debuff) floatText('WEAK', heroBar, 'weak');
    }
  }, () => { render(); });
}

// ---- clicks ----
document.getElementById('app').addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  const idx = el.dataset.idx !== undefined ? parseInt(el.dataset.idx, 10) : null;

  if (action === 'start-run') {
    run.screen = 'map';
    sfx.play();
    render();
  } else if (action === 'enter-node') {
    const node = currentRowNodes(run.map).find((n) => n.id === el.dataset.id);
    if (node && node.current) enterNode(node);
  } else if (action === 'select-card') {
    const c = run.combat;
    if (!c || c.busy) return;
    const card = c.hand[idx];
    const s = CARD_DEFS[card.id];
    if (s.cost > c.energy) { log(run, 'Not enough energy'); render(); return; }
    if (!s.dmg || s.all) { tryPlayCard(idx); return; }
    tryPlayCard(idx);
  } else if (action === 'target-enemy') {
    if (ui.selected !== null && run.combat && !run.combat.busy) {
      const handIdx = ui.selected;
      ui.selected = null;
      const res = playCard(run, handIdx, idx);
      if (res && !res.error) {
        render();
        for (const h of res.hits) {
          const eEl = enemyEl(run.combat.enemies.indexOf(h.enemy));
          if (h.dealt > 0) floatText(`-${h.dealt}`, eEl, 'dmg');
          if (h.dealt >= 10) shake();
        }
        render();
      } else render();
    }
  } else if (action === 'end-turn') {
    endTurn();
  } else if (action === 'view-deck') {
    ui.deckModal = 'view';
    render();
  } else if (action === 'view-discard') {
    ui.deckModal = 'discard';
    render();
  } else if (action === 'close-modal' || action === 'noop') {
    ui.deckModal = null;
    render();
  } else if (action === 'toggle-mute') {
    run.muted = toggleMute();
    render();
  } else if (action === 'take-card') {
    const card = run.reward.choices[idx];
    if (card) {
      run.deck.push(makeCard(card.id));
      if (run.reward.relic) addRelic(run, run.reward.relic);
      run.reward.choices = null;
      sfx.coin();
      continueToMap();
    }
  } else if (action === 'skip-reward') {
    if (run.reward.relic) addRelic(run, run.reward.relic);
    continueToMap();
  } else if (action === 'continue-map') {
    continueToMap();
  } else if (action === 'buy-card') {
    const item = run.shop.cards[idx];
    if (item && !item.sold && run.gold >= item.price) {
      run.gold -= item.price;
      item.sold = true;
      run.deck.push(makeCard(item.card.id));
      sfx.coin();
      render();
    }
  } else if (action === 'buy-relic') {
    const r = run.shop.relic;
    if (!r.sold && run.gold >= r.price) {
      run.gold -= r.price;
      r.sold = true;
      addRelic(run, r.id);
      sfx.coin();
      render();
    }
  } else if (action === 'remove-card') {
    if (!run.shop.removeUsed && run.gold >= 75) ui.deckModal = 'remove';
    render();
  } else if (action === 'remove-pick') {
    if (run.gold >= 75) {
      run.gold -= 75;
      run.deck.splice(idx, 1);
      run.shop.removeUsed = true;
      ui.deckModal = null;
      sfx.coin();
      render();
    }
  } else if (action === 'leave-shop') {
    continueToMap();
  } else if (action === 'rest-heal') {
    heal(run, Math.round(run.maxHp * 0.3));
    sfx.heal();
    continueToMap();
  } else if (action === 'rest-upgrade') {
    ui.deckModal = 'upgrade';
    render();
  } else if (action === 'upgrade-pick') {
    upgradeCard(run.deck[idx]);
    ui.deckModal = null;
    sfx.play();
    continueToMap();
  } else if (action === 'leave-rest') {
    continueToMap();
  } else if (action === 'event-choice') {
    const ch = run.event.choices[idx];
    if (ch && !run.event.result) {
      run.event.result = ch.apply();
      render();
    }
  } else if (action === 'restart') {
    run = newRun(seed);
    ui.selected = null;
    ui.deckModal = null;
    run.screen = 'map';
    render();
  } else if (action === 'to-title') {
    run = newRun(seed);
    ui.selected = null;
    ui.deckModal = null;
    render();
  }
});

// ---- keyboard ----
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') {
    if (ui.deckModal) { ui.deckModal = null; ui.selected = null; render(); }
    return;
  }
  if (run.screen === 'combat' && run.combat && !run.combat.busy) {
    if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); endTurn(); return; }
    const n = parseInt(ev.key, 10);
    if (n >= 1 && n <= 9) tryPlayCard(n - 1);
  }
});

// ---- deterministic shot modes for screenshots ----
function applyShot() {
  if (shot === 'start') {
    run.screen = 'title';
  } else if (shot === 'map') {
    run.screen = 'map';
  } else if (shot === 'play') {
    run.screen = 'map';
    const node = currentRowNodes(run.map)[0];
    enterNode(node);
    // Pre-play one card so the hand shows combat in motion, then re-deal state stays.
    const c = run.combat;
    if (c && c.hand.length) {
      const i = c.hand.findIndex((card) => CARD_DEFS[card.id].type === 'attack');
      if (i >= 0) {
        const res = playCard(run, i, 0);
        if (res && res.hits.length) {
          const e = res.hits[0].enemy;
          log(run, `${e.name} takes ${res.hits[0].dealt} damage.`);
        }
      }
    }
  } else if (shot === 'end') {
    run.floor = 8;
    run.stats = { kills: 14, cardsPlayed: 87, damageDealt: 642, turns: 31 };
    run.deck.push(makeCard('ember'), makeCard('guard'), makeCard('rally'));
    addRelic(run, 'ember-core');
    addRelic(run, 'blood-sigil');
    run.result = 'victory';
    run.screen = 'over';
  }
  render();
}

applyShot();
