// combat.js — turn-based card combat: draw, play, end turn, enemy phase, statuses.
// Statuses: strength (adds to attacks), weak (attacks deal 25% less), vulnerable
// (takes 50% more), burn (takes damage at the start of its turn), block (absorbs damage).
import { cardStats } from './cards.js';
import { spawnEnemy, pickIntent, ENCOUNTERS } from './enemies.js';
import { shuffle, pick } from './random.js';
import { hasRelic, heal, log, rewardChoices } from './state.js';
import { sfx } from './audio.js';

export function maxEnergy(run) { return 3; }

export function startCombat(run, kind) {
  const floor = run.floor + 1;
  let table = ENCOUNTERS.early;
  if (kind === 'boss') table = ENCOUNTERS.boss;
  else if (kind === 'elite') table = ENCOUNTERS.elite;
  else if (floor >= 5) table = ENCOUNTERS.mid;
  const ids = pick(run.rng, table);
  const c = {
    kind,
    enemies: ids.map((id) => spawnEnemy(run.rng, id, floor)),
    drawPile: shuffle(run.rng, run.deck.slice()),
    discardPile: [],
    hand: [],
    energy: maxEnergy(run),
    turn: 0,
    block: 0,
    str: 0, weak: 0, vuln: 0,
    over: false,
    busy: false,
  };
  run.combat = c;
  run.screen = 'combat';
  beginTurn(run);
  if (hasRelic(run, 'guard-charm')) c.block = 8;
  if (hasRelic(run, 'sharpened')) c.str = 1;
  return c;
}

export function beginTurn(run) {
  const c = run.combat;
  c.turn++;
  run.stats.turns++;
  c.energy = maxEnergy(run) + (c.turn === 1 && hasRelic(run, 'ember-core') ? 1 : 0);
  // Burn ticks on enemies at the start of the player's turn.
  for (const e of c.enemies) {
    if (!e.dead && e.burn > 0) {
      const dmg = e.burn;
      damageEnemy(run, e, dmg, true);
      e.burn = Math.max(0, e.burn - 1);
    }
  }
  for (const e of c.enemies) if (!e.dead) pickIntent(run.rng, e);
  drawCards(run, 5);
  c.block = 0;
  if (c.weak > 0) c.weak--;
  if (c.vuln > 0) c.vuln--;
}

export function drawCards(run, n) {
  const c = run.combat;
  for (let i = 0; i < n; i++) {
    if (c.drawPile.length === 0) {
      if (c.discardPile.length === 0) break;
      c.drawPile = shuffle(run.rng, c.discardPile);
      c.discardPile = [];
    }
    c.hand.push(c.drawPile.pop());
  }
}

export function playerAttackMult(run) {
  const c = run.combat;
  let m = 1;
  if (c.weak > 0) m *= 0.75;
  return m;
}

export function dealDamageToEnemy(run, e, raw, isBurn) {
  let dmg = raw;
  if (!isBurn) dmg = Math.floor((dmg + run.combat.str) * playerAttackMult(run));
  if (!isBurn && e.vuln > 0) dmg = Math.floor(dmg * 1.5);
  dmg = Math.max(0, dmg);
  let absorbed = Math.min(e.block, dmg);
  e.block -= absorbed;
  dmg -= absorbed;
  e.hp -= dmg;
  run.stats.damageDealt += dmg;
  if (e.hp <= 0) { e.hp = 0; e.dead = true; run.stats.kills++; log(run, `${e.name} falls!`); }
  return { dealt: dmg, absorbed };
}

export function damageEnemy(run, e, raw, isBurn) {
  return dealDamageToEnemy(run, e, raw, isBurn);
}

export function damagePlayer(run, raw) {
  const c = run.combat;
  let dmg = raw;
  if (c.vuln > 0) dmg = Math.floor(dmg * 1.5);
  let absorbed = Math.min(c.block, dmg);
  c.block -= absorbed;
  dmg -= absorbed;
  run.hp -= dmg;
  if (run.hp <= 0) run.hp = 0;
  return { dealt: dmg, absorbed };
}

