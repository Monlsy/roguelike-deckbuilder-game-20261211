// render.js — draws every screen from the run state into the DOM.
// Clicks are handled by main.js through data-action attributes on the elements built here.
import { cardStats, cardText } from './cards.js';
import { intentLabel } from './enemies.js';
import { NODE_TYPES, currentRowNodes } from './map.js';
import { RELICS } from './state.js';
import { maxEnergy } from './combat.js';

const $ = (id) => document.getElementById(id);

export function shake() {
  const app = $('app');
  app.classList.remove('shake');
  void app.offsetWidth;
  app.classList.add('shake');
  setTimeout(() => app.classList.remove('shake'), 350);
}

export function floatText(text, anchorEl, cls) {
  if (!anchorEl) return;
  const r = anchorEl.getBoundingClientRect();
  const app = $('app').getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'float-num ' + (cls || '');
  el.textContent = text;
  el.style.left = (r.left - app.left + r.width / 2) + 'px';
  el.style.top = (r.top - app.top + 10) + 'px';
  $('app').appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function hpBar(hp, max, cls) {
  const pct = Math.max(0, Math.round((hp / max) * 100));
  return `<div class="hpbar ${cls || ''}"><div class="hpfill" style="width:${pct}%"></div><span>${hp} / ${max}</span></div>`;
}

function statusChips(obj) {
  const chips = [];
  if (obj.str) chips.push(`<span class="chip str">STR ${obj.str}</span>`);
  if (obj.weak) chips.push(`<span class="chip weak">WEAK ${obj.weak}</span>`);
  if (obj.vuln) chips.push(`<span class="chip vuln">VULN ${obj.vuln}</span>`);
  if (obj.burn) chips.push(`<span class="chip burn">BURN ${obj.burn}</span>`);
  if (obj.block) chips.push(`<span class="chip blk">BLK ${obj.block}</span>`);
  return chips.join('');
}

function cardHtml(card, idx, opts) {
  const s = cardStats(card);
  const o = opts || {};
  return `<div class="card ${s.type} ${o.selected ? 'selected' : ''} ${o.disabled ? 'dim' : ''}"
    data-action="${o.action || 'select-card'}" data-idx="${idx}" data-id="${card.id}">
    <div class="card-cost">${s.cost}</div>
    <div class="card-name">${s.name}</div>
    <div class="card-art">${s.type === 'attack' ? '⚔' : s.type === 'skill' ? '✦' : '🛡'}</div>
    <div class="card-text">${cardText(card)}</div>
    <div class="card-type">${s.type.toUpperCase()}</div>
  </div>`;
}

function topBar(run) {
  const relics = run.relics.map((id) => `<span class="relic" title="${RELICS[id].name}: ${RELICS[id].text}">${RELICS[id].icon} ${RELICS[id].name}</span>`).join('');
  return `<div class="topbar">
    <div class="tb-left"><span class="logo">🔥 EMBER SIGIL</span><span class="floor">Floor ${run.floor + 1} / 9</span></div>
    <div class="tb-mid">${hpBar(run.hp, run.maxHp, 'hero')}<span class="gold">◈ ${run.gold} gold</span></div>
    <div class="tb-right"><span class="relics">${relics || '<span class="muted">No relics yet</span>'}</span>
      <button class="btn small" data-action="view-deck">Deck (${run.deck.length})</button>
      <button class="btn small" data-action="toggle-mute">${run.muted ? '🔇 Muted' : '🔊 Sound'}</button>
    </div>
  </div>`;
}

function titleHtml(run) {
  return `<div class="screen title-screen">
    <div class="title-ember">🔥</div>
    <h1>EMBER SIGIL</h1>
    <p class="tagline">A roguelike deckbuilder. Forge your deck, climb the nine floors,<br>and break the Hollow King.</p>
    <button class="btn big" data-action="start-run">Begin the Run</button>
    <div class="howto">
      <div><b>⚔ Combat</b> — Play cards with mouse or keys 1–9. Enemies show their intent before they act.</div>
      <div><b>✦ Energy</b> — 3 energy each turn. Cards cost energy; unused energy is lost.</div>
      <div><b>🗺 Map</b> — Pick a room each floor: fight, shop, rest, or face the elite.</div>
      <div><b>Keys</b> — Space / Enter: end turn · 1–9: play card · Esc: back / close</div>
    </div>
    <p class="credit">An original game. No cards, characters or art copied from any other game.</p>
  </div>`;
}

function mapHtml(run) {
  const rows = run.map.rows.map((row, r) => {
    const nodes = row.map((n) => {
      const t = NODE_TYPES[n.type];
      const cls = n.done ? 'done' : n.current ? 'available' : 'locked';
      return `<button class="map-node ${cls}" style="--nc:${t.color}" data-action="enter-node" data-id="${n.id}" ${n.current ? '' : 'disabled'}>
        <span class="node-icon">${t.icon}</span><span class="node-label">${t.label}</span>
      </button>`;
    }).join('');
    return `<div class="map-row">${nodes}</div>`;
  }).join('');
  return `<div class="screen map-screen">
    ${topBar(run)}
    <h2>Choose your path <span class="muted">— floor ${run.floor + 1} of 9</span></h2>
    <div class="map">${rows}</div>
    <div class="map-legend">${Object.values(NODE_TYPES).map((t) => `<span><i style="color:${t.color}">${t.icon}</i> ${t.label}</span>`).join('')}</div>
    <p class="hint">Click a glowing room to enter it. The road ends at the Boss — beat the Hollow King to win the run.</p>
  </div>`;
}

function combatHtml(run, ui) {
  const c = run.combat;
  const enemies = c.enemies.map((e, i) => {
    const intent = e.dead ? '' : `<div class="intent">${intentLabel(e.intent, e)}</div>`;
    return `<div class="enemy ${e.dead ? 'dead' : ''}" data-action="target-enemy" data-idx="${i}" style="--ec:${e.color}">
      ${intent}
      <div class="enemy-art">${e.rune}</div>
      <div class="enemy-name">${e.name}</div>
      ${hpBar(e.hp, e.maxHp)}
      <div class="chips">${statusChips(e)}</div>
    </div>`;
  }).join('');
  const hand = c.hand.map((card, i) => {
    const s = cardStats(card);
    const disabled = s.cost > c.energy || c.busy;
    return cardHtml(card, i, { selected: ui.selected === i, disabled });
  }).join('');
  return `<div class="screen combat-screen">
    ${topBar(run)}
    <div class="combat-top">
      <div class="turn-info">Turn ${c.turn} · ${c.kind === 'boss' ? '👑 BOSS' : c.kind === 'elite' ? '☠ ELITE' : 'Combat'}</div>
      <div class="player-status">${statusChips({ str: c.str, weak: c.weak, vuln: c.vuln, block: c.block })}</div>
    </div>
    <div class="enemies">${enemies}</div>
    <div class="combat-bottom">
      <div class="piles">
        <div class="pile" data-action="view-deck" title="Draw pile">Draw<br><b>${c.drawPile.length}</b></div>
        <div class="pile" data-action="view-discard" title="Discard pile">Discard<br><b>${c.discardPile.length}</b></div>
      </div>
      <div class="energy" title="Energy — refills to ${maxEnergy(run)} each turn"><span class="energy-num">${c.energy}</span><span class="energy-label">ENERGY</span></div>
      <div class="hand">${hand || '<div class="muted">No cards in hand</div>'}</div>
      <button class="btn end-turn ${c.busy ? 'dim' : ''}" data-action="end-turn">End Turn<br><span class="keyhint">Space</span></button>
    </div>
    <div class="combat-log">${run.log.map((m) => `<div>${m}</div>`).join('')}</div>
  </div>`;
}

function rewardHtml(run) {
  const r = run.reward;
  const choices = (r.choices || []).map((card, i) => cardHtml(card, i, { action: 'take-card' })).join('');
  return `<div class="screen reward-screen">
    ${topBar(run)}
    <h2>⚔ Victory!</h2>
    <p class="reward-gold">You found <b>◈ ${r.gold} gold</b>${r.relic ? ` and a relic: <b>${RELICS[r.relic].name}</b> — ${RELICS[r.relic].text}` : ''}</p>
    <h3>Choose a card to add to your deck</h3>
    <div class="hand reward-hand">${choices}</div>
    <div class="row"><button class="btn" data-action="skip-reward">Skip</button>
    <button class="btn primary" data-action="continue-map">Continue to Map</button></div>
    <p class="hint">Relics are kept automatically. Skipping keeps your deck lean.</p>
  </div>`;
}

function shopHtml(run) {
  const s = run.shop;
  const cards = s.cards.map((item, i) => {
    const owned = item.sold;
    return `<div class="shop-item">${cardHtml(item.card, i, { action: 'buy-card', disabled: owned || run.gold < item.price })}
      <button class="btn small" data-action="buy-card" data-idx="${i}" ${owned || run.gold < item.price ? 'disabled' : ''}>${owned ? 'Sold' : `Buy ◈ ${item.price}`}</button></div>`;
  }).join('');
  return `<div class="screen shop-screen">
    ${topBar(run)}
    <h2>◈ The Ember Market</h2>
    <div class="hand shop-cards">${cards}</div>
    <div class="shop-row">
      <div class="shop-item relic-item"><div class="relic-big">${RELICS[s.relic.id].icon}</div>
        <div><b>${RELICS[s.relic.id].name}</b><br><span class="muted">${RELICS[s.relic.id].text}</span></div>
        <button class="btn small" data-action="buy-relic" ${s.relic.sold || run.gold < s.relic.price ? 'disabled' : ''}>${s.relic.sold ? 'Sold' : `Buy ◈ ${s.relic.price}`}</button></div>
      <div class="shop-item"><b>Card Removal</b><br><span class="muted">Remove one card from your deck.</span>
        <button class="btn small" data-action="remove-card" ${s.removeUsed || run.gold < 75 ? 'disabled' : ''}>${s.removeUsed ? 'Used' : 'Remove ◈ 75'}</button></div>
    </div>
    <div class="row"><button class="btn primary" data-action="leave-shop">Leave Shop</button></div>
  </div>`;
}

function restHtml(run) {
  return `<div class="screen rest-screen">
    ${topBar(run)}
    <h2>✚ Campfire Rest</h2>
    <p>The embers crackle. You have one moment to breathe before the climb continues.</p>
    <div class="rest-choices">
      <button class="btn big" data-action="rest-heal">Heal ${Math.round(run.maxHp * 0.3)} HP<br><span class="muted">Restore 30% of max HP</span></button>
      <button class="btn big" data-action="rest-upgrade">Upgrade a Card<br><span class="muted">Make one card stronger</span></button>
    </div>
    <div class="row"><button class="btn" data-action="leave-rest">Leave (no rest)</button></div>
  </div>`;
}

function eventHtml(run) {
  const ev = run.event;
  return `<div class="screen event-screen">
    ${topBar(run)}
    <h2>${ev.title}</h2>
    <p class="event-text">${ev.text}</p>
    <div class="event-choices">
      ${ev.choices.map((ch, i) => `<button class="btn big" data-action="event-choice" data-idx="${i}">${ch.label}<br><span class="muted">${ch.hint}</span></button>`).join('')}
    </div>
    ${ev.result ? `<p class="event-result">${ev.result}</p><div class="row"><button class="btn primary" data-action="continue-map">Continue to Map</button></div>` : ''}
  </div>`;
}

function overHtml(run) {
  const win = run.result === 'victory';
  const s = run.stats;
  return `<div class="screen over-screen ${win ? 'win' : 'lose'}">
    <h1>${win ? '👑 VICTORY' : '💀 DEFEAT'}</h1>
    <p class="tagline">${win ? 'The Hollow King falls. The Ember Sigil burns bright — the run is yours.' : 'The ember fades. Your run ends here — but the sigil remembers.'}</p>
    <div class="summary">
      <div><b>${run.floor + 1}</b><span>Floors climbed</span></div>
      <div><b>${s.kills}</b><span>Enemies slain</span></div>
      <div><b>${s.cardsPlayed}</b><span>Cards played</span></div>
      <div><b>${s.damageDealt}</b><span>Damage dealt</span></div>
      <div><b>${run.deck.length}</b><span>Cards in deck</span></div>
      <div><b>${run.relics.length}</b><span>Relics found</span></div>
    </div>
    <div class="row"><button class="btn big primary" data-action="restart">Play Again</button>
    <button class="btn big" data-action="to-title">Title Screen</button></div>
  </div>`;
}

export function renderAll(run, ui) {
  const app = $('app');
  let html = '';
  if (run.screen === 'title') html = titleHtml(run);
  else if (run.screen === 'map') html = mapHtml(run);
  else if (run.screen === 'combat') html = combatHtml(run, ui);
  else if (run.screen === 'reward') html = rewardHtml(run);
  else if (run.screen === 'shop') html = shopHtml(run);
  else if (run.screen === 'rest') html = restHtml(run);
  else if (run.screen === 'event') html = eventHtml(run);
  else if (run.screen === 'over') html = overHtml(run);
  app.innerHTML = html;
  renderDeckModal(run, ui);
}

function renderDeckModal(run, ui) {
  const modal = $('deck-modal');
  if (!ui.deckModal) { modal.classList.add('hidden'); modal.innerHTML = ''; return; }
  const mode = ui.deckModal;
  const title = mode === 'remove' ? 'Choose a card to remove (◈ 75)' : mode === 'upgrade' ? 'Choose a card to upgrade' : mode === 'discard' ? 'Discard pile' : 'Your deck';
  const cards = (mode === 'discard' && run.combat ? run.combat.discardPile : run.deck)
    .map((card, i) => cardHtml(card, i, { action: mode === 'remove' ? 'remove-pick' : mode === 'upgrade' ? 'upgrade-pick' : 'noop', disabled: mode === 'discard' || mode === 'view' }))
    .join('');
  modal.classList.remove('hidden');
  modal.innerHTML = `<div class="modal-box"><h3>${title}</h3><div class="hand modal-hand">${cards || '<p class="muted">Empty</p>'}</div>
    <button class="btn" data-action="close-modal">Close (Esc)</button></div>`;
}
