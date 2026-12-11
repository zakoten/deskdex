// Unit tests for the battle engine in web/battle.js. Run with:  node --test tests/
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Bt = require('../web/battle.js');

// A tiny move table with the effects the engine understands.
const MOVES = {
  1: { t: 1, c: 0, p: 40, a: 100, pp: 35, pr: 0 },                                  // Tackle
  2: { t: 11, c: 1, p: 40, a: 100, pp: 25, pr: 0 },                                 // Water Gun
  3: { t: 1, c: 0, p: 40, a: 100, pp: 30, pr: 1 },                                  // Quick Attack
  4: { t: 13, c: 2, p: 0, a: 100, pp: 20, pr: 0, fx: [['st', 'par', 100, 0]] },     // Thunder Wave
  5: { t: 1, c: 2, p: 0, a: 0, pp: 20, pr: 0, fx: [['stat', [[1, 2]], 100, 1]] },   // Swords Dance
  6: { t: 1, c: 0, p: 90, a: 100, pp: 20, pr: 0, fx: [['rec', 25]] },               // Take Down
  7: { t: 12, c: 1, p: 75, a: 100, pp: 10, pr: 0, fx: [['abs', 50]] },              // Giga Drain
  8: { t: 1, c: 2, p: 0, a: 0, pp: 5, pr: 0, fx: [['heal', 2]] },                   // Recover
  9: { t: 1, c: 0, p: 15, a: 100, pp: 10, pr: 0, h: [2, 5] },                       // Double Slap
  10: { t: 5, c: 0, p: 100, a: 100, pp: 10, pr: 0 },                                // Earthquake
  11: { t: 10, c: 2, p: 0, a: 100, pp: 15, pr: 0, fx: [['st', 'brn', 100, 0]] },    // Will-O-Wisp
  12: { t: 10, c: 1, p: 90, a: 100, pp: 15, pr: 0, fx: [['st', 'brn', 10, 0]] },    // Flamethrower
  13: { t: 14, c: 2, p: 0, a: 60, pp: 20, pr: 0, fx: [['st', 'slp', 100, 0]] },     // Hypnosis
  14: { t: 1, c: 1, p: 150, a: 90, pp: 5, pr: 0, fx: [['rch']] },                   // Hyper Beam
  15: { t: 1, c: 2, p: 0, a: 100, pp: 40, pr: 0, fx: [['stat', [[2, -2]], 100, 0]] }, // Screech
  16: { t: 1, c: 0, p: 40, a: 100, pp: 35, pr: 0, fx: [['st', 'flc', 100, 0]] },     // Flinch hit
};
const B = Bt.create(MOVES);

// A random source that returns the given values in order (then repeats the last one).
const seq = (...v) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };
// 0.5 for the accuracy roll, 0.9 = no critical hit, 0.999 = top damage roll
const HIT = [0.5, 0.9, 0.999];

// A Pokémon with chosen stats so the arithmetic is easy to follow.
function mon(over) {
  const m = B.makeMon(Object.assign({ id: 1, lv: 50, base: [80, 80, 80, 80, 80, 80], types: [1], moves: [1] }, over && over.spec));
  Object.assign(m.st, over && over.st);
  if (over && over.hp) { m.hp = m.max = over.hp; }
  return m;
}
const ev = (r, e) => r.events.filter((x) => x.e === e);

test('stats follow the main games formula (Garchomp Lv. 50, perfect IVs, no EVs, neutral nature)', () => {
  assert.deepEqual(Bt.calcStats([108, 130, 95, 80, 85, 102], 50), { hp: 183, atk: 150, def: 115, spa: 100, spd: 105, spe: 122 });
  assert.equal(Bt.calcStats([1, 1, 1, 1, 1, 1], 1).hp, 11);
});