// Play hand[i] against enemy targetIdx (ignored for all-enemy / self cards).
// Returns a result object the renderer uses for floating numbers and shake.
export function playCard(run, handIdx, targetIdx) {
  const c = run.combat;
  if (!c || c.over || c.busy) return null;
  const card = c.hand[handIdx];
  if (!card) return null;
  const s = cardStats(card);
  if (s.cost > c.energy) return { error: 'Not enough energy' };
  let target = c.enemies[targetIdx];
  if (!s.all && (!target || target.dead)) {
    target = c.enemies.find((e) => !e.dead);
    if (!target) return null;
  }
  c.energy -= s.cost;
  c.hand.splice(handIdx, 1);
  c.discardPile.push(card);
  run.stats.cardsPlayed++;
  const res = { card: s, hits: [] };
  if (s.dmg) {
    const hits = s.hits || 1;
    for (let h = 0; h < hits; h++) {
      if (s.all) {
        for (const e of c.enemies) if (!e.dead) res.hits.push({ enemy: e, ...damageEnemy(run, e, s.dmg, false) });
      } else {
        res.hits.push({ enemy: target, ...damageEnemy(run, target, s.dmg, false) });
      }
    }
    sfx.hit();
    if (s.dmg >= 10) sfx.bigHit();
  }
  if (s.blk) { c.block += s.blk; sfx.block(); }
  if (s.draw) drawCards(run, s.draw);
  if (s.str) c.str += s.str;
  if (s.weak) {
    const list = s.all ? c.enemies.filter((e) => !e.dead) : [target];
    for (const e of list) e.weak += s.weak;
  }
  if (s.vuln) target.vuln = (target.vuln || 0) + s.vuln;
  if (s.burn) target.burn = (target.burn || 0) + s.burn;
  if (s.heal) heal(run, s.heal);
  sfx.play();
  checkCombatEnd(run);
  return res;
}

export function checkCombatEnd(run) {
  const c = run.combat;
  if (!c) return;
  if (c.enemies.every((e) => e.dead)) {
    c.over = true;
    const gold = 18 + Math.floor(run.rng() * 14) + (c.kind === 'elite' ? 25 : 0) + (c.kind === 'boss' ? 40 : 0);
    run.gold += gold;
    if (hasRelic(run, 'blood-sigil')) heal(run, 5);
    run.reward = { gold, kind: c.kind, choices: rewardChoices(run, 3), relic: null };
    if (c.kind === 'boss') {
      endRun(run, 'victory');
      return;
    }
    if (c.kind === 'elite') {
      const pool = ['ember-core', 'sharpened', 'blood-sigil', 'guard-charm', 'flame-heart', 'coin-purse']
        .filter((id) => !hasRelic(run, id));
      if (pool.length) run.reward.relic = pick(run.rng, pool);
    }
    run.screen = 'reward';
    sfx.win();
  } else if (run.hp <= 0) {
    c.over = true;
    endRun(run, 'defeat');
  }
}

export function endRun(run, result) {
  run.result = result;
  run.screen = 'over';
  if (result === 'victory') sfx.win(); else sfx.lose();
}

// Enemy phase: each living enemy acts on its shown intent, one at a time.
// `onStep` is called after every enemy acts so the renderer can animate it.
export function enemyPhase(run, onStep, onDone) {
  const c = run.combat;
  if (!c || c.over) { onDone && onDone(); return; }
  c.busy = true;
  const alive = c.enemies.filter((e) => !e.dead);
  let i = 0;
  const step = () => {
    if (run.hp <= 0 || c.enemies.every((e) => e.dead)) {
      c.busy = false;
      checkCombatEnd(run);
      onDone && onDone();
      return;
    }
    if (i >= alive.length) {
      c.busy = false;
      // End of turn: discard hand, then start the next turn.
      c.discardPile.push(...c.hand);
      c.hand = [];
      beginTurn(run);
      onDone && onDone();
      return;
    }
    const e = alive[i++];
    if (e.dead) { step(); return; }
    const it = e.intent || { kind: 'attack', n: 6 };
    let info = null;
    if (it.kind === 'attack') {
      let dmg = it.n + e.str;
      if (e.weak > 0) dmg = Math.floor(dmg * 0.75);
      info = { enemy: e, ...damagePlayer(run, dmg) };
      sfx.hit();
    } else if (it.kind === 'block') {
      e.block += it.n;
      info = { enemy: e, block: it.n };
      sfx.block();
    } else if (it.kind === 'buff') {
      e.str += 2;
      info = { enemy: e, buff: 2 };
    } else if (it.kind === 'debuff') {
      run.combat.vuln += 0; // vulnerable is applied to the player below
      c.weak = (c.weak || 0) + 1;
      info = { enemy: e, debuff: true };
    }
    if (e.weak > 0) e.weak--;
    onStep && onStep(info);
    if (run.hp <= 0) {
      c.busy = false;
      checkCombatEnd(run);
      onDone && onDone();
      return;
    }
    setTimeout(step, 420);
  };
  step();
}
