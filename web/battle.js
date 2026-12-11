// DeskDex battle engine: moves, stats, status conditions. No DOM access, so it can be unit-tested in Node.
// The page loads it as a plain script (window.DeskDexBattle); Node loads it with require().
// Rules follow the main games (Gen 5+ damage formula, 18 types) with the basic effects only: damage, STAB, critical
// hits, accuracy, PP, priority, the five major status conditions, confusion, flinch, stat stages, recoil, drain,
// healing, multi-hit and recharge. Abilities, held items and weather are not simulated.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.DeskDexBattle = factory(root.DeskDexCore);
})(typeof self !== 'undefined' ? self : this, function (K) {
  'use strict';

  const STRUGGLE = 0;   // pseudo move used when every move is out of PP
  const STATS = { hp: 0, atk: 1, def: 2, spa: 3, spd: 4, spe: 5 };
  const STAGE_MAX = 6;
  // Status conditions a type cannot get: Electric/paralysis, Fire/burn, Poison and Steel/poison, Ice/freeze.
  const IMMUNE = { par: [13], brn: [10], psn: [4, 9], tox: [4, 9], frz: [15] };

  // Stats at a level with perfect IVs (31), no EVs and a neutral nature: base = [hp, atk, def, spa, spd, spe].
  function calcStats(base, lv) {
    const f = (b) => Math.floor(((2 * b + 31) * lv) / 100);
    return { hp: f(base[0]) + lv + 10, atk: f(base[1]) + 5, def: f(base[2]) + 5, spa: f(base[3]) + 5, spd: f(base[4]) + 5, spe: f(base[5]) + 5 };
  }

  // The moves a Pokémon knows when nothing was chosen: the last four it learns up to its level (Tackle if none).
  function defaultMoves(learn, lv) {
    const out = [];
    for (const [l, m] of (learn || []).filter((x) => x[0] <= lv).reverse()) {
      if (!out.includes(m)) out.push(m);
      if (out.length === 4) break;
    }
    return out.length ? out.reverse() : [33];
  }
  // Moves a Pokémon may be taught at its level: everything it learns by then, once each.
  function learnable(learn, lv) {
    const seen = new Set();
    return (learn || []).filter((x) => x[0] <= lv && !seen.has(x[1]) && seen.add(x[1])).map((x) => x[1]);
  }

  const stageMult = (s) => (s >= 0 ? (2 + s) / 2 : 2 / (2 - s));
  const accMult = (s) => (s >= 0 ? (3 + s) / 3 : 3 / (3 - s));

  function create(MOVES) {
    const mv = (id) => MOVES[id] || null;
    const clone = (x) => JSON.parse(JSON.stringify(x));

    // A combatant. spec: { id, lv, base, types, moves: [ids], name?, uid? }.
    function makeMon(spec, hpMult) {
      const st = calcStats(spec.base, spec.lv);
      const max = Math.max(1, Math.round(st.hp * (hpMult || 1)));
      return {
        id: spec.id, uid: spec.uid, lv: spec.lv, types: spec.types.slice(), st, hp: max, max,
        moves: (spec.moves && spec.moves.length ? spec.moves : [33]).map((id) => ({ id, pp: (mv(id) || { pp: 10 }).pp })),
        status: null, sleep: 0, tox: 0, conf: 0, flinch: false, recharge: false, stages: [0, 0, 0, 0, 0, 0, 0, 0],
      };
    }
    // you / foe: arrays of combatants made with makeMon. opts: { bossHp: multiplier of the first foe's HP, smart }.
    function start(you, foe, opts) {
      opts = opts || {};
      const f = clone(foe);
      if (opts.bossHp && f[0]) { f[0].max = Math.round(f[0].max * opts.bossHp); f[0].hp = f[0].max; }
      return { you: clone(you), foe: f, ya: 0, fa: 0, must: false, turn: 0, smart: !!opts.smart };
    }

    const stat = (m, key) => {
      let v = m.st[key] * stageMult(m.stages[STATS[key]]);
      if (key === 'spe' && m.status === 'par') v *= 0.5;
      if (key === 'atk' && m.status === 'brn') v *= 0.5;
      return Math.max(1, Math.floor(v));
    };

    function usable(m) {
      const list = m.moves.map((x, i) => ({ i, id: x.id, pp: x.pp })).filter((x) => x.pp > 0);
      return list;
    }

    // Expected damage of a move against a target, as a share of the target's current HP (used by the AI).
    function expected(a, d, id) {
      const mo = mv(id);
      if (!mo || !mo.p) return 0;
      const eff = K.typeEff([mo.t], d.types);
      const stab = a.types.includes(mo.t) ? 1.5 : 1;
      const atk = mo.c === 0 ? stat(a, 'atk') : stat(a, 'spa'), def = mo.c === 0 ? stat(d, 'def') : stat(d, 'spd');
      const dmg = (Math.floor(Math.floor((Math.floor(2 * a.lv / 5) + 2) * mo.p * atk / def) / 50) + 2) * stab * eff;
      const hits = mo.h ? (mo.h[0] + mo.h[1]) / 2 : 1;
      return (dmg * hits * (mo.a ? mo.a / 100 : 1)) / Math.max(1, d.hp);
    }
    // What the computer does: the move with the best score; with a little noise unless the fight is "smart" (raids).
    function aiPick(st, rng, side) {
      const a = side === 'foe' ? st.foe[st.fa] : st.you[st.ya], d = side === 'foe' ? st.you[st.ya] : st.foe[st.fa];
      const opts = usable(a);
      if (!opts.length) return -1;
      let best = opts[0].i, bestScore = -1;
      for (const o of opts) {
        const mo = mv(o.id);
        let score = expected(a, d, o.id) * 100;
        if (!mo) score = 1;
        else if (!mo.p) {
          score = 0;
          for (const f of mo.fx || []) {
            if (f[0] === 'st' && !d.status && f[1] !== 'flc' && !IMMUNE[f[1]]?.some((t) => d.types.includes(t)) && !(mo.t === 13 && f[1] === 'par' && d.types.includes(5))) score = Math.max(score, 35);
            else if (f[0] === 'stat' && f[3] && a.stages[f[1][0][0]] < 2 && a.hp > a.max / 2) score = Math.max(score, 28);
            else if (f[0] === 'stat' && !f[3] && d.stages[f[1][0][0]] > -2) score = Math.max(score, 22);
            else if (f[0] === 'heal' && a.hp < a.max / 2) score = Math.max(score, 60);
          }
        }
        if (!st.smart) score *= 0.85 + rng() * 0.3;
        if (score > bestScore) { bestScore = score; best = o.i; }
      }
      return best;
    }

    function applyStatus(t, s, events, who, rng) {
      if (t.status || t.hp <= 0) return false;
      if (IMMUNE[s] && IMMUNE[s].some((x) => t.types.includes(x))) return false;
      t.status = s;
      if (s === 'slp') t.sleep = 2 + Math.floor(rng() * 3);   // 1 to 3 turns lost, as in the games
      if (s === 'tox') t.tox = 0;
      events.push({ e: 'status', side: who, s });
      return true;
    }
    function changeStage(t, idx, d, events, who) {
      const before = t.stages[idx];
      t.stages[idx] = Math.max(-STAGE_MAX, Math.min(STAGE_MAX, before + d));
      events.push({ e: 'stage', side: who, stat: idx, d: t.stages[idx] - before, wanted: d });
    }
    const hurt = (t, n) => { n = Math.max(0, Math.min(t.hp, n)); t.hp -= n; return n; };

    // One Pokémon uses a move. Appends events; returns true if the target fainted.
    function useMove(s, side, slot, rng, events) {
      const me = side === 'you' ? 'you' : 'foe', other = side === 'you' ? 'foe' : 'you';
      const a = s[me][me === 'you' ? s.ya : s.fa], d = s[other][other === 'you' ? s.ya : s.fa];
      if (a.hp <= 0) return false;
      if (a.recharge) { a.recharge = false; events.push({ e: 'skip', side: me, why: 'recharge' }); return false; }
      if (a.status === 'slp') {
        a.sleep -= 1;
        if (a.sleep <= 0) { a.status = null; events.push({ e: 'wake', side: me }); }
        else { events.push({ e: 'skip', side: me, why: 'slp' }); return false; }
      }
      if (a.status === 'frz') {
        if (rng() < 0.2) { a.status = null; events.push({ e: 'thaw', side: me }); }
        else { events.push({ e: 'skip', side: me, why: 'frz' }); return false; }
      }
      if (a.flinch) { a.flinch = false; events.push({ e: 'skip', side: me, why: 'flinch' }); return false; }
      if (a.conf > 0) {
        a.conf -= 1;
        if (a.conf === 0) events.push({ e: 'unconfused', side: me });
        else {
          events.push({ e: 'confused', side: me });
          if (rng() < 1 / 3) {
            const n = hurt(a, Math.max(1, Math.floor((Math.floor((Math.floor(2 * a.lv / 5) + 2) * 40 * stat(a, 'atk') / stat(a, 'def')) / 50) + 2)));
            events.push({ e: 'hitself', side: me, dmg: n, faint: a.hp === 0 });
            return false;
          }
        }
      }
      if (a.status === 'par' && rng() < 0.25) { events.push({ e: 'skip', side: me, why: 'par' }); return false; }

      let id = slot < 0 ? STRUGGLE : a.moves[slot].id;
      if (slot >= 0) a.moves[slot].pp -= 1;
      const mo = id === STRUGGLE ? { t: 1, c: 0, p: 50, a: 0, pp: 1, pr: 0, fx: [['rcm', 4]] } : mv(id);   // no type: hits Ghosts, no STAB, costs a quarter of its max HP
      events.push({ e: 'move', side: me, move: id });
      if (!mo) return false;
      // Accuracy (0 = never misses; self-targeted moves never miss).
      const selfOnly = !mo.p && (mo.fx || []).length && mo.fx.every((f) => f[0] === 'heal' || (f[0] === 'stat' && f[3]));
      if (mo.a && !selfOnly) {
        const chance = mo.a * accMult(Math.max(-STAGE_MAX, Math.min(STAGE_MAX, a.stages[6] - d.stages[7])));
        if (rng() * 100 >= chance) { events.push({ e: 'miss', side: me }); return false; }
      }
      let dealt = 0, fainted = false;
      const typeless = id === STRUGGLE;
      // The only status move the type chart stops is Thunder Wave on a Ground type.
      if (!mo.p && mo.t === 13 && d.types.includes(5) && (mo.fx || []).some((f) => f[0] === 'st' && f[1] === 'par')) { events.push({ e: 'immune', side: other }); return false; }
      if (mo.p) {
        const eff = typeless ? 1 : K.typeEff([mo.t], d.types);
        if (eff === 0) { events.push({ e: 'immune', side: other }); return false; }
        const hits = mo.h ? (mo.h[0] === mo.h[1] ? mo.h[0] : [2, 2, 3, 3, 4, 5][Math.floor(rng() * 6)]) : 1;
        const stab = !typeless && a.types.includes(mo.t) ? 1.5 : 1;
        const physical = mo.c === 0;
        let n = 0;
        for (let h = 0; h < hits && d.hp > 0; h++) {
          const critStage = mo.k || 0;
          const crit = rng() < (critStage === 0 ? 1 / 24 : critStage === 1 ? 1 / 8 : critStage === 2 ? 1 / 2 : 1);
          const atk = stat(a, physical ? 'atk' : 'spa'), def = stat(d, physical ? 'def' : 'spd');
          let dmg = Math.floor(Math.floor((Math.floor(2 * a.lv / 5) + 2) * mo.p * atk / def) / 50) + 2;
          dmg = Math.floor(dmg * stab * eff * (crit ? 1.5 : 1) * (0.85 + rng() * 0.15));
          dmg = hurt(d, Math.max(1, dmg));
          dealt += dmg; n += 1;
          events.push({ e: 'hit', side: other, dmg, eff, crit, n: hits > 1 ? n : 0, faint: d.hp === 0 });
        }
        if (hits > 1) events.push({ e: 'hits', n });
        fainted = d.hp === 0;
      }
      for (const f of mo.fx || []) {
        if ((f[0] === 'rec' || f[0] === 'rcm') && dealt) {
          // 'rec': a share of the damage dealt; 'rcm': a share of the user's max HP (Struggle).
          const n = hurt(a, Math.max(1, Math.floor(f[0] === 'rec' ? dealt * f[1] / 100 : a.max / f[1])));
          events.push({ e: 'recoil', side: me, dmg: n, faint: a.hp === 0 });
        } else if (f[0] === 'abs' && dealt) {
          const n = Math.max(1, Math.floor(dealt * f[1] / 100));
          a.hp = Math.min(a.max, a.hp + n);
          events.push({ e: 'drain', side: me, n });
        } else if (f[0] === 'heal') {
          const n = Math.min(a.max - a.hp, Math.floor(a.max / f[1]));
          a.hp += n;
          events.push({ e: 'heal', side: me, n });
        } else if (f[0] === 'rch' && dealt) {
          a.recharge = true;
        } else if (f[0] === 'st') {
          if (mo.p && fainted) continue;
          if (rng() * 100 >= f[2]) continue;
          if (f[1] === 'flc') { d.flinch = true; continue; }
          if (f[1] === 'cnf') {
            if (d.conf <= 0) { d.conf = 2 + Math.floor(rng() * 4); events.push({ e: 'confuse', side: other }); }
            continue;
          }
          const ok = applyStatus(d, f[1], events, other, rng);
          if (!ok && !mo.p) events.push({ e: 'fail', side: other });
        } else if (f[0] === 'stat') {
          if (rng() * 100 >= f[2]) continue;
          const self = !!f[3];
          if (!self && mo.p && fainted) continue;
          const t = self ? a : d;
          for (const [idx, delta] of f[1]) changeStage(t, idx, delta, events, self ? me : other);
        }
      }
      return fainted;
    }

    // Order of the two actions this turn: priority, then speed (ties at random).
    function order(s, mYou, mFoe, rng) {
      const you = s.you[s.ya], foe = s.foe[s.fa];
      const pr = (m, slot) => (slot < 0 ? 0 : (mv(m.moves[slot].id) || { pr: 0 }).pr || 0);
      const py = pr(you, mYou), pf = pr(foe, mFoe);
      if (py !== pf) return py > pf ? ['you', 'foe'] : ['foe', 'you'];
      const sy = stat(you, 'spe'), sf = stat(foe, 'spe');
      if (sy !== sf) return sy > sf ? ['you', 'foe'] : ['foe', 'you'];
      return rng() < 0.5 ? ['you', 'foe'] : ['foe', 'you'];
    }

    const alive = (l) => l.some((m) => m.hp > 0);

    function residual(s, side, events) {
      const m = s[side][side === 'you' ? s.ya : s.fa];
      if (m.hp <= 0 || !m.status) return;
      let n = 0;
      if (m.status === 'brn') n = Math.max(1, Math.floor(m.max / 16));
      else if (m.status === 'psn') n = Math.max(1, Math.floor(m.max / 8));
      else if (m.status === 'tox') { m.tox = Math.min(15, m.tox + 1); n = Math.max(1, Math.floor(m.max * m.tox / 16)); }
      if (n) { n = hurt(m, n); events.push({ e: 'residual', side, s: m.status, dmg: n, faint: m.hp === 0 }); }
    }

    // After the actions: replace fainted Pokémon. Returns 'win', 'lose' or null.
    function settle(s, events) {
      const foe = s.foe[s.fa];
      if (foe.hp <= 0) {
        events.push({ e: 'faint', side: 'foe', a: s.fa });
        const next = s.foe.findIndex((m) => m.hp > 0);
        if (next < 0) return 'win';
        s.fa = next;
        events.push({ e: 'send', side: 'foe', a: next });
      }
      const mine = s.you[s.ya];
      if (mine.hp <= 0) {
        events.push({ e: 'faint', side: 'you', a: s.ya });
        if (!alive(s.you)) return 'lose';
        s.must = true;
      }
      return null;
    }

    function switchTo(s, side, idx, events) {
      const list = s[side];
      if (side === 'you') s.ya = idx; else s.fa = idx;
      const m = list[idx];
      m.stages = [0, 0, 0, 0, 0, 0, 0, 0]; m.conf = 0; m.flinch = false; m.recharge = false; m.tox = m.status === 'tox' ? 0 : m.tox;
      events.push({ e: 'send', side, a: idx });
    }

    // Items of the Journey fights. potion: full HP and no status for the Pokémon in the field; elixir: full PP for it;
    // revive: a fainted Pokémon of the team (a.to) comes back with half of its HP. Returns false when it would do nothing.
    const ppOf = (id) => (mv(id) || { pp: 10 }).pp;
    function applyItem(s, a, events) {
      const idx = a.item === 'revive' ? a.to : s.ya, m = s.you[idx];
      if (!m) return false;
      if (a.item === 'revive') {
        if (m.hp > 0) return false;
        m.hp = Math.max(1, Math.round(m.max / 2));
        m.status = null; m.sleep = 0; m.tox = 0; m.conf = 0;
      } else if (a.item === 'potion') {
        if (m.hp <= 0 || (m.hp >= m.max && !m.status)) return false;
        m.hp = m.max; m.status = null; m.sleep = 0; m.tox = 0; m.conf = 0;
      } else if (a.item === 'elixir') {
        if (m.hp <= 0 || m.moves.every((x) => x.pp >= ppOf(x.id))) return false;
        m.moves.forEach((x) => { x.pp = ppOf(x.id); });
      } else return false;
      events.push({ e: 'item', item: a.item, side: 'you', a: idx });
      return true;
    }
    // Everything back to full (between the members of the Elite Four).
    function healAll(list) {
      list.forEach((m) => { m.hp = m.max; m.status = null; m.sleep = 0; m.tox = 0; m.conf = 0; m.recharge = false; m.flinch = false; m.stages = [0, 0, 0, 0, 0, 0, 0, 0]; m.moves.forEach((x) => { x.pp = ppOf(x.id); }); });
    }

    // One turn. action: { kind: 'move', slot } (slot -1 = Struggle), { kind: 'switch', to } or { kind: 'item', item, to }. Returns
    // { st, events, outcome } with outcome null, 'win' or 'lose'. The state passed in is not changed.
    function act(st, action, rng) {
      rng = rng || Math.random;
      const s = clone(st), events = [];
      if (s.must) {                                  // a Pokémon fainted: choose the next one (no foe turn)
        if (action.kind === 'item' && action.item === 'revive') return applyItem(s, action, events) ? { st: s, events, outcome: null } : { st, events, outcome: null };
        if (action.kind !== 'switch' || !s.you[action.to] || s.you[action.to].hp <= 0) return { st, events, outcome: null };
        s.must = false;
        switchTo(s, 'you', action.to, events);
        return { st: s, events, outcome: null };
      }
      s.turn += 1;
      const foeSlot = aiPick(s, rng, 'foe');
      let first = ['you', 'foe'];
      if (action.kind === 'item') {
        if (!applyItem(s, action, events)) return { st, events, outcome: null };
        first = ['foe'];                               // an item takes the turn: the foe attacks
      } else if (action.kind === 'switch') {
        if (!s.you[action.to] || s.you[action.to].hp <= 0 || action.to === s.ya) return { st, events, outcome: null };
        switchTo(s, 'you', action.to, events);
        first = ['foe'];
      } else {
        first = order(s, action.slot, foeSlot, rng);
      }
      for (const side of first) {
        const me = s[side][side === 'you' ? s.ya : s.fa];
        if (me.hp <= 0) continue;
        useMove(s, side, side === 'you' ? action.slot : foeSlot, rng, events);
        if (s.foe[s.fa].hp <= 0 || s.you[s.ya].hp <= 0) break;
      }
      if (s.foe[s.fa].hp > 0 && s.you[s.ya].hp > 0) {
        residual(s, 'you', events); residual(s, 'foe', events);
      }
      const out = settle(s, events);
      s.you.forEach((m) => { m.flinch = false; });
      s.foe.forEach((m) => { m.flinch = false; });
      return { st: s, events, outcome: out };
    }

    return { makeMon, start, act, usable, aiPick, clone, healAll };
  }

  return { create, calcStats, defaultMoves, learnable, STRUGGLE };
});