test('default moves are the last four learned, one of each; Tackle when none', () => {
  const learn = [[1, 33], [1, 45], [4, 10], [8, 11], [12, 12], [16, 13], [16, 33]];
  assert.deepEqual(Bt.defaultMoves(learn, 10), [33, 45, 10, 11]);
  assert.deepEqual(Bt.defaultMoves(learn, 40), [11, 12, 13, 33]);
  assert.deepEqual(Bt.defaultMoves([], 30), [33]);
  assert.deepEqual(Bt.learnable(learn, 10), [33, 45, 10, 11]);
});

test('damage formula: level, power, attack and defence, STAB and the damage roll', () => {
  // Lv. 50 attacker, Attack 150 vs Defence 100, power 90 (Take Down), same type: (22*90*150/100)/50+2 = 61, x1.5 STAB
  const you = mon({ spec: { types: [1], moves: [6] }, st: { atk: 150, spe: 90 } });
  const foe = mon({ spec: { types: [2], moves: [1] }, st: { def: 100, spe: 10 }, hp: 999 });
  const st = B.start([you], [foe], { smart: true });
  const r = B.act(st, { kind: 'move', slot: 0 }, seq(...HIT, ...HIT));
  const hit = ev(r, 'hit')[0];
  assert.equal(hit.dmg, 91);                       // floor(61 * 1.5 * 1.0)
  assert.equal(hit.eff, 1);
  assert.equal(r.st.foe[0].hp, 999 - 91);
  const low = B.act(st, { kind: 'move', slot: 0 }, seq(0.5, 0.9, 0));   // lowest roll is 85%
  assert.equal(ev(low, 'hit')[0].dmg, 77);         // floor(61 * 1.5 * 0.85)
});

test('type effectiveness: super effective, resisted and immune', () => {
  const run = (moveId, defTypes) => {
    const you = mon({ spec: { types: [3], moves: [moveId] }, st: { spe: 90 } });
    const foe = mon({ spec: { types: defTypes, moves: [1] }, st: { spe: 10 }, hp: 999 });
    return B.act(B.start([you], [foe], { smart: true }), { kind: 'move', slot: 0 }, seq(...HIT, ...HIT));
  };
  assert.equal(ev(run(2, [10]), 'hit')[0].eff, 2);       // Water vs Fire
  assert.equal(ev(run(2, [12]), 'hit')[0].eff, 0.5);     // Water vs Grass
  const r = run(10, [3]);                                 // Ground vs Flying
  assert.equal(ev(r, 'immune').length, 1);
  assert.equal(ev(r, 'hit').filter((h) => h.side === 'foe').length, 0);
  assert.ok(ev(run(2, [11]), 'hit')[0].dmg < ev(run(2, [10]), 'hit')[0].dmg);
});

test('turn order: priority first, then speed', () => {
  const run = (youSpe, foeSpe, youMove) => {
    const you = mon({ spec: { moves: [youMove] }, st: { spe: youSpe } });
    const foe = mon({ spec: { moves: [1] }, st: { spe: foeSpe }, hp: 999 });
    const r = B.act(B.start([you], [foe], { smart: true }), { kind: 'move', slot: 0 }, seq(...HIT, ...HIT, ...HIT));
    return ev(r, 'move').map((x) => x.side);
  };
  assert.deepEqual(run(100, 50, 1), ['you', 'foe']);
  assert.deepEqual(run(50, 100, 1), ['foe', 'you']);
  assert.deepEqual(run(50, 100, 3), ['you', 'foe']);      // Quick Attack goes first
});

