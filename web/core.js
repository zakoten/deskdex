// DeskDex game rules, with no DOM access so they can be unit-tested in Node (see tests/).
// The page loads this file as a plain script (window.DeskDexCore); Node loads it with require().
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(null);
  else root.DeskDexCore = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  const CFG = (root && root.DESKDEX) || {};   // written by tools/fetch_sprites.py (sprites/config.js)

  const HOUR = 3600 * 1000;
  const C = {
    MAX_ID: CFG.maxId || 1025,           // species 1-1025 (Generations I-IX); 386 with --emerald-only
    HOUR,
    REST_TARGET_MIN: 8 * 60,              // 8 hours of sleep per rest day
    WILD_EVERY: 30 * 60 * 1000,           // a "!" encounter shows up every 30 minutes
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
    OTHER_GEN_ODDS: 0.1,                  // 10% of the encounters come from another unlocked generation
    // Starter lines of the nine regions count as common.
    STARTER_LINES: [[1, 9], [152, 160], [252, 260], [387, 395], [495, 503], [650, 658], [722, 730], [810, 818], [906, 914]],
    BRANCH_LEVEL: 20,                     // species with several evolutions evolve at this level
    SHINY_STREAK_STEP: 0.1,               // +0.1% shiny odds per streak day…
    SHINY_STREAK_MAX: 2,                  // …up to +2%
    TYPE_SHINY_BONUS: 5,                  // type items: +5% on top of the current odds
    GOAL_XP: { food: 0.3, play: 0.5 },    // share of the current level's experience
    GROW_MIN: 30,                         // no automatic growth below 30% fullness or happiness
    GOAL_ENCOUNTER_CHANCE: 0.5,           // a goal gives an encounter half the time, an item otherwise
    TYPE_BOOST: 3,                        // weight of the types favoured by weather and time of day
    BOOST_MS: 24 * HOUR,
    GIFT_HOUR: 8,                         // the morning gift arrives from 8:00
    // Care: petting, berries, washing and the toy.
    PET_PER_DAY: 10, PET_PLAY: 3,         // 10 pats a day give +3 happiness each
    BERRY_FOOD: 25,                       // fullness from a berry (goals and focus laps give berries)
    TOY_PLAY: 15, TOY_COOLDOWN: 30 * 60 * 1000,
    CLEAN_PER_H: 100 / 48,                // a companion gets dirty in about 2 days
    // Experience multiplier: from the average of fullness, happiness and cleanliness, and +20% on the
    // companion when the weather favours one of its types.
    CARE_HIGH: 75, CARE_LOW: 25, CARE_BONUS: 1.5, CARE_MALUS: 0.5, WEATHER_XP: 1.2,
    COLD_BELOW: 5, WINDY_FROM: 30,        // Ice (and Steel) like the cold below 5 °C; Flying and Dragon like wind from 30 km/h
    RUB_PX_PER_POINT: 8,                  // washing: pixels of rubbing for each point of cleanliness
    // Medals in the collection (bronze, silver, gold, prismatic) and the companion's perks, by level.
    MEDAL_LEVELS: [25, 50, 75, 100],
    PERK_LEVELS: { affinity: 25, insight: 50, forage: 75, luck: 100 },
    FORAGE_EVERY: 12 * HOUR,              // Lv. 75: the companion finds an item every 12 hours
    LUCK_SHINY_BONUS: 1,                  // Lv. 100: +1% shiny odds
    WILD_RARE_CHANCE: 0.25,               // Lv. 50: a quarter of the "!" encounters are at least uncommon
    // Expeditions: the companion leaves and you recall it any time (not below 30% fullness or happiness).
    EXP_MIN_NEED: 30, EXP_MAX_H: 12, EXP_MIN_H: 0.5,   // no fixed length: you recall the companion any time; rewards grow with the time away (12 h at most)
    EXP_XP_PER_H: 0.5,                    // half a level of experience per hour
    EXP_CLEAN_LOSS: 30,
    // Tokens pay for the minigames: one per goal ticked for the first time in the day.
    TOKEN_MAX: 30, SAFARI_COST: 1,
    // Safari Zone: Safari Balls, then catch and flee odds in % by rarity (common, uncommon, rare, legendary).
    BATTLE_COST: 1, BATTLE_TEAM: 3,
    SAFARI_BALLS: 6, SAFARI_CATCH: [60, 40, 25, 10], SAFARI_FLEE: [10, 15, 25, 35],
  };
  C.TYPE_IDS = Array.from({ length: 18 }, (_, i) => i + 1);   // the 18 types, Fairy included

  // Bag items and their relative drop weights. Names and descriptions live in i18n.js.
  // medicine (Revive), potion (full HP) and elixir (full PP) are used in the fights of the Journey.
  C.ITEM_WEIGHTS = { candy: 15, medicine: 10, charm: 15, whistle: 3, boost: 19, potion: 20, elixir: 12, master: 1 };
  // Morning gift odds in %: Master Ball 0.5, Ultra Ball 2, the rest split evenly (Revive counts half).
  C.GIFT_ODDS = { master: 0.5, whistle: 2 };
  ['candy', 'charm', 'boost', 'potion', 'elixir'].forEach((k) => { C.GIFT_ODDS[k] = 97.5 / 5.5; });
  C.GIFT_ODDS.medicine = 97.5 / 11;
  C.MILESTONES = [
    { n: 10, items: ['potion'] }, { n: 25, items: ['charm'] }, { n: 50, items: ['potion'] },
    { n: 100, items: ['whistle'] }, { n: 200, items: ['whistle', 'charm'] }, { n: 500, items: ['whistle', 'charm'] },
    { n: 0, items: ['whistle', 'whistle'] },   // n is the number of entries of the collection (set below)
  ];

  // ---------- Forms ----------
  // Unown (28 letters) and Deoxys (Normal/Speed) have separate collectable forms, stored in pet.form.
  // Castform has none: it changes with the weather in the chosen city (sun, rain, snow).
  const UNOWN = 201, CASTFORM = 351, DEOXYS = 386;
  const FORMS = { [UNOWN]: 'abcdefghijklmnopqrstuvwxyz'.split('').concat(['em', 'qm']), [DEOXYS]: [null, 'speed'] };
  const formsOf = (id) => FORMS[id] || [null];
  const normForm = (id, form) => (FORMS[id] ? (form || FORMS[id][0]) : null);
  const entryKey = (id, form) => (form ? id + '-' + form : String(id));
  // Every collection entry (species + forms): 1025 + 27 Unown + Deoxys Speed = 1053.
  const ENTRIES = [];
  for (let id = 1; id <= C.MAX_ID; id++) for (const f of formsOf(id)) ENTRIES.push({ id, form: f });
  C.MILESTONES[C.MILESTONES.length - 1].n = ENTRIES.length;

  // Castform form for a WMO weather code at a given hour (null = normal form).
  function castformForm(code, hour) {
    if (code == null) return null;
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snowy';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return 'rainy';
    if (code <= 1 && hour >= 6 && hour < 20) return 'sunny';
    return null;
  }

  // Types favoured by the weather (WMO code), the temperature (°C), the wind (km/h) and the night: every one of the
  // 18 types is favoured by at least one condition.
  function boostTypes(code, hour, temp, wind) {
    const out = [];
    if (code != null) {
      if (code >= 95) out.push(13, 11, 7);                                     // storm: Electric, Water, Bug
      else if ((code >= 71 && code <= 77) || code === 85 || code === 86) out.push(15, 9);   // snow: Ice, Steel
      else if (code >= 51 && code <= 82) out.push(11, 13, 7);                  // rain: Water, Electric, Bug
      else if (code === 45 || code === 48) out.push(8, 14);                    // fog: Ghost, Psychic
      else if (code <= 1) out.push(10, 12, 5);                                 // clear: Fire, Grass, Ground
      else if (code === 2) out.push(1, 6);                                     // partly cloudy: Normal, Rock
      else out.push(2, 4, 18);                                                 // overcast: Fighting, Poison, Fairy
    }
    if (temp != null && temp < C.COLD_BELOW) out.push(15, 9);                  // cold, even without snow: Ice, Steel
    if (wind != null && wind >= C.WINDY_FROM) out.push(3, 16);                 // wind: Flying, Dragon
    if (hour >= 20 || hour < 6) out.push(8, 17);                               // night: Ghost, Dark
    return Array.from(new Set(out));
  }

  // Experience multiplier from the average of the four bars: above 75 +50%, below 25 half, in between normal.
  function careMult(p) {
    const avg = (p.food + p.play + (p.clean == null ? 100 : p.clean)) / 3;
    return avg > C.CARE_HIGH ? C.CARE_BONUS : avg < C.CARE_LOW ? C.CARE_MALUS : 1;
  }
  const xpMult = (p, weatherFavours) => careMult(p) * (weatherFavours ? C.WEATHER_XP : 1);

  // Collection medals: 0 none, 1 bronze (Lv. 25), 2 silver (Lv. 50), 3 gold (Lv. 75), 4 prismatic (Lv. 100).
  const medalOf = (lv) => C.MEDAL_LEVELS.filter((m) => (lv || 0) >= m).length;
  // What the companion's level unlocks.
  function companionPerks(lv) {
    lv = lv || 0;
    return {
      affinity: lv >= C.PERK_LEVELS.affinity,                       // its types join the types favoured by weather
      insight: lv >= C.PERK_LEVELS.insight,
      wildEvery: C.WILD_EVERY,
      wildRare: lv >= C.PERK_LEVELS.insight ? C.WILD_RARE_CHANCE : 0,
      forage: lv >= C.PERK_LEVELS.forage,
      luck: lv >= C.PERK_LEVELS.luck,
      shinyBonus: lv >= C.PERK_LEVELS.luck ? C.LUCK_SHINY_BONUS : 0,
    };
  }

  // Destination by the companion's main type (Gen III ids: 5 Ground, 6 Rock, 7 Bug, 8 Ghost, 9 Steel, 10 Fire,
  // 11 Water, 12 Grass, 14 Psychic, 17 Dark). Each destination favours some types in the encounter it may bring.
  C.BIOMES = { sea: [11], forest: [12, 7], cave: [6, 5, 9], volcano: [10], tower: [8, 17, 14], meadow: [1, 3, 13, 2, 4, 15, 16, 18] };
  function expeditionBiome(typeIds) {
    const ty = (typeIds || [])[0];
    for (const b of Object.keys(C.BIOMES)) if (b !== 'meadow' && C.BIOMES[b].includes(ty)) return b;
    return 'meadow';
  }
  const expeditionReady = (p) => !!p && p.food >= C.EXP_MIN_NEED && p.play >= C.EXP_MIN_NEED;
  // What an expedition brings back: experience (share of a level), one item per hour, maybe an encounter
  // (at least uncommon from Lv. 30, sometimes rare from Lv. 60) and a dirtier companion.
  function expeditionReward(lv, hours, rng) {
    rng = rng || Math.random;
    hours = Math.min(C.EXP_MAX_H, Math.max(0, hours));
    return {
      xp: C.EXP_XP_PER_H * hours,
      items: Math.floor(hours),
      encounter: hours >= 1 && rng() < Math.min(1, 0.25 * hours),
      minRarity: lv >= 60 ? (rng() < 0.3 ? 2 : 1) : lv >= 30 ? 1 : 0,
      cleanLoss: C.EXP_CLEAN_LOSS,
    };
  }

  // ---------- Regions ----------
  // The nine regions, one per generation (region i = generation i + 1). You start in Kanto; the others are unlocked
  // one at a time, in any order. Per region: 8 gyms in order, the League (4 + Champion), the rival and the legendary raid.
  C.REGIONS = ['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos', 'alola', 'galar', 'paldea'];
  C.GYMS = 8; C.LEAGUE_SIZE = 5;
  C.REGION_COUNT = Math.min(C.REGIONS.length, CFG.maxGen || 9);   // the 3 of Emerald in the --emerald-only variant
  C.GYM_COST = 3; C.LEAGUE_COST = 20; C.RIVAL_COST = 3; C.UNLOCK_COST = 5;
  C.RAID_COST = 1;                         // after the first win (the first attempts are free)
  C.GYM_REWARD = { candy: 5, typeItems: 5 };
  C.RAID_LEVEL = 100; C.RAID_TEAM = 6;
  C.JOIN_EVERY_MIN = 30; C.JOIN_CHANCE = 0.1; C.JOIN_MAX = 3;   // expeditions: wild Pokémon that may join
  // Routes: one before each gym (0-7), one before the League (8) and one before the raid (9). Unlocked with tokens, then
  // 3 trainers to beat in order, for free. progress: routes[i] = { open, n } (n = trainers beaten).
  C.ROUTE_TRAINERS = 3; C.ROUTE_UNLOCK_COST = 2;
  const newProg = () => ({ badges: 0, league: false, rival: false, legend: 0, routes: [] });   // legend = raids won
  // The state of a route. Saves from before the routes count the ones behind what you already beat as done.
  function routeState(p, i) {
    const r = (p.routes && p.routes[i]) || { open: 0, n: 0 };
    const behind = i < C.GYMS ? i < p.badges : i === C.GYMS ? !!p.league : p.legend > 0;
    return { open: !!(r.open || behind), n: behind ? C.ROUTE_TRAINERS : r.n || 0, done: behind || (r.n || 0) >= C.ROUTE_TRAINERS };
  }
  // The route you are on: the one before the next gym, the League or the raid.
  const routeIndex = (p) => (p.badges < C.GYMS ? p.badges : !p.league ? C.GYMS : C.GYMS + 1);
  // current = the region of the Journey (gyms, League, rival); location = where you are, which drives the encounters (null = none).
  const defaultRegions = () => ({ current: 0, location: 0, unlocked: [0], prog: {} });
  const progOf = (reg, i) => (reg.prog && reg.prog[i == null ? reg.current : i]) || newProg();
  // What can be done now in the current region (open = requirements met; cost in tokens).
  const regionDone = (reg, i) => { const p = progOf(reg, i); return p.badges >= C.GYMS && !!p.league && !!p.rival && p.legend > 0; };
  // Every completed region lets you unlock exactly one more region: the unlocks you can still make.
  const unlockCredits = (reg) => reg.unlocked.filter((i) => regionDone(reg, i)).length - (reg.unlocked.length - 1);
  function regionActions(reg) {
    const i = reg.current, p = progOf(reg, i);
    const done = regionDone(reg, i);
    const ri = routeIndex(p), rs = routeState(p, ri), clear = (n) => routeState(p, n).done;
    return {
      route: Object.assign({ index: ri, cost: C.ROUTE_UNLOCK_COST }, rs),
      gym: { open: p.badges < C.GYMS && clear(p.badges), cost: C.GYM_COST, index: p.badges },
      league: { open: p.badges >= C.GYMS && !p.league && clear(C.GYMS), cost: C.LEAGUE_COST },
      rival: { open: p.league && !p.rival, cost: C.RIVAL_COST },
      raid: { open: p.league && clear(C.GYMS + 1), cost: p.legend > 0 ? C.RAID_COST : 0 },
      // Each completed region gives one unlock, so the world opens up step by step.
      unlock: { open: unlockCredits(reg) > 0 && reg.unlocked.length < C.REGION_COUNT, cost: C.UNLOCK_COST, credits: Math.max(0, unlockCredits(reg)) },
      done,
    };
  }
  // The generations of the unlocked regions (what can show up in encounters).
  const unlockedGens = (reg) => reg.unlocked.map((i) => i + 1);
  // The encounter region option for findEncounter.
  // With a location: 90% its generation, 10% the other unlocked ones. Without: every unlocked generation equally likely.
  const regionOpt = (reg) => ({ gen: reg.location == null ? null : reg.location + 1, unlocked: unlockedGens(reg) });
  // Level of a wild Pokémon that joins an expedition: random, growing with the badges of the region (+5 after the League).
  function joinLevel(prog, rng) {
    rng = rng || Math.random;
    const b = Math.min(C.GYMS, (prog && prog.badges) || 0), lo = 3 + 5 * b, hi = 8 + 6 * b;
    return Math.min(100, lo + Math.floor(rng() * (hi - lo + 1)) + (prog && prog.league ? 5 : 0));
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

  // Type chart of the modern games (ids: 1 Normal, 2 Fighting, 3 Flying, 4 Poison, 5 Ground, 6 Rock, 7 Bug, 8 Ghost,
  // 9 Steel, 10 Fire, 11 Water, 12 Grass, 13 Electric, 14 Psychic, 15 Ice, 16 Dragon, 17 Dark, 18 Fairy): super
  // effective, not very effective and no effect, by attacking type.
  C.TYPE_CHART = {
    1: { s: [], h: [6, 9], z: [8] },
    2: { s: [1, 6, 9, 15, 17], h: [3, 4, 7, 14, 18], z: [8] },
    3: { s: [2, 7, 12], h: [6, 9, 13], z: [] },
    4: { s: [12, 18], h: [4, 5, 6, 8], z: [9] },
    5: { s: [4, 6, 9, 10, 13], h: [7, 12], z: [3] },
    6: { s: [3, 7, 10, 15], h: [2, 5, 9], z: [] },
    7: { s: [12, 14, 17], h: [2, 3, 4, 8, 9, 10, 18], z: [] },
    8: { s: [8, 14], h: [17], z: [1] },
    9: { s: [6, 15, 18], h: [9, 10, 11, 13], z: [] },
    10: { s: [7, 9, 12, 15], h: [6, 10, 11, 16], z: [] },
    11: { s: [5, 6, 10], h: [11, 12, 16], z: [] },
    12: { s: [5, 6, 11], h: [3, 4, 7, 9, 10, 12, 16], z: [] },
    13: { s: [3, 11], h: [12, 13, 16], z: [5] },
    14: { s: [2, 4], h: [9, 14], z: [17] },
    15: { s: [3, 5, 12, 16], h: [9, 10, 11, 15], z: [] },
    16: { s: [16], h: [9], z: [18] },
    17: { s: [8, 14], h: [2, 17, 18], z: [] },
    18: { s: [2, 16, 17], h: [4, 9, 10], z: [] },
  };
  function typeMult(atk, defTypes) {
    const e = C.TYPE_CHART[atk];
    let m = 1;
    for (const d of defTypes || []) m *= e.z.includes(d) ? 0 : e.s.includes(d) ? 2 : e.h.includes(d) ? 0.5 : 1;
    return m;
  }
  // The attacker uses the best of its own types against the defender.
  const typeEff = (atkTypes, defTypes) => Math.max.apply(null, (atkTypes && atkTypes.length ? atkTypes : [1]).map((a) => typeMult(a, defTypes)));
  // A trainer: three slots with type, level and the minimum rarity of the species to pick. The caller fills in species.
  function makeTrainer(rank, rng) {
    rng = rng || Math.random;
    const theme = 1 + Math.floor(rng() * 18), other = 1 + Math.floor(rng() * 18);
    const base = 8 + 3 * rank, lvl = (x) => Math.max(1, Math.min(100, x));
    const floorR = Math.min(2, Math.floor(rank / 10)), last = Math.max(floorR, Math.min(3, Math.floor(rank / 6)));
    return { theme, slots: [
      { type: theme, lv: lvl(base - 1), minRarity: floorR },
      { type: other, lv: lvl(base), minRarity: floorR },
      { type: theme, lv: lvl(base + 2), minRarity: last },
    ] };
  }
  // After a Training battle: an item for a win and a type item every 5 wins (wins: all the wins so far, this one included).
  const battleReward = (win, wins) => ({ item: win, typeItem: win && wins > 0 && wins % 5 === 0 });

  // What the companion needs most right now (the speech bubble): hungry, dirty, bored, sleepy, or null.
  function needOf(p, nightNow, sleeping) {
    if (!p || sleeping) return null;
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
    function types(id) {
      const t = raw(id).t || [];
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
      if (!p) return null;
      const ready = evoInfo(p, pets).open.filter((x) => p.lv >= x[1]);
      return ready.length ? pickOne(ready)[0] : null;
    }

    // ---------- Opponents ----------
    // The level of the gyms, the League and the rival: the average of your best six Pokémon, rounded.
    const bestLevel = (pets, n) => {
      const lv = pets.map((p) => p.lv).sort((a, b) => b - a).slice(0, n || 6);
      return lv.length ? Math.round(lv.reduce((a, b) => a + b, 0) / lv.length) : 5;
    };
    // Experience of a battle, in levels. The games' formula (Generation V onwards, the whole amount to each Pokémon that
    // fought): points = floor(base * foeLevel / 5 * ((2 * foeLevel + 10) / (foeLevel + level + 10)) ^ 2.5) + 1, where
    // base is the experience yield of the defeated species; the points become levels on the Medium Fast curve (level³).
    // A strong foe gives a lot to a low level and almost nothing to a Pokémon at its level or above; 100 gains nothing.
    const baseExp = (id) => { const d = raw(id); return d.x || Math.round((d.s || []).reduce((a, b) => a + b, 0) * 0.4); };
    function battleXp(foeId, foeLv, lv) {
      const pts = Math.floor(baseExp(foeId) * foeLv / 5 * Math.pow((2 * foeLv + 10) / (foeLv + lv + 10), 2.5)) + 1;
      return Math.max(0, Math.min(100, Math.cbrt(lv * lv * lv + pts)) - lv);
    }
    // The form a species has at a level: follows the evolutions that open at or below it (a branch is picked from the
    // species number, so the same team always comes out the same). With a generation it never evolves past it.
    function formAt(id, lv, gen) {
      for (let guard = 0; guard < 4; guard++) {
        const list = raw(id).e || [];
        if (!list.length) break;
        const pick = list[id % list.length];
        if ((list.length > 1 ? C.BRANCH_LEVEL : pick[1]) > lv) break;
        if (gen && raw(pick[0]).g !== gen) break;
        id = pick[0];
      }
      return id;
    }
    // The level at which a species shows up: 1 for a base form, else the level its pre-evolution evolves at.
    function firstLevel(id) {
      let lv = 1;
      for (let guard = 0; guard < 4; guard++) {
        const from = raw(id).f;
        if (!from) break;
        const list = raw(from).e || [], e = list.find((x) => x[0] === id);
        lv = Math.max(lv, list.length > 1 ? C.BRANCH_LEVEL : e ? e[1] : 1);
        id = from;
      }
      return lv;
    }
    // The species of a generation that are not legendary, at any stage, with a type (any type if there is none).
    const themeSpecies = (gen, type) => {
      const out = [];
      for (let id = 1; id <= C.MAX_ID; id++) {
        const d = raw(id);
        if (!d.l && (!gen || d.g === gen) && (!type || (d.t || []).includes(type))) out.push(id);
      }
      return out;
    };
    const rootOf = (id) => { for (let guard = 0; guard < 4 && raw(id).f; guard++) id = raw(id).f; return id; };
    // The types of the three trainers of a route: the theme of the next fight, then two more. A type the generation has
    // too few species of (no Dark in Kanto) moves on to the next one, so a team can always be filled.
    function routeThemes(region, ri) {
      const th = ri < C.GYMS ? region.gyms[ri][0] : ri === C.GYMS ? region.league[4][0] : types(region.legend)[0];
      // 4 evolution lines at least: a team of 4 never has two forms of the same line.
      const ok = (ty) => { for (let k = 0; k < 18; k++, ty = ty % 18 + 1) if (new Set(themeSpecies(region.gen, ty).map(rootOf)).size >= 4) return ty; return th; };
      return [th, (th * 7 + 3) % 18 + 1, (th * 5 + 11) % 18 + 1].map(ok);
    }
    // A trainer's team brought to a level: every member of the original team (if it is of the generation) is at least
    // at its original level and evolved to the form it has there, and the team is filled up to "size" with species of
    // the theme type drawn with a seed, so a team never changes between tries. Never leaves the generation.
    // o: { level, size, type, gen, seed }
    function scaleTeam(team, o) {
      const out = team.filter(([id]) => !o.gen || raw(id).g === o.gen).map(([id, lv]) => { const l = Math.min(100, Math.max(lv, o.level)); return { id: formAt(id, l, o.gen), lv: l }; });
      let x = (o.seed || 1) >>> 0;
      const rnd = () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; };
      const l = Math.min(100, o.level), all = themeSpecies(o.gen, o.type);
      // Species that are already around at this level; if there are none (a type of evolved forms only), any of them.
      const used = new Set(out.map((m) => m.id));
      const fill = (ids) => {
        const pool = ids.filter((id) => firstLevel(id) <= l), from = pool.length ? pool : ids;
        for (let guard = 0; out.length < (o.size || 0) && from.length && guard < 200; guard++) {
          const f = formAt(from[Math.floor(rnd() * from.length)], l, o.gen);
          if (used.has(f)) continue;
          used.add(f);
          out.push({ id: f, lv: l });
        }
      };
      fill(all);
      if (out.length < (o.size || 0)) fill(themeSpecies(o.gen));   // a type with few species: any species of the generation
      return out;
    }

    // ---------- Encounters ----------
    // Draws a base form, weighted by rarity (and by type for weather and time of day).
    // With a region ({ gen, unlocked: [generations] }): 90% species of the region's generation, 10% of the other
    // unlocked ones; legendary and mythical species only come from the region's own generation. Without gen (no
    // location) one unlocked generation is drawn with equal odds, legendaries included.
    let byRarity = null;
    function rollSpecies(minRarity, onlyType, boost, region) {
      if (!byRarity) {
        byRarity = [[], [], [], []];
        for (let id = 1; id <= C.MAX_ID; id++) if (!raw(id).f) byRarity[rarity(id)].push(id);
      }
      boost = onlyType ? [] : (boost || []);
      let gens = null, foreign = false;
      if (region && region.gen) {
        const others = (region.unlocked || []).filter((g) => g !== region.gen);
        if (!others.length || minRarity >= 3 || random() >= C.OTHER_GEN_ODDS) gens = [region.gen];
        else { gens = others; foreign = true; }
      } else if (region && region.unlocked && region.unlocked.length) {
        gens = [region.unlocked[Math.floor(random() * region.unlocked.length)]];   // no location: one unlocked generation, all equal
      }
      const pool = byRarity.map((l, r) => l.filter((id) => (!onlyType || types(id).includes(onlyType))
        && (!gens || (gens.includes(raw(id).g || 1) && !(foreign && r === 3)))));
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
    // opts: { minRarity, type, shinyPct, onlyNew, boost, region }
    function findEncounter(opts, pets) {
      opts = opts || {};
      const pct = Math.max(0, Math.min(100, opts.shinyPct || 0));
      if (opts.onlyNew) {
        for (let i = 0; i < 2000; i++) {
          const id = rollSpecies(opts.minRarity || 0, opts.type, opts.boost, opts.region);
          if (id == null) break;
          const form = rollForm(id);
          const shinyRoll = random() * 100 < pct;
          if (!owns(pets, id, false, form)) return { id, form, shiny: shinyRoll && !owns(pets, id, true, form), dup: false };
          if (shinyRoll && !owns(pets, id, true, form)) return { id, form, shiny: true, dup: false };
        }
      }
      // If no species exists at that rarity/type, step one rarity down.
      for (let m = opts.minRarity || 0; m >= 0; m--) {
        const id = rollSpecies(m, opts.type, opts.boost, opts.region);
        if (id == null) continue;
        const form = rollForm(id);
        const shiny = random() * 100 < pct;
        return { id, form, shiny, dup: owns(pets, id, shiny, form) };
      }
      return null;
    }

    return { rarity, types, pickOne, pickWeighted, autoEvery, growing, owns, evoInfo, readyEvolution, rollSpecies, findEncounter, bestLevel, battleXp, formAt, scaleTeam, themeSpecies, routeThemes };
  }

  return {
    C, UNOWN, CASTFORM, DEOXYS, ENTRIES, newProg, routeState, defaultRegions, progOf, regionActions, regionOpt, joinLevel, formsOf, normForm, entryKey, castformForm, boostTypes, isNightHour, needOf, careMult, xpMult, medalOf, companionPerks, expeditionBiome, expeditionReady, expeditionReward, safariStart, safariOdds, safariTurn, typeMult, typeEff, makeTrainer, battleReward,
    dayStr, restKey, streakNow, shinyPct, focusReward, fmtDur, clamp, xpNeed, addTally, create,
  };
});
