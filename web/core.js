// DeskDex game rules, with no DOM access so they can be unit-tested in Node (see tests/).
// The page loads this file as a plain script (window.DeskDexCore); Node loads it with require().
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DeskDexCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const HOUR = 3600 * 1000;
  const C = {
    MAX_ID: 386,
    HOUR,
    REST_TARGET_MIN: 8 * 60,              // 8 hours of sleep per rest day
    FIND_GOALS: 3,                        // goals needed to find a fainted companion
    WILD_EVERY: 3 * HOUR,                 // a "!" encounter shows up every 3 hours
    // Focus (flowtime): the timer counts up until you stop it. Rewards grow with the minutes.
    FOCUS_MIN_MIN: 5,                     // shorter sessions give nothing
    FOCUS_MAX_MIN: 180,                   // a forgotten timer stops by itself after 3 hours
    FOCUS_LAP_MIN: 25,                    // one Poké Ball and a short signal every 25 minutes
    FOCUS_ITEM_MIN: 100,                  // an item every 100 minutes, counted across sessions
    FOCUS_XP_PER_MIN: 0.016,              // 1.6% of the current level per minute (25 min = 40%)
    FOCUS_PLAY_PER_MIN: 0.8,              // happiness per minute (25 min = +20)
    START_SPECIES: 1,
    // Automatic growth: every N hours (by rarity) the companion gets 100% of the current level's
    // experience; whatever it already had carries over to the next level.
    AUTO_LEVEL_H: [1, 2, 3, 4],
    DROP_WEIGHT: [60, 28, 10, 2],         // relative encounter odds by rarity
    STARTER_LINES: [[1, 9], [152, 160], [252, 260]],   // starter lines count as common
    BRANCH_LEVEL: 20,                     // species with several evolutions evolve at this level
    SHINY_STREAK_STEP: 0.1,               // +0.1% shiny odds per streak day…
    SHINY_STREAK_MAX: 2,                  // …up to +2%
    TYPE_SHINY_BONUS: 5,                  // type items: +5% on top of the current odds
    GOAL_XP: { food: 0.3, play: 0.5 },    // share of the current level's experience
    GROW_MIN: 30,                         // no automatic growth below 30% fullness or happiness
    GOAL_ENCOUNTER_CHANCE: 0.5,           // a goal gives an encounter half the time, an item otherwise
    KO_LEVEL_LOSS: 0.1,                   // fainting costs 10% of the levels (at least 1)
    TYPE_BOOST: 3,                        // weight of the types favoured by weather and time of day
    BOOST_MS: 24 * HOUR,
    LEFTOVERS_MS: 24 * HOUR,
    GIFT_HOUR: 8,                         // the morning gift arrives from 8:00
    // Care: petting, berries, washing and the toy.
    PET_PER_DAY: 10, PET_PLAY: 3,         // 10 pats a day give +3 happiness each
    BERRY_FOOD: 25,                       // fullness from a berry (goals and focus laps give berries)
    TOY_PLAY: 15, TOY_COOLDOWN: 30 * 60 * 1000,
    CLEAN_PER_H: 100 / 48,                // a companion gets dirty in about 2 days
    // Experience multiplier: from the average of fullness, happiness, cleanliness and health, and +20% on the
    // companion when the weather favours one of its types.
    CARE_HIGH: 75, CARE_LOW: 25, CARE_BONUS: 1.5, CARE_MALUS: 0.5, WEATHER_XP: 1.2,
    COLD_BELOW: 5, WINDY_FROM: 30,        // Ice (and Steel) like the cold below 5 °C; Flying and Dragon like wind from 30 km/h
    RUB_PX_PER_POINT: 8,                  // washing: pixels of rubbing for each point of cleanliness
    // Medals in the collection (bronze, silver, gold) and the companion's perks, by level.
    MEDAL_LEVELS: [25, 50, 100],
    PERK_LEVELS: { affinity: 25, insight: 50, forage: 75, luck: 100 },
    FORAGE_EVERY: 12 * HOUR,              // Lv. 75: the companion finds an item every 12 hours
    LUCK_SHINY_BONUS: 1,                  // Lv. 100: +1% shiny odds
    WILD_EVERY_INSIGHT: 2 * HOUR,         // Lv. 50: the "!" shows up every 2 hours
    // Expeditions: the companion leaves for 1, 2 or 4 hours (not below 30% fullness or happiness).
    EXP_HOURS: [1, 2, 4], EXP_MIN_NEED: 30,
    EXP_XP_PER_H: 0.5,                    // half a level of experience per hour
    EXP_CLEAN_LOSS: 30,
    // Tokens pay for the minigames: one per goal ticked for the first time in the day.
    TOKEN_MAX: 10, SAFARI_COST: 1,
    // Safari Zone: Safari Balls, then catch and flee odds in % by rarity (common, uncommon, rare, legendary).
    BATTLE_COST: 1, BATTLE_TEAM: 3,
    SAFARI_BALLS: 6, SAFARI_CATCH: [60, 40, 25, 10], SAFARI_FLEE: [10, 15, 25, 35],
  };
  C.TYPE_IDS = Array.from({ length: 17 }, (_, i) => i + 1);   // Gen III types (no Fairy)

  // Bag items and their relative drop weights. Names and descriptions live in i18n.js.
  C.ITEM_WEIGHTS = { candy: 15, lure: 25, medicine: 10, charm: 15, stone: 12, whistle: 3, boost: 19, leftovers: 19, master: 1 };
  // Morning gift odds in %: Master Ball 0.5, Ultra Ball 2, the rest split evenly (Revive counts half).
  C.GIFT_ODDS = { master: 0.5, whistle: 2 };
  ['candy', 'lure', 'charm', 'stone', 'boost', 'leftovers'].forEach((k) => { C.GIFT_ODDS[k] = 97.5 / 6.5; });
  C.GIFT_ODDS.medicine = 97.5 / 13;
  C.MILESTONES = [
    { n: 10, items: ['lure'] }, { n: 25, items: ['charm'] }, { n: 50, items: ['stone'] },
    { n: 100, items: ['whistle'] }, { n: 200, items: ['whistle', 'charm'] }, { n: 414, items: ['whistle', 'whistle'] },
  ];

  // ---------- Forms ----------
  // Unown (28 letters) and Deoxys (Normal/Speed) have separate collectable forms, stored in pet.form.
  // Castform has none: it changes with the weather in the chosen city (sun, rain, snow).
  const UNOWN = 201, CASTFORM = 351, DEOXYS = 386;
  const FORMS = { [UNOWN]: 'abcdefghijklmnopqrstuvwxyz'.split('').concat(['em', 'qm']), [DEOXYS]: [null, 'speed'] };
  const formsOf = (id) => FORMS[id] || [null];
  const normForm = (id, form) => (FORMS[id] ? (form || FORMS[id][0]) : null);
  const entryKey = (id, form) => (form ? id + '-' + form : String(id));
  // Every collection entry (species + forms): 386 + 27 Unown + Deoxys Speed = 414.
  const ENTRIES = [];
  for (let id = 1; id <= C.MAX_ID; id++) for (const f of formsOf(id)) ENTRIES.push({ id, form: f });

  // Castform form for a WMO weather code at a given hour (null = normal form).
  function castformForm(code, hour) {
    if (code == null) return null;
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snowy';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return 'rainy';
    if (code <= 1 && hour >= 6 && hour < 20) return 'sunny';
    return null;
  }

  // Types favoured by the weather (WMO code), the temperature (°C), the wind (km/h) and the night: every one of the
  // 17 types is favoured by at least one condition.
  function boostTypes(code, hour, temp, wind) {
    const out = [];
    if (code != null) {
      if (code >= 95) out.push(13, 11, 7);                                     // storm: Electric, Water, Bug
      else if ((code >= 71 && code <= 77) || code === 85 || code === 86) out.push(15, 9);   // snow: Ice, Steel
      else if (code >= 51 && code <= 82) out.push(11, 13, 7);                  // rain: Water, Electric, Bug
      else if (code === 45 || code === 48) out.push(8, 14);                    // fog: Ghost, Psychic
      else if (code <= 1) out.push(10, 12, 5);                                 // clear: Fire, Grass, Ground
      else if (code === 2) out.push(1, 6);                                     // partly cloudy: Normal, Rock
      else out.push(2, 4);                                                     // overcast: Fighting, Poison
    }
    if (temp != null && temp < C.COLD_BELOW) out.push(15, 9);                  // cold, even without snow: Ice, Steel
    if (wind != null && wind >= C.WINDY_FROM) out.push(3, 16);                 // wind: Flying, Dragon
    if (hour >= 20 || hour < 6) out.push(8, 17);                               // night: Ghost, Dark
    return Array.from(new Set(out));
  }

  // Experience multiplier from the average of the four bars: above 75 +50%, below 25 half, in between normal.
  function careMult(p) {
    const avg = (p.food + p.play + (p.clean == null ? 100 : p.clean) + p.health) / 4;
    return avg > C.CARE_HIGH ? C.CARE_BONUS : avg < C.CARE_LOW ? C.CARE_MALUS : 1;
  }
  const xpMult = (p, weatherFavours) => careMult(p) * (weatherFavours ? C.WEATHER_XP : 1);

  // Collection medals: 0 none, 1 bronze (Lv. 25), 2 silver (Lv. 50), 3 gold (Lv. 100).
  const medalOf = (lv) => C.MEDAL_LEVELS.filter((m) => (lv || 0) >= m).length;
  // What the companion's level unlocks.
  function companionPerks(lv) {
    lv = lv || 0;
    return {
      affinity: lv >= C.PERK_LEVELS.affinity,                       // its types join the types favoured by weather
      insight: lv >= C.PERK_LEVELS.insight,
      wildEvery: lv >= C.PERK_LEVELS.insight ? C.WILD_EVERY_INSIGHT : C.WILD_EVERY,
      forage: lv >= C.PERK_LEVELS.forage,
      luck: lv >= C.PERK_LEVELS.luck,
      shinyBonus: lv >= C.PERK_LEVELS.luck ? C.LUCK_SHINY_BONUS : 0,
    };
  }

  // Destination by the companion's main type (Gen III ids: 5 Ground, 6 Rock, 7 Bug, 8 Ghost, 9 Steel, 10 Fire,
  // 11 Water, 12 Grass, 14 Psychic, 17 Dark). Each destination favours some types in the encounter it may bring.
  C.BIOMES = { sea: [11], forest: [12, 7], cave: [6, 5, 9], volcano: [10], tower: [8, 17, 14], meadow: [1, 3, 13, 2, 4, 15, 16] };
  function expeditionBiome(typeIds) {
    const ty = (typeIds || [])[0];
    for (const b of Object.keys(C.BIOMES)) if (b !== 'meadow' && C.BIOMES[b].includes(ty)) return b;
    return 'meadow';
  }
  const expeditionReady = (p) => !!p && !p.ko && p.food >= C.EXP_MIN_NEED && p.play >= C.EXP_MIN_NEED;
  // What an expedition brings back: experience (share of a level), one item per hour, maybe an encounter
  // (at least uncommon from Lv. 30, sometimes rare from Lv. 60) and a dirtier companion.
  function expeditionReward(lv, hours, rng) {
    rng = rng || Math.random;
    return {
      xp: C.EXP_XP_PER_H * hours,
      items: hours,
      encounter: rng() < Math.min(1, 0.25 * hours),
      minRarity: lv >= 60 ? (rng() < 0.3 ? 2 : 1) : lv >= 30 ? 1 : 0,
      cleanLoss: C.EXP_CLEAN_LOSS,
    };
  }

  // Safari Zone, turn by turn. Bait: harder to flee but a bit harder to catch. Rock: easier to catch but it flees
  // more. Ball: a catch attempt. Run: leave. After every action but Run the Pokémon may flee.
  const safariStart = (rarity) => ({ rarity, balls: C.SAFARI_BALLS, catchMult: 1, fleeMult: 1 });
  function safariOdds(st) {
    return {
      catch: Math.min(95, Math.max(1, C.SAFARI_CATCH[st.rarity] * st.catchMult)),
      flee: Math.min(90, Math.max(5, C.SAFARI_FLEE[st.rarity] * st.fleeMult)),
    };
  }
  // Returns { st, outcome, event }: outcome is null while the encounter goes on, otherwise
  // 'caught', 'fled', 'out' (no balls left) or 'run'; event says what happened for the message.
  function safariTurn(st, action, rng) {
    rng = rng || Math.random;
    const n = Object.assign({}, st);
    if (action === 'run') return { st: n, outcome: 'run', event: 'run' };
    let event = action;
    if (action === 'bait') { n.catchMult = Math.max(0.25, n.catchMult * 0.7); n.fleeMult = Math.max(0.25, n.fleeMult * 0.5); }
    else if (action === 'rock') { n.catchMult = Math.min(4, n.catchMult * 1.6); n.fleeMult = Math.min(4, n.fleeMult * 2); }
    else if (action === 'ball') {
      n.balls -= 1;
      if (rng() * 100 < safariOdds(st).catch) return { st: n, outcome: 'caught', event: 'caught' };
      event = 'miss';
      if (n.balls <= 0) return { st: n, outcome: 'out', event: 'out' };
    } else return { st: n, outcome: null, event: 'none' };
    if (rng() * 100 < safariOdds(n).flee) return { st: n, outcome: 'fled', event: 'fled' };
    return { st: n, outcome: null, event };
  }

  // Type battle. Gen III type chart (ids: 1 Normal, 2 Fighting, 3 Flying, 4 Poison, 5 Ground, 6 Rock, 7 Bug, 8 Ghost,
  // 9 Steel, 10 Fire, 11 Water, 12 Grass, 13 Electric, 14 Psychic, 15 Ice, 16 Dragon, 17 Dark): super effective,
  // not very effective and no effect, by attacking type.
  C.TYPE_CHART = {
    1: { s: [], h: [6, 9], z: [8] },
    2: { s: [1, 6, 9, 15, 17], h: [3, 4, 7, 14], z: [8] },
    3: { s: [2, 7, 12], h: [6, 9, 13], z: [] },
    4: { s: [12], h: [4, 5, 6, 8], z: [9] },
    5: { s: [4, 6, 9, 10, 13], h: [7, 12], z: [3] },
    6: { s: [3, 7, 10, 15], h: [2, 5, 9], z: [] },
    7: { s: [12, 14, 17], h: [2, 3, 4, 8, 9, 10], z: [] },
    8: { s: [8, 14], h: [9, 17], z: [1] },
    9: { s: [6, 15], h: [9, 10, 11, 13], z: [] },
    10: { s: [7, 9, 12, 15], h: [6, 10, 11, 16], z: [] },
    11: { s: [5, 6, 10], h: [11, 12, 16], z: [] },
    12: { s: [5, 6, 11], h: [3, 4, 7, 9, 10, 12, 16], z: [] },
    13: { s: [3, 11], h: [12, 13, 16], z: [5] },
    14: { s: [2, 4], h: [9, 14], z: [17] },
    15: { s: [3, 5, 12, 16], h: [9, 10, 11, 15], z: [] },
    16: { s: [16], h: [9], z: [] },
    17: { s: [8, 14], h: [2, 9, 17], z: [] },
  };
  function typeMult(atk, defTypes) {
    const e = C.TYPE_CHART[atk];
    let m = 1;
    for (const d of defTypes || []) m *= e.z.includes(d) ? 0 : e.s.includes(d) ? 2 : e.h.includes(d) ? 0.5 : 1;
    return m;
  }
  // The attacker uses the best of its own types against the defender.
  const typeEff = (atkTypes, defTypes) => Math.max.apply(null, (atkTypes && atkTypes.length ? atkTypes : [1]).map((a) => typeMult(a, defTypes)));
  const battleHp = (lv) => 20 + 2 * lv;
  // Damage grows with level and rarity, then the type multiplier and a little random variation.
  function battleDamage(a, d, rng) {
    rng = rng || Math.random;
    const mult = typeEff(a.types, d.types);
    if (mult === 0) return { dmg: 0, mult };
    const gap = Math.min(1.6, Math.max(0.6, (a.lv + 20) / (d.lv + 20)));
    const base = (8 + a.lv * 0.6) * (1 + 0.15 * (a.r || 0)) * gap;
    return { dmg: Math.max(1, Math.round(base * mult * (0.9 + rng() * 0.2))), mult };
  }
  // A trainer: three slots with type, level and the minimum rarity of the species to pick. The caller fills in species.
  function makeTrainer(rank, rng) {
    rng = rng || Math.random;
    const theme = 1 + Math.floor(rng() * 17), other = 1 + Math.floor(rng() * 17);
    const base = 8 + 3 * rank, lvl = (x) => Math.max(1, Math.min(100, x));
    const floorR = Math.min(2, Math.floor(rank / 10)), last = Math.max(floorR, Math.min(3, Math.floor(rank / 6)));
    return { theme, slots: [
      { type: theme, lv: lvl(base - 1), minRarity: floorR },
      { type: other, lv: lvl(base), minRarity: floorR },
      { type: theme, lv: lvl(base + 2), minRarity: last },
    ] };
  }
  const battleStart = (you, foe) => {
    const full = (m) => Object.assign({}, m, { hp: battleHp(m.lv), max: battleHp(m.lv) });
    return { you: you.map(full), foe: foe.map(full), ya: 0, fa: 0, must: false };
  };
  // One turn. action: 'attack', or 'switch' with the index of one of your Pokémon (also to replace a fainted one).
  // The foe sends the next Pokémon when one faints and never switches otherwise. Returns { st, events, outcome }
  // with outcome null, 'win' or 'lose'; the input is not changed.
  function battleAct(st, action, idx, rng) {
    rng = rng || Math.random;
    const s = Object.assign({}, st, { you: st.you.map((m) => Object.assign({}, m)), foe: st.foe.map((m) => Object.assign({}, m)) });
    const events = [];
    const anyAlive = (l) => l.some((m) => m.hp > 0);
    const foeTurn = () => {
      const a = s.foe[s.fa], d = s.you[s.ya];
      const r = battleDamage(a, d, rng);
      d.hp = Math.max(0, d.hp - r.dmg);
      events.push({ side: 'foe', a: s.fa, d: s.ya, dmg: r.dmg, mult: r.mult, faint: d.hp === 0 });
      if (d.hp > 0) return null;
      if (!anyAlive(s.you)) return 'lose';
      s.must = true;
      return null;
    };
    const canSwitch = s.you[idx] && s.you[idx].hp > 0 && idx !== s.ya;
    if (s.must) {
      if (action !== 'switch' || !(s.you[idx] && s.you[idx].hp > 0)) return { st, events, outcome: null };
      s.ya = idx; s.must = false;
      events.push({ side: 'you', switchTo: idx });
      return { st: s, events, outcome: null };
    }
    if (action === 'switch') {
      if (!canSwitch) return { st, events, outcome: null };
      s.ya = idx;
      events.push({ side: 'you', switchTo: idx });
      return { st: s, events, outcome: foeTurn() };
    }
    if (action === 'attack') {
      const a = s.you[s.ya], d = s.foe[s.fa];
      const r = battleDamage(a, d, rng);
      d.hp = Math.max(0, d.hp - r.dmg);
      events.push({ side: 'you', a: s.ya, d: s.fa, dmg: r.dmg, mult: r.mult, faint: d.hp === 0 });
      if (d.hp === 0) {
        const next = s.foe.findIndex((m) => m.hp > 0);
        if (next < 0) return { st: s, events, outcome: 'win' };
        s.fa = next;
        events.push({ side: 'foe', switchTo: next });
        return { st: s, events, outcome: null };
      }
      return { st: s, events, outcome: foeTurn() };
    }
    return { st, events, outcome: null };
  }
  // After a battle: experience for each participant (share of a level), an item for a win and a type item every 5 wins.
  // wins is the series after this battle (0 after a loss).
  const battleReward = (win, wins) => (win
    ? { xp: Math.min(1, 0.3 + 0.05 * wins), item: true, typeItem: wins > 0 && wins % 5 === 0 }
    : { xp: 0.1, item: false, typeItem: false });

  // What the companion needs most right now (the speech bubble): hungry, dirty, bored, sleepy, or null.
  function needOf(p, nightNow, sleeping) {
    if (!p || p.ko || sleeping) return null;
    if (p.food < 40) return 'hungry';
    if ((p.clean == null ? 100 : p.clean) < 40) return 'dirty';
    if (p.play < 40) return 'bored';
    return nightNow ? 'sleepy' : null;
  }

  function isNightHour(settings, hour) {
    const { nightFrom: f, nightTo: t } = settings;
    if (f === t) return false;
    return f < t ? hour >= f && hour < t : hour >= f || hour < t;
  }

  // ---------- Dates ----------
  function dayStr(ts) {
    const d = new Date(ts);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  // A "rest day" runs from noon to noon, so a whole night counts together.
  const restKey = (ts) => dayStr(ts - 12 * HOUR);

  // ---------- Streak and shiny odds ----------
  // The streak is still alive if its last day is today or yesterday.
  const streakNow = (streak, today, yesterday) => (streak.lastDay === today || streak.lastDay === yesterday ? streak.count : 0);
  // Base odds plus 0.1% per streak day, capped at +2%.
  const shinyPct = (base, streakDays) => Number(base) + Math.min(C.SHINY_STREAK_MAX, streakDays * C.SHINY_STREAK_STEP);

  // ---------- Focus ----------
  // Rewards for a focus session of `minutes`, after `totalBefore` minutes already counted towards items.
  function focusReward(minutes, totalBefore) {
    const m = Math.min(C.FOCUS_MAX_MIN, Math.floor(Math.max(0, minutes)));
    if (m < C.FOCUS_MIN_MIN) return { minutes: 0, xp: 0, play: 0, items: 0 };
    const items = Math.floor((totalBefore + m) / C.FOCUS_ITEM_MIN) - Math.floor(totalBefore / C.FOCUS_ITEM_MIN);
    return { minutes: m, xp: m * C.FOCUS_XP_PER_MIN, play: m * C.FOCUS_PLAY_PER_MIN, items };
  }

  // ---------- Formatting ----------
  function fmtDur(ms) {
    const m = Math.max(0, Math.round(ms / 60000));
    return m >= 60 ? Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm' : m + 'm';
  }
  const clamp = (v) => Math.max(0, Math.min(100, v));
  const xpNeed = (lv) => 15 + 5 * lv;

  // Counts rewards by key, so a batch of identical items shows as one row "name x total".
  // `make` builds the entry the first time a key is seen; later calls only add to `n`.
  function addTally(map, key, make, n) {
    let e = map.get(key);
    if (!e) { e = Object.assign({ n: 0 }, make()); map.set(key, e); }
    e.n += n == null ? 1 : n;
    return e;
  }

  // Rules that need the species data (window.DEX) and a random source.
  function create(dex, random) {
    random = random || Math.random;
    const raw = (id) => (dex && dex[id - 1]) || { r: 0, f: 0, e: [], t: [] };
    const rarity = (id) => (C.STARTER_LINES.some(([a, b]) => id >= a && id <= b) ? 0 : raw(id).r);
    // Gen III typing: Fairy did not exist yet (pure Fairy species were Normal).
    function types(id) {
      const t = (raw(id).t || []).filter((x) => x !== 18);
      return t.length ? t : [1];
    }
    const pickOne = (a) => a[Math.floor(random() * a.length)];
    // Pick a key from {key: weight}; weights do not need to add up to anything.
    function pickWeighted(weights, keys) {
      keys = keys || Object.keys(weights);
      let x = random() * keys.reduce((s, k) => s + weights[k], 0);
      for (const k of keys) { x -= weights[k]; if (x <= 0) return k; }
      return keys[0];
    }

    // Automatic growth interval: base by rarity × (1 + level/10).
    // Common: 1.5 h at Lv. 5, 3 h at Lv. 20, 6 h at Lv. 50, 10 h at Lv. 90.
    const autoEvery = (p) => C.AUTO_LEVEL_H[rarity(p.id)] * (1 + p.lv / 10) * HOUR;
    const growing = (p) => p.food >= C.GROW_MIN && p.play >= C.GROW_MIN;

    const owns = (pets, id, shiny, form) =>
      pets.some((p) => p.id === id && p.shiny === !!shiny && normForm(id, p.form) === normForm(id, form));

    // Evolutions. With several branches (e.g. Eevee) the species evolves at BRANCH_LEVEL into a random
    // branch; branches you already own (same normal/shiny version) are excluded, and if you own all of
    // them it does not evolve.
    function evoInfo(p, pets) {
      const list = raw(p.id).e;
      const all = list.map((x) => [x[0], list.length > 1 ? C.BRANCH_LEVEL : x[1]]);
      if (!all.length) return { level: null, all, open: [], blocked: [] };
      const others = (to) => pets.some((q) => q !== p && q.id === to && q.shiny === p.shiny);
      return {
        level: Math.min.apply(null, all.map((x) => x[1])),
        all,
        open: all.filter((x) => !others(x[0])),
        blocked: all.filter((x) => others(x[0])).map((x) => x[0]),
      };
    }
    // The branch a pet evolves into right now, or null.
    function readyEvolution(p, pets) {
      if (!p || p.ko) return null;
      const ready = evoInfo(p, pets).open.filter((x) => p.lv >= x[1]);
      return ready.length ? pickOne(ready)[0] : null;
    }

    // ---------- Encounters ----------
    // Draws a base form, weighted by rarity (and by type for weather and time of day).
    let byRarity = null;
    function rollSpecies(minRarity, onlyType, boost) {
      if (!byRarity) {
        byRarity = [[], [], [], []];
        for (let id = 1; id <= C.MAX_ID; id++) if (!raw(id).f) byRarity[rarity(id)].push(id);
      }
      boost = onlyType ? [] : (boost || []);
      const pool = byRarity.map((l) => (onlyType ? l.filter((id) => types(id).includes(onlyType)) : l));
      const rs = [0, 1, 2, 3].filter((r) => r >= minRarity && pool[r].length);
      if (!rs.length) return null;
      let x = random() * rs.reduce((s, r) => s + C.DROP_WEIGHT[r], 0);
      let r = rs[rs.length - 1];
      for (const k of rs) { x -= C.DROP_WEIGHT[k]; if (x <= 0) { r = k; break; } }
      const list = pool[r];
      const w = list.map((id) => (types(id).some((t) => boost.includes(t)) ? C.TYPE_BOOST : 1));
      let y = random() * w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < list.length; i++) { y -= w[i]; if (y <= 0) return list[i]; }
      return list[list.length - 1];
    }
    // Unown and Deoxys: once the species is drawn, the form is drawn too (all equally likely).
    const rollForm = (id) => (FORMS[id] ? pickOne(FORMS[id]) : null);

    // One draw: species and shiny. If you already own that version it is a duplicate (the app turns it
    // into a Rare Candy). Only the Master Ball (onlyNew) keeps looking for something you are missing.
    // opts: { minRarity, type, shinyPct, onlyNew, boost }
    function findEncounter(opts, pets) {
      opts = opts || {};
      const pct = Math.max(0, Math.min(100, opts.shinyPct || 0));
      if (opts.onlyNew) {
        for (let i = 0; i < 2000; i++) {
          const id = rollSpecies(opts.minRarity || 0, opts.type, opts.boost);
          if (id == null) break;
          const form = rollForm(id);
          const shinyRoll = random() * 100 < pct;
          if (!owns(pets, id, false, form)) return { id, form, shiny: shinyRoll && !owns(pets, id, true, form), dup: false };
          if (shinyRoll && !owns(pets, id, true, form)) return { id, form, shiny: true, dup: false };
        }
      }
      // If no species exists at that rarity/type, step one rarity down.
      for (let m = opts.minRarity || 0; m >= 0; m--) {
        const id = rollSpecies(m, opts.type, opts.boost);
        if (id == null) continue;
        const form = rollForm(id);
        const shiny = random() * 100 < pct;
        return { id, form, shiny, dup: owns(pets, id, shiny, form) };
      }
      return null;
    }

    return { rarity, types, pickOne, pickWeighted, autoEvery, growing, owns, evoInfo, readyEvolution, rollSpecies, findEncounter };
  }

  return {
    C, UNOWN, CASTFORM, DEOXYS, ENTRIES, formsOf, normForm, entryKey, castformForm, boostTypes, isNightHour, needOf, careMult, xpMult, medalOf, companionPerks, expeditionBiome, expeditionReady, expeditionReward, safariStart, safariOdds, safariTurn, typeMult, typeEff, battleHp, battleDamage, makeTrainer, battleStart, battleAct, battleReward,
    dayStr, restKey, streakNow, shinyPct, focusReward, fmtDur, clamp, xpNeed, addTally, create,
  };
});