test('stat stages: Swords Dance doubles Attack, Screech halves the target Defence', () => {
  const you = mon({ spec: { moves: [5, 1] }, st: { spe: 90 } });
  const foe = mon({ spec: { moves: [1] }, st: { spe: 10 }, hp: 999 });
  let st = B.start([you], [foe], { smart: true });
  const base = ev(B.act(st, { kind: 'move', slot: 1 }, seq(...HIT, ...HIT)), 'hit')[0].dmg;
  let r = B.act(st, { kind: 'move', slot: 0 }, seq(...HIT));
  assert.equal(r.st.you[0].stages[1], 2);
  assert.deepEqual(ev(r, 'stage')[0], { e: 'stage', side: 'you', stat: 1, d: 2, wanted: 2 });
  const boosted = B.act(r.st, { kind: 'move', slot: 1 }, seq(...HIT, ...HIT));
  assert.ok(ev(boosted, 'hit').filter((h) => h.side === 'foe')[0].dmg >= base * 1.9);
  // the stage is capped at +6
  const maxed = Object.assign(B.clone(r.st), {});
  maxed.you[0].stages[1] = 6;
  r = B.act(maxed, { kind: 'move', slot: 0 }, seq(...HIT));
  assert.equal(r.st.you[0].stages[1], 6);
  assert.equal(ev(r, 'stage')[0].d, 0);
  // Screech lowers the target's Defence by two stages
  const you2 = mon({ spec: { moves: [15] }, st: { spe: 90 } });
  const r2 = B.act(B.start([you2], [mon({ hp: 999 })], { smart: true }), { kind: 'move', slot: 0 }, seq(0.5, ...HIT));
  assert.equal(r2.st.foe[0].stages[2], -2);
});

test('paralysis: halves speed and sometimes stops the move; Electric types are immune', () => {
  const you = mon({ spec: { moves: [4] }, st: { spe: 100 } });
  const foe = mon({ spec: { moves: [1] }, st: { spe: 60 }, hp: 999 });
  let r = B.act(B.start([you], [foe], { smart: true }), { kind: 'move', slot: 0 }, seq(0.5, 0.5));
  assert.equal(r.st.foe[0].status, 'par');
  // now the foe is slower than its 60 speed would suggest: 30 against 100
  const slow = mon({ spec: { moves: [1] }, st: { spe: 60 } });
  slow.status = 'par';
  const faster = mon({ spec: { moves: [1] }, st: { spe: 40 }, hp: 999 });
  const r2 = B.act(B.start([faster], [slow], { smart: true }), { kind: 'move', slot: 0 }, seq(0.9, ...HIT, ...HIT, ...HIT));
  assert.deepEqual(ev(r2, 'move').map((x) => x.side), ['you', 'foe']);   // 40 > 30
  // a paralysed Pokémon loses its turn 1 time in 4
  const par = mon({ spec: { moves: [1] }, st: { spe: 99 } }); par.status = 'par';
  const r3 = B.act(B.start([par], [mon({ st: { spe: 1 }, hp: 999 })], { smart: true }), { kind: 'move', slot: 0 }, seq(0.1, 0.5, 0.5, 0.5));
  assert.equal(ev(r3, 'skip').some((x) => x.why === 'par'), true);
  const elec = mon({ spec: { types: [13] }, hp: 999 });
  const r4 = B.act(B.start([mon({ spec: { moves: [4] }, st: { spe: 99 } })], [elec], { smart: true }), { kind: 'move', slot: 0 }, seq(0.5, 0.5));
  assert.equal(r4.st.foe[0].status, null);
});

test('burn halves physical damage and hurts 1/16 each turn; poison 1/8; Fire types cannot burn', () => {
  const plain = mon({ spec: { moves: [1] }, st: { atk: 100, spe: 99 } });
  const burnt = mon({ spec: { moves: [1] }, st: { atk: 100, spe: 99 } }); burnt.status = 'brn';
  const foe = () => mon({ spec: { moves: [1] }, st: { spe: 1 }, hp: 999 });
  const d1 = ev(B.act(B.start([plain], [foe()], { smart: true }), { kind: 'move', slot: 0 }, seq(...HIT, ...HIT)), 'hit')[0].dmg;
  const r = B.act(B.start([burnt], [foe()], { smart: true }), { kind: 'move', slot: 0 }, seq(...HIT, ...HIT));
  assert.ok(ev(r, 'hit')[0].dmg <= Math.ceil(d1 / 2) + 1);
  const res = ev(r, 'residual').find((x) => x.side === 'you');
  assert.equal(res.dmg, Math.floor(burnt.max / 16));
  const fire = mon({ spec: { types: [10], moves: [1] }, hp: 999 });
  const r2 = B.act(B.start([mon({ spec: { moves: [11] }, st: { spe: 99 } })], [fire], { smart: true }), { kind: 'move', slot: 0 }, seq(0.5, 0.5));
  assert.equal(r2.st.foe[0].status, null);
});

test('sleep lasts a few turns, then the Pokémon wakes up', () => {
  const you = mon({ spec: { moves: [13] }, st: { spe: 99 } });
  const foe = mon({ spec: { moves: [1] }, st: { spe: 1 }, hp: 999 });
  let r = B.act(B.start([you], [foe], { smart: true }), { kind: 'move', slot: 0 }, seq(0.5, 0.0, 0.5));   // 60% accuracy
  assert.equal(r.st.foe[0].status, 'slp');
  assert.ok(r.st.foe[0].sleep >= 1 && r.st.foe[0].sleep <= 3);
  assert.ok(ev(r, 'skip').some((x) => x.why === 'slp'));
  let st = r.st;
  for (let i = 0; i < 4 && st.foe[0].status === 'slp'; i++) st = B.act(st, { kind: 'move', slot: 0 }, seq(...HIT, ...HIT, ...HIT)).st;
  assert.equal(st.foe[0].status, null);
});

test('recoil, drain and healing', () => {
  const you = mon({ spec: { moves: [6, 7, 8], types: [12] }, st: { atk: 150, spa: 150, spe: 99 }, hp: 400 });
  you.hp = 200;
  const foe = mon({ spec: { moves: [1] }, st: { spe: 1, def: 100, spd: 100 }, hp: 999 });
  const st = B.start([you], [foe], { smart: true });
  let r = B.act(st, { kind: 'move', slot: 0 }, seq(...HIT, ...HIT));
  const dealt = ev(r, 'hit').find((h) => h.side === 'foe').dmg;
  assert.equal(ev(r, 'recoil')[0].dmg, Math.floor(dealt * 25 / 100));
  r = B.act(st, { kind: 'move', slot: 1 }, seq(...HIT, ...HIT));
  const dd = ev(r, 'hit').find((h) => h.side === 'foe').dmg;
  assert.equal(ev(r, 'drain')[0].n, Math.floor(dd / 2));
  r = B.act(st, { kind: 'move', slot: 2 }, seq(...HIT, ...HIT));
  assert.equal(ev(r, 'heal')[0].n, 200);                  // half of 400, capped by the missing HP
});

test('multi-hit moves strike several times, recharge costs the next turn, flinch stops the slower one', () => {
  const you = mon({ spec: { moves: [9, 14, 16] }, st: { spe: 99 } });
  const foe = mon({ spec: { moves: [1] }, st: { spe: 1 }, hp: 999 });
  const st = B.start([you], [foe], { smart: true });
  const multi = B.act(st, { kind: 'move', slot: 0 }, seq(0.5, 0.9, 0.999, 0.9, 0.999, 0.9, 0.999, 0.9, 0.999, 0.9, 0.999, 0.9, 0.999, 0.9, 0.999));
  assert.ok(ev(multi, 'hit').filter((h) => h.side === 'foe').length >= 2);
  let r = B.act(st, { kind: 'move', slot: 1 }, seq(...HIT, ...HIT));
  assert.equal(r.st.you[0].recharge, true);
  r = B.act(r.st, { kind: 'move', slot: 1 }, seq(...HIT, ...HIT));
  assert.ok(ev(r, 'skip').some((x) => x.why === 'recharge'));
  const f = B.act(st, { kind: 'move', slot: 2 }, seq(...HIT, 0.5, 0.5, ...HIT));
  assert.ok(ev(f, 'skip').some((x) => x.why === 'flinch' && x.side === 'foe'));
});

test('PP: moves run out and the Pokémon uses Struggle', () => {
  const you = mon({ spec: { moves: [8] }, st: { spe: 99 } });
  you.moves[0].pp = 0;
  const foe = mon({ spec: { moves: [1] }, st: { spe: 1 }, hp: 999 });
  assert.deepEqual(B.usable(you), []);
  const r = B.act(B.start([you], [foe], { smart: true }), { kind: 'move', slot: -1 }, seq(...HIT, ...HIT));
  assert.equal(ev(r, 'move')[0].move, Bt.STRUGGLE);
  assert.ok(ev(r, 'recoil').length === 1);
  const used = B.act(B.start([mon({ spec: { moves: [1] }, st: { spe: 99 } })], [foe], { smart: true }), { kind: 'move', slot: 0 }, seq(...HIT, ...HIT));
  assert.equal(used.st.you[0].moves[0].pp, 34);
});

test('fainting: the foe sends the next one, you must pick a replacement, the fight ends with win or lose', () => {
  const strong = () => mon({ spec: { moves: [1] }, st: { atk: 999, spe: 99 } });
  const weak = (hp) => mon({ spec: { moves: [1] }, st: { spe: 1 }, hp });
  let st = B.start([strong()], [weak(5), weak(5)], { smart: true });
  let r = B.act(st, { kind: 'move', slot: 0 }, seq(...HIT, ...HIT));
  assert.equal(r.outcome, null);
  assert.equal(r.st.fa, 1);
  assert.ok(ev(r, 'faint').length === 1 && ev(r, 'send').length === 1);
  r = B.act(r.st, { kind: 'move', slot: 0 }, seq(...HIT, ...HIT));
  assert.equal(r.outcome, 'win');
  // your side
  const frail = mon({ spec: { moves: [1] }, st: { spe: 1 }, hp: 1 });
  const bench = mon({ spec: { moves: [1] }, st: { spe: 1 }, hp: 50 });
  st = B.start([frail, bench], [strong()], { smart: true });
  r = B.act(st, { kind: 'move', slot: 0 }, seq(...HIT, ...HIT));
  assert.equal(r.outcome, null);
  assert.equal(r.st.must, true);
  assert.equal(B.act(r.st, { kind: 'move', slot: 0 }, seq(...HIT)).events.length, 0);   // must switch first
  r = B.act(r.st, { kind: 'switch', to: 1 });
  assert.equal(r.st.must, false);
  assert.equal(r.st.ya, 1);
  const lone = B.start([mon({ spec: { moves: [1] }, st: { spe: 1 }, hp: 1 })], [strong()], { smart: true });
  assert.equal(B.act(lone, { kind: 'move', slot: 0 }, seq(...HIT, ...HIT)).outcome, 'lose');
});

test('switching costs the turn (the foe attacks) and resets stat stages', () => {
  const a = mon({ spec: { moves: [5] }, st: { spe: 99 } });
  const b = mon({ spec: { moves: [1] }, st: { spe: 1 }, hp: 300 });
  const foe = mon({ spec: { moves: [1] }, st: { spe: 50 }, hp: 999 });
  let st = B.start([a, b], [foe], { smart: true });
  let r = B.act(st, { kind: 'move', slot: 0 }, seq(...HIT, ...HIT));
  assert.equal(r.st.you[0].stages[1], 2);
  r = B.act(r.st, { kind: 'switch', to: 1 }, seq(...HIT, ...HIT));
  assert.equal(r.st.ya, 1);
  assert.ok(ev(r, 'hit').some((h) => h.side === 'you'));                // the foe hit the newcomer
  r = B.act(r.st, { kind: 'switch', to: 0 }, seq(...HIT, ...HIT));
  assert.equal(r.st.you[0].stages[1], 2 - 2);                          // stages were reset when it left… and when it came back
  assert.equal(B.act(st, { kind: 'switch', to: 0 }).events.length, 0);   // cannot switch to the active one
});

test('the foe prefers moves that hurt: the AI picks the best damage', () => {
  const foe = mon({ spec: { types: [11], moves: [1, 2] }, st: { atk: 100, spa: 100, spe: 1 }, hp: 999 });
  const you = mon({ spec: { types: [10], moves: [1] }, st: { spe: 99 } });
  const st = B.start([you], [foe], { smart: true });
  assert.equal(B.aiPick(st, seq(0.5), 'foe'), 1);        // Water Gun against a Fire type
  const bait = mon({ spec: { types: [1], moves: [1, 2] }, st: { spe: 1 }, hp: 999 });
  assert.equal(B.aiPick(B.start([mon({ spec: { types: [11] } })], [bait], { smart: true }), seq(0.5), 'foe'), 0);   // Water resists Water
});

test('raid boss: its HP is multiplied', () => {
  const st = B.start([mon()], [mon(), mon()], { bossHp: 4, smart: true });
  assert.equal(st.foe[0].max, st.foe[1].max * 4);
  assert.equal(st.foe[0].hp, st.foe[0].max);
});

test('items: Hyper Potion, Ether and Revive take the turn and do what they say', () => {
  const you = [mon({ hp: 100, spec: { moves: [1, 6] } }), mon({ hp: 100 })];
  const foe = mon({ hp: 1000 });
  let st = B.start(you, [foe]);
  st.you[0].hp = 10;
  st.you[0].status = 'brn';
  st.you[0].moves[0].pp = 3;
  // Hyper Potion: full HP and no status; the foe still attacks, so the turn is spent
  let r = B.act(st, { kind: 'item', item: 'potion' }, seq(...HIT));
  assert.equal(ev(r, 'item').length, 1);
  assert.equal(ev(r, 'move').length, 1);
  assert.equal(ev(r, 'move')[0].side, 'foe');
  assert.ok(r.st.you[0].hp > 10 && r.st.you[0].status === null);
  // useless when nothing is wrong: the state does not change (the app does not spend the item)
  const full = B.start(you, [foe]);
  assert.equal(B.act(full, { kind: 'item', item: 'potion' }, seq(...HIT)).st, full);
  // Ether: every move back to its full PP
  r = B.act(st, { kind: 'item', item: 'elixir' }, seq(...HIT));
  assert.equal(r.st.you[0].moves[0].pp, MOVES[1].pp);
  assert.equal(B.act(full, { kind: 'item', item: 'elixir' }, seq(...HIT)).st, full);
  // Revive: a fainted Pokémon of the team comes back with half its HP; one that is standing is refused
  st = B.start(you, [foe]);
  st.you[1].hp = 0;
  r = B.act(st, { kind: 'item', item: 'revive', to: 1 }, seq(...HIT));
  assert.equal(r.st.you[1].hp, 50);
  assert.equal(B.act(st, { kind: 'item', item: 'revive', to: 0 }, seq(...HIT)).st, st);
  // after a faint (must) a Revive can be used without a foe turn
  st.you[0].hp = 0; st.must = true;
  r = B.act(st, { kind: 'item', item: 'revive', to: 0 }, seq(...HIT));
  assert.equal(r.st.you[0].hp, 50);
  assert.equal(ev(r, 'move').length, 0);
});

test('healAll puts a team back in shape (between the Elite Four)', () => {
  const t = [mon({ hp: 100 }), mon({ hp: 100 })];
  t[0].hp = 0; t[1].hp = 3; t[1].status = 'par'; t[1].moves[0].pp = 1;
  B.healAll(t);
  assert.deepEqual([t[0].hp, t[1].hp, t[1].status, t[1].moves[0].pp], [100, 100, null, MOVES[1].pp]);
});

test('sleep costs 1 to 3 turns: with the shortest roll the Pokémon skips one turn and wakes on the next', () => {
  const you = mon({ spec: { moves: [13] }, st: { spe: 99 } });
  const foe = mon({ spec: { moves: [1] }, st: { spe: 1 }, hp: 999 });
  let r = B.act(B.start([you], [foe], { smart: true }), { kind: 'move', slot: 0 }, seq(0.5, 0.0, 0.0));   // hits, shortest sleep
  assert.equal(r.st.foe[0].status, 'slp');
  assert.ok(ev(r, 'skip').some((x) => x.why === 'slp'), 'the first turn is lost');
  r = B.act(r.st, { kind: 'move', slot: 0 }, seq(...HIT, ...HIT, ...HIT));
  assert.equal(ev(r, 'wake').length, 1);
});

test('Struggle has no type, no STAB and costs a quarter of the max HP', () => {
  const you = mon({ spec: { types: [1], moves: [1] }, st: { atk: 100, spe: 99 }, hp: 400 });
  you.moves[0].pp = 0;
  const foe = mon({ spec: { types: [8], moves: [1] }, st: { def: 100, spe: 1 }, hp: 999 });   // a Ghost: Normal moves would do nothing
  const r = B.act(B.start([you], [foe], { smart: true }), { kind: 'move', slot: -1 }, seq(...HIT, ...HIT));
  const hit = ev(r, 'hit').find((x) => x.side === 'foe');
  assert.ok(hit && hit.dmg > 0 && hit.eff === 1, 'it hits a Ghost');
  assert.equal(ev(r, 'recoil')[0].dmg, 100);   // 400 / 4
  // (22 * 50 * 100 / 100) / 50 + 2 = 24 with no STAB; the top roll (0.999) takes off the last hundredth: 23
  assert.equal(hit.dmg, 23);
});

test('damage rounds 2 x level / 5 down: Lv. 12, power 90, equal Attack and Defence', () => {
  const you = mon({ spec: { types: [11], moves: [6], base: [80, 80, 80, 80, 80, 80] }, st: { atk: 100, spe: 99 } });
  you.lv = 12;
  const foe = mon({ spec: { types: [11], moves: [1] }, st: { def: 100, spe: 1 }, hp: 999 });
  const r = B.act(B.start([you], [foe], { smart: true }), { kind: 'move', slot: 0 }, seq(0.5, 0.9, 1));
  // (floor(24 / 5) + 2) = 6 -> floor(6 * 90 * 100 / 100 / 50) + 2 = 12
  assert.equal(ev(r, 'hit').find((x) => x.side === 'foe').dmg, 12);
});

test('Thunder Wave does not paralyse a Ground type', () => {
  const you = mon({ spec: { moves: [4] }, st: { spe: 99 } });
  const foe = mon({ spec: { types: [5], moves: [1] }, st: { spe: 1 }, hp: 999 });
  const r = B.act(B.start([you], [foe], { smart: true }), { kind: 'move', slot: 0 }, seq(...HIT, ...HIT));
  assert.equal(ev(r, 'immune').length, 1);
  assert.equal(r.st.foe[0].status, null);
});

test('accuracy stages stop at +6 and -6', () => {
  const you = mon({ spec: { moves: [1] }, st: { spe: 99 } });
  you.stages[6] = -6;
  const foe = mon({ spec: { moves: [1] }, st: { spe: 1 }, hp: 999 });
  foe.stages[7] = 6;
  // -12 would be a 20% chance (a roll of 25 misses); clamped at -6 it is 33%
  const r = B.act(B.start([you], [foe], { smart: true }), { kind: 'move', slot: 0 }, seq(0.25, 0.9, 0.999));
  assert.equal(ev(r, 'miss').filter((x) => x.side === 'you').length, 0);
});

test('healAll also clears a pending recharge', () => {
  const m = mon({});
  m.recharge = true; m.flinch = true;
  B.healAll([m]);
  assert.equal(m.recharge, false);
  assert.equal(m.flinch, false);
});
