// Unit tests for the game rules in web/core.js. Run with:  node --test tests/
// They use a small fake species table, so they need no downloaded sprites or data.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../web/core.js');

// A random source that returns the given values in order (then repeats the last one).
function seq(...values) {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

// Fake dex: 386 common Normal species with no evolutions, plus a few hand-made ones.
function fakeDex() {
  const dex = Array.from({ length: K.C.MAX_ID }, () => ({ r: 0, f: 0, e: [], t: [1] }));
  const set = (id, v) => { dex[id - 1] = Object.assign({ r: 0, f: 0, e: [], t: [1] }, v); };
  set(10, { r: 1, e: [[11, 7]], t: [7] });                       // single evolution at level 7
  set(11, { r: 1, f: 10, t: [7] });
  set(133, { r: 2, e: [[134, 28], [135, 28], [136, 28]] });       // three branches
  set(134, { r: 2, f: 133, t: [11] });
  set(135, { r: 2, f: 133, t: [13] });
  set(136, { r: 2, f: 133, t: [10] });
  set(144, { r: 3, t: [15, 3] });                                // legendary
  set(35, { r: 1, t: [18] });                                    // pure Fairy
  return dex;
}
const pet = (id, extra) => Object.assign({ uid: 'p' + id, id, shiny: false, lv: 5, food: 70, play: 70, ko: false }, extra);

test('the collection has 1053 entries: 1025 species, 27 extra Unown and Deoxys Speed', () => {
  assert.equal(K.ENTRIES.length, 1053);
  assert.equal(K.C.MILESTONES[K.C.MILESTONES.length - 1].n, 1053);
  assert.equal(K.ENTRIES.filter((e) => e.id === K.UNOWN).length, 28);
  assert.deepEqual(K.formsOf(K.DEOXYS), [null, 'speed']);
});

test('entry keys and normalised forms', () => {
  assert.equal(K.entryKey(25), '25');
  assert.equal(K.entryKey(201, 'qm'), '201-qm');
  assert.equal(K.normForm(201, undefined), 'a');
  assert.equal(K.normForm(25, 'x'), null);
});

test('Castform follows the weather code and the time of day', () => {
  assert.equal(K.castformForm(null, 12), null);
  assert.equal(K.castformForm(0, 12), 'sunny');
  assert.equal(K.castformForm(0, 22), null);            // clear but night: normal form
  assert.equal(K.castformForm(63, 12), 'rainy');
  assert.equal(K.castformForm(95, 3), 'rainy');
  assert.equal(K.castformForm(73, 12), 'snowy');
  assert.equal(K.castformForm(3, 12), null);
});

test('weather and night favour types', () => {
  assert.deepEqual(K.boostTypes(0, 12), [10, 12, 5]);
  assert.deepEqual(K.boostTypes(61, 12), [11, 13, 7]);
  assert.deepEqual(K.boostTypes(96, 12), [13, 11, 7]);
  assert.deepEqual(K.boostTypes(45, 22), [8, 14, 17]);  // fog at night: Ghost is not repeated
  assert.deepEqual(K.boostTypes(null, 12), []);
});

test('night hours wrap around midnight', () => {
  const s = { nightFrom: 23, nightTo: 7 };
  assert.ok(K.isNightHour(s, 23));
  assert.ok(K.isNightHour(s, 3));
  assert.ok(!K.isNightHour(s, 7));
  assert.ok(!K.isNightHour(s, 12));
  assert.ok(K.isNightHour({ nightFrom: 1, nightTo: 5 }, 2));
  assert.ok(!K.isNightHour({ nightFrom: 5, nightTo: 5 }, 5));   // same hour: never night
});

test('streak and shiny odds', () => {
  const s = { count: 5, lastDay: '2026-06-09' };
  assert.equal(K.streakNow(s, '2026-06-10', '2026-06-09'), 5);
  assert.equal(K.streakNow(s, '2026-06-11', '2026-06-10'), 0);
  assert.equal(K.shinyPct(2, 0), 2);
  assert.ok(Math.abs(K.shinyPct(2, 5) - 2.5) < 1e-9);
  assert.equal(K.shinyPct(2, 100), 4);                  // capped at +2%
});

test('focus rewards grow with the minutes', () => {
  assert.deepEqual(K.focusReward(4.9, 0), { minutes: 0, xp: 0, play: 0, items: 0 });   // too short
  const r = K.focusReward(25.7, 0);
  assert.equal(r.minutes, 25);
  assert.ok(Math.abs(r.xp - 0.4) < 1e-9);                // 25 minutes = 40% of a level, as before
  assert.equal(r.play, 20);
  assert.equal(r.items, 0);
  assert.equal(K.focusReward(30, 80).items, 1);           // 80 + 30 crosses 100
  assert.equal(K.focusReward(100, 0).items, 1);
  assert.equal(K.focusReward(150, 60).items, 2);          // 60 -> 210
  assert.equal(K.focusReward(600, 0).minutes, 180);       // capped at 3 hours
});

test('rewards are counted by key', () => {
  const map = new Map();
  let built = 0;
  const make = () => { built++; return { name: 'Rare Candy' }; };
  K.addTally(map, 'item:candy', make);
  K.addTally(map, 'item:candy', make, 4);
  K.addTally(map, 'type:10', () => ({ name: 'Charcoal' }));
  assert.equal(built, 1);                                 // the entry is built only once per key
  assert.equal(map.get('item:candy').n, 5);
  assert.equal(map.get('item:candy').name, 'Rare Candy');
  assert.equal(map.get('type:10').n, 1);
  assert.equal(map.size, 2);
});

test('formatting and levels', () => {
  assert.equal(K.fmtDur(45 * 60000), '45m');
  assert.equal(K.fmtDur(125 * 60000), '2h 05m');
  assert.equal(K.fmtDur(-1), '0m');
  assert.equal(K.xpNeed(5), 40);
  assert.equal(K.clamp(140), 100);
  assert.equal(K.clamp(-3), 0);
});

test('rarity: starter lines count as common; Fairy is a real type', () => {
  const R = K.create(fakeDex());
  assert.equal(R.rarity(133), 2);
  assert.equal(R.rarity(4), 0);
  assert.deepEqual(R.types(35), [18]);
  assert.equal(R.rarity(906), 0);      // Sprigatito: starter of the ninth region
  assert.deepEqual(R.types(144), [15, 3]);
});

test('automatic growth gets slower with level and rarity', () => {
  const R = K.create(fakeDex());
  assert.equal(R.autoEvery(pet(1, { lv: 5 })), 1.5 * K.C.HOUR);
  assert.equal(R.autoEvery(pet(1, { lv: 20 })), 3 * K.C.HOUR);
  assert.equal(R.autoEvery(pet(133, { lv: 20 })), 9 * K.C.HOUR);   // rare: base 3 h
  assert.ok(R.growing(pet(1)));
  assert.ok(!R.growing(pet(1, { food: 10 })));
});

test('single evolution happens at its level', () => {
  const R = K.create(fakeDex());
  const p = pet(10, { lv: 6 });
  assert.equal(R.readyEvolution(p, [p]), null);
  p.lv = 7;
  assert.equal(R.readyEvolution(p, [p]), 11);
});

test('branching evolutions skip branches you already own', () => {
  const R = K.create(fakeDex(), seq(0));
  const p = pet(133, { lv: 20 });
  const owned = pet(134);
  const info = R.evoInfo(p, [p, owned]);
  assert.equal(info.level, K.C.BRANCH_LEVEL);
  assert.deepEqual(info.open.map((x) => x[0]), [135, 136]);
  assert.deepEqual(info.blocked, [134]);
  assert.equal(R.readyEvolution(p, [p, owned]), 135);
  const all = [p, pet(134), pet(135), pet(136)];
  assert.equal(R.readyEvolution(p, all), null);
  // A shiny version of a branch does not block the normal one.
  assert.equal(R.evoInfo(p, [p, pet(134, { shiny: true })]).open.length, 3);
});

test('encounters: duplicates and shiny rolls', () => {
  // random: rarity roll, species roll, shiny roll
  const R = K.create(fakeDex(), seq(0, 0, 0.5));
  const found = R.findEncounter({ shinyPct: 2 }, [pet(1)]);
  assert.equal(found.id, 1);
  assert.equal(found.shiny, false);
  assert.equal(found.dup, true);                          // already owned

  const R2 = K.create(fakeDex(), seq(0, 0, 0.001));
  const shiny = R2.findEncounter({ shinyPct: 2 }, [pet(1)]);
  assert.equal(shiny.shiny, true);
  assert.equal(shiny.dup, false);                         // owned only as non-shiny
});

test('encounters: minimum rarity and type filters', () => {
  const R = K.create(fakeDex(), seq(0.5));
  assert.equal(R.findEncounter({ minRarity: 3 }, []).id, 144);
  assert.equal(R.rollSpecies(0, 15), 144);                // the only Ice species
  assert.equal(R.rollSpecies(0, 16), null);               // no Dragon species in the fake dex
  // Evolved species never show up in the wild.
  for (let i = 0; i < 200; i++) assert.notEqual(K.create(fakeDex()).rollSpecies(1, 7), 11);
});

test('Master Ball (onlyNew) finds something you do not own', () => {
  const R = K.create(fakeDex());
  const found = R.findEncounter({ minRarity: 3, onlyNew: true }, []);
  assert.equal(found.id, 144);
  assert.equal(found.dup, false);
  const again = R.findEncounter({ minRarity: 3, onlyNew: true, shinyPct: 0 }, [pet(144)]);
  assert.equal(again.dup, true);                          // nothing new left at that rarity
});

test('weighted picks respect the weights', () => {
  const R = K.create(fakeDex(), seq(0.99));
  assert.equal(R.pickWeighted({ a: 1, b: 1, c: 98 }), 'c');
  const R2 = K.create(fakeDex(), seq(0));
  assert.equal(R2.pickWeighted(K.C.ITEM_WEIGHTS, ['master', 'candy']), 'master');
  const total = Object.values(K.C.GIFT_ODDS).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(total - 100) < 1e-9);                // morning gift odds add up to 100%
});

test('the companion shows its most urgent need', () => {
  const p = (o) => Object.assign({ food: 80, play: 80, clean: 80, ko: false }, o);
  assert.equal(K.needOf(p({ food: 30, clean: 10 })), 'hungry');
  assert.equal(K.needOf(p({ clean: 30, play: 10 })), 'dirty');
  assert.equal(K.needOf(p({ play: 20 })), 'bored');
  assert.equal(K.needOf(p()), null);
  assert.equal(K.needOf({ food: 80, play: 80 }), null);   // old saves have no cleanliness yet
});

test('medals and companion perks follow the level', () => {
  assert.deepEqual([0, 24, 25, 49, 50, 74, 75, 99, 100, 140].map(K.medalOf), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  assert.equal(K.medalOf(undefined), 0);
  const p = K.companionPerks;
  assert.deepEqual([p(24).affinity, p(25).affinity], [false, true]);
  assert.deepEqual([p(49).wildRare, p(50).wildRare], [0, K.C.WILD_RARE_CHANCE]);   // Lv. 50: a rarer "!"
  assert.equal(p(50).wildEvery, K.C.WILD_EVERY);
  assert.deepEqual([p(74).forage, p(75).forage], [false, true]);
  assert.deepEqual([p(99).shinyBonus, p(100).shinyBonus], [0, 1]);
  assert.equal(p(100).affinity && p(100).insight && p(100).forage && p(100).luck, true);
});

test('expeditions: destination, readiness and rewards', () => {
  assert.equal(K.expeditionBiome([11]), 'sea');
  assert.equal(K.expeditionBiome([12, 4]), 'forest');
  assert.equal(K.expeditionBiome([6, 5]), 'cave');
  assert.equal(K.expeditionBiome([10, 3]), 'volcano');
  assert.equal(K.expeditionBiome([8]), 'tower');
  assert.equal(K.expeditionBiome([1]), 'meadow');
  assert.equal(K.expeditionBiome([]), 'meadow');
  const ok = { food: 30, play: 31 };
  assert.equal(K.expeditionReady(ok), true);
  assert.equal(K.expeditionReady(Object.assign({}, ok, { food: 29 })), false);
  assert.equal(K.expeditionReady(null), false);
  const low = () => 0, high = () => 0.99;
  assert.deepEqual(K.expeditionReward(10, 2, low), { xp: 2, items: 2, encounter: true, minRarity: 0, cleanLoss: 30 });
  assert.equal(K.expeditionReward(10, 1, high).encounter, false);   // 25% for one hour
  assert.equal(K.expeditionReward(10, 4, high).encounter, true);    // always for four hours
  assert.equal(K.expeditionReward(30, 1, high).minRarity, 1);
  assert.equal(K.expeditionReward(60, 1, low).minRarity, 2);
  assert.equal(K.expeditionReward(60, 1, high).minRarity, 1);
  // no fixed length: partial hours count, under one hour there is no item or encounter, and 12 hours is the cap
  assert.deepEqual([K.expeditionReward(10, 0.75, low).items, K.expeditionReward(10, 0.75, low).encounter, K.expeditionReward(10, 2.9, low).items], [0, false, 2]);
  assert.equal(K.expeditionReward(10, 100, low).items, K.C.EXP_MAX_H);
  assert.equal(K.expeditionReward(10, 100, low).xp, K.C.EXP_XP_PER_H * K.C.EXP_MAX_H);
});

test('type chart and battle rules', () => {
  assert.equal(K.typeMult(11, [10]), 2);          // Water vs Fire
  assert.equal(K.typeMult(11, [10, 5]), 4);       // Water vs Fire/Ground
  assert.equal(K.typeMult(10, [11]), 0.5);
  assert.equal(K.typeMult(1, [8]), 0);            // Normal vs Ghost
  assert.equal(K.typeMult(13, [5]), 0);           // Electric vs Ground
  assert.equal(K.typeMult(8, [9]), 1);            // modern chart: Ghost and Dark no longer resisted by Steel
  assert.equal(K.typeMult(16, [18]), 0);          // Dragon vs Fairy
  assert.equal(K.typeMult(18, [16]), 2);          // Fairy vs Dragon
  assert.equal(K.typeMult(9, [18]), 2);           // Steel vs Fairy
  assert.equal(K.typeEff([1, 11], [10]), 2);      // best of its own types
  assert.equal(K.typeEff([], [10]), 1);              // no types: treated as Normal
  // Every chart entry only names real types
  for (const a of Object.keys(K.C.TYPE_CHART)) for (const k of ['s', 'h', 'z']) for (const d of K.C.TYPE_CHART[a][k]) assert.ok(d >= 1 && d <= 18);
});

test('every type is favoured by some weather condition', () => {
  const seen = new Set();
  const cases = [];
  for (const code of [0, 1, 2, 3, 45, 61, 73, 95]) cases.push([code, 12, 15, 5]);
  cases.push([2, 12, 2, 5], [2, 12, 15, 40], [2, 23, 15, 5]);   // cold, wind and night on their own
  for (const [code, hour, temp, wind] of cases) for (const ty of K.boostTypes(code, hour, temp, wind)) seen.add(ty);
  assert.equal(seen.size, 18);
  // Rome never snows but gets cold: below 5 degrees Ice is favoured, at 5 it is not
  assert.ok(K.boostTypes(3, 12, 4.9, 5).includes(15));
  assert.ok(!K.boostTypes(3, 12, 5, 5).includes(15));
  // Wind favours Flying and Dragon, a calm day does not
  assert.deepEqual(K.boostTypes(3, 12, 15, 30).filter((x) => x === 3 || x === 16), [3, 16]);
  assert.deepEqual(K.boostTypes(3, 12, 15, 29).filter((x) => x === 3 || x === 16), []);
  // Old weather without temperature and wind still works
  assert.deepEqual(K.boostTypes(0, 12, null, null), [10, 12, 5]);
});

test('experience multiplier from care and weather', () => {
  const p = (a, b, c) => ({ food: a, play: b, clean: c });
  assert.equal(K.careMult(p(100, 100, 100)), 1.5);
  assert.equal(K.careMult(p(76, 76, 76)), 1.5);
  assert.equal(K.careMult(p(75, 75, 75)), 1);     // exactly 75 is still normal
  assert.equal(K.careMult(p(50, 50, 50)), 1);
  assert.equal(K.careMult(p(25, 25, 25)), 1);     // exactly 25 is still normal
  assert.equal(K.careMult(p(24, 24, 24)), 0.5);
  assert.equal(K.careMult(p(100, 100, 25)), 1);   // 75 on average
  assert.equal(K.careMult({ food: 100, play: 100 }), 1.5);   // old saves have no cleanliness: counts as clean
  assert.equal(K.xpMult(p(50, 50, 50, 50), true), 1.2);
  assert.ok(Math.abs(K.xpMult(p(100, 100, 100, 100), true) - 1.8) < 1e-9);
  assert.equal(K.xpMult(p(10, 10, 10, 10), true), 0.6);
});

// ---------- Regions ----------
test('region actions: gyms in order, league after 8 badges, unlock needs everything', () => {
  const reg = K.defaultRegions();
  let a = K.regionActions(reg);
  // The route before the first gym is locked: the gym is closed until its 3 trainers are beaten
  assert.deepEqual([a.route.index, a.route.open, a.route.cost, a.gym.open, a.gym.index, a.gym.cost], [0, false, 2, false, 0, 3]);
  reg.prog[0] = K.newProg();
  reg.prog[0].routes[0] = { open: 1, n: 2 };
  assert.equal(K.regionActions(reg).gym.open, false);
  reg.prog[0].routes[0] = { open: 1, n: 3 };
  a = K.regionActions(reg);
  assert.deepEqual([a.route.done, a.gym.open, a.league.open, a.rival.open, a.raid.open, a.unlock.open], [true, true, false, false, false, false]);
  // Saves from before the routes: what is behind the badges counts as done, the route to the League is still to do
  reg.prog[0] = { badges: 8, league: false, rival: false, legend: 0 };
  a = K.regionActions(reg);
  assert.deepEqual([a.route.index, a.route.done, a.gym.open, a.league.open, a.league.cost, a.rival.open], [8, false, false, false, 20, false]);
  reg.prog[0].leagueTry = true;   // the first try is paid: the others cost a rematch
  assert.equal(K.regionActions(reg).league.cost, 1);
  reg.prog[0].leagueTry = false;
  reg.prog[0].routes = [];
  reg.prog[0].routes[8] = { open: 1, n: 3 };
  a = K.regionActions(reg);
  assert.deepEqual([a.league.open, a.rival.open], [true, false]);
  reg.prog[0].league = true;
  a = K.regionActions(reg);
  assert.deepEqual([a.route.index, a.raid.open, a.rival.open], [9, false, true]);   // the raid needs its own route
  reg.prog[0].routes[9] = { open: 1, n: 3 };
  a = K.regionActions(reg);
  assert.deepEqual([a.rival.open, a.raid.open, a.raid.cost, a.unlock.open], [true, true, 0, false]);
  Object.assign(reg.prog[0], { rival: true, legend: 1 });
  a = K.regionActions(reg);
  assert.deepEqual([a.raid.cost, a.unlock.open, a.unlock.cost, a.done], [1, true, 5, true]);
  reg.unlocked = K.C.REGIONS.map((_, i) => i);
  assert.equal(K.regionActions(reg).unlock.open, false);   // all regions are already open
});

test('each completed region lets you unlock only one more', () => {
  const reg = K.defaultRegions();
  const finish = (i) => { reg.prog[i] = { badges: 8, league: true, rival: true, legend: 1 }; };
  assert.equal(K.regionActions(reg).unlock.open, false);
  finish(0);
  assert.equal(K.regionActions(reg).unlock.open, true);
  assert.equal(K.regionActions(reg).unlock.credits, 1);
  reg.unlocked.push(1);                                      // the credit is spent
  assert.equal(K.regionActions(reg).unlock.open, false);
  reg.current = 0;                                           // going back to the finished region gives no other credit
  assert.equal(K.regionActions(reg).unlock.open, false);
  finish(1);
  assert.equal(K.regionActions(reg).unlock.open, true);
  reg.unlocked.push(2);
  assert.equal(K.regionActions(reg).unlock.open, false);
});

test('encounters: 90% from the region generation, 10% from other unlocked ones, legends only at home', () => {
  const dex = [];
  for (let id = 1; id <= K.C.MAX_ID; id++) dex.push({ r: 0, f: 0, e: [], t: [1], g: id <= 100 ? 1 : id <= 200 ? 2 : 3, l: 0 });
  dex[149].r = 3; dex[149].l = 1; dex[149].g = 2;          // id 150: a legendary of generation 2
  dex[9].r = 3; dex[9].l = 1; dex[9].g = 1;                // id 10: a legendary of generation 1
  const gen = (id) => dex[id - 1].g;
  const region = { gen: 1, unlocked: [1, 2] };
  // random() >= 0.1 picks the home generation, < 0.1 another one
  const home = K.create(dex, seq(0.5, 0.5, 0.5, 0.5, 0.5));
  for (let i = 0; i < 5; i++) assert.equal(gen(home.rollSpecies(0, null, null, region)), 1);
  const away = K.create(dex, seq(0.05, 0.4, 0.5, 0.3, 0.7));
  const id = away.rollSpecies(0, null, null, region);
  assert.notEqual(gen(id), 1);
  assert.equal(dex[id - 1].l, 0);                          // never a foreign legendary
  // asking for a legendary always stays at home
  const rare = K.create(dex, seq(0.05, 0.5, 0.5, 0.5));
  assert.equal(rare.rollSpecies(3, null, null, region), 10);
  // only one region unlocked: always home
  const solo = K.create(dex, seq(0.01, 0.5, 0.5));
  assert.equal(gen(solo.rollSpecies(0, null, null, { gen: 2, unlocked: [2] })), 2);
});

test('location: chosen region drives the encounters, no location draws the unlocked generations equally', () => {
  const reg = K.defaultRegions();
  assert.deepEqual(K.regionOpt(reg), { gen: 1, unlocked: [1] });
  reg.unlocked.push(1);
  reg.location = 1;                                          // the Journey region (current) stays Kanto
  assert.deepEqual(K.regionOpt(reg), { gen: 2, unlocked: [1, 2] });
  reg.location = null;
  assert.deepEqual(K.regionOpt(reg), { gen: null, unlocked: [1, 2] });
  const dex = [];
  for (let id = 1; id <= K.C.MAX_ID; id++) dex.push({ r: 0, f: 0, e: [], t: [1], g: id <= 100 ? 1 : id <= 200 ? 2 : 3, l: 0 });
  dex[149].r = 3; dex[149].l = 1; dex[149].g = 2;          // id 150: a legendary of generation 2
  const gen = (id) => dex[id - 1].g;
  const opt = K.regionOpt(reg);
  // the first random() picks the generation (0.1 -> first unlocked, 0.9 -> second), never one that is not unlocked
  assert.equal(gen(K.create(dex, seq(0.1, 0.5, 0.5, 0.5)).rollSpecies(0, null, null, opt)), 1);
  assert.equal(gen(K.create(dex, seq(0.9, 0.5, 0.5, 0.5)).rollSpecies(0, null, null, opt)), 2);
  // legendaries are allowed from any unlocked generation
  assert.equal(K.create(dex, seq(0.9, 0.5, 0.5, 0.5)).rollSpecies(3, null, null, opt), 150);
});

test('wild Pokémon joining an expedition: level grows with the badges of the region', () => {
  assert.equal(K.joinLevel({ badges: 0, league: false }, () => 0), 3);
  assert.equal(K.joinLevel({ badges: 0, league: false }, () => 0.999), 8);
  assert.equal(K.joinLevel({ badges: 8, league: false }, () => 0), 43);
  assert.equal(K.joinLevel({ badges: 8, league: false }, () => 0.999), 56);
  assert.equal(K.joinLevel({ badges: 8, league: true }, () => 0.999), 61);
  assert.equal(K.joinLevel(null, () => 0), 3);
  assert.ok(K.joinLevel({ badges: 8, league: true }, () => 0.999) <= 100);
});

test('opponents: level of your best six, evolved forms and teams filled with the type', () => {
  const dex = fakeDex();
  dex[3 - 1] = Object.assign({}, dex[3 - 1], { f: 1, t: [11], g: 1 });
  dex[1 - 1] = Object.assign({}, dex[1 - 1], { e: [[2, 16]], t: [11], g: 1 });
  dex[2 - 1] = Object.assign({}, dex[2 - 1], { f: 1, e: [[3, 32]], t: [11], g: 1 });
  for (const id of [10, 11, 12]) dex[id - 1] = Object.assign({}, dex[id - 1], { f: 0, e: [], t: [11], g: 1 });
  const R = K.create(dex);
  // the best six, rounded; fewer than six counts what there is; nothing at all is Lv. 5
  assert.equal(R.bestLevel([100, 80, 60, 40, 20, 10, 1].map((lv) => ({ lv }))), 52);
  assert.equal(R.bestLevel([{ lv: 30 }, { lv: 31 }]), 31);
  assert.equal(R.bestLevel([]), 5);
  // forms follow the levels
  assert.deepEqual([R.formAt(1, 15), R.formAt(1, 16), R.formAt(1, 40)], [1, 2, 3]);
  // never below the original level, 100 at most; evolved to the form of that level
  assert.deepEqual(R.scaleTeam([[1, 12]], { level: 5 }), [{ id: 1, lv: 12 }]);
  assert.deepEqual(R.scaleTeam([[1, 12]], { level: 40 }), [{ id: 3, lv: 40 }]);
  assert.equal(R.scaleTeam([[1, 12]], { level: 400 })[0].lv, 100);
  // filled up to the size with species of the type and of the generation, always the same for the same seed
  const a = R.scaleTeam([[1, 12]], { level: 40, size: 3, type: 11, gen: 1, seed: 7 });
  assert.equal(a.length, 3);
  assert.ok(a.every((m) => m.lv >= 12));
  assert.deepEqual(a, R.scaleTeam([[1, 12]], { level: 40, size: 3, type: 11, gen: 1, seed: 7 }));
  assert.equal(new Set(a.map((m) => m.id)).size, 3);   // no repeats
  // a team that is already big enough does not grow
  assert.equal(R.scaleTeam([[10, 5], [11, 5], [12, 5]], { level: 5, size: 2, type: 11, gen: 1 }).length, 3);
});

test('balance constants: the "!" every 30 minutes, the raid at Lv. 100, a bigger League price', () => {
  assert.deepEqual([K.C.WILD_EVERY, K.C.RAID_LEVEL, K.C.LEAGUE_COST], [30 * 60 * 1000, 100, 20]);
  assert.deepEqual([K.companionPerks(49).wildRare, K.companionPerks(50).wildRare], [0, K.C.WILD_RARE_CHANCE]);
});

test('battle experience: a strong foe gives a lot to a low level and almost nothing to a high one', () => {
  const dex = fakeDex();
  dex[6 - 1] = Object.assign({}, dex[6 - 1], { x: 240 });   // a Charizard-like yield
  dex[1 - 1] = Object.assign({}, dex[1 - 1], { x: 64 });
  dex[2 - 1] = Object.assign({}, dex[2 - 1], { s: [100, 100, 100, 100, 100, 100] });   // no yield: from the stats
  const R = K.create(dex);
  const g = (id, foe, lv) => Math.round(R.battleXp(id, foe, lv) * 100) / 100;
  assert.equal(g(6, 100, 5), 22.92);
  assert.equal(g(6, 100, 50), 1.23);
  assert.equal(g(6, 100, 99), 0.16);
  assert.equal(g(6, 100, 100), 0);          // nothing at the top
  assert.equal(g(1, 10, 5), 1.89);
  assert.equal(g(1, 10, 30), 0.01);
  assert.ok(g(6, 100, 5) > g(6, 50, 5) && g(6, 50, 5) > g(6, 10, 5), 'a higher foe level gives more');
  assert.ok(g(6, 60, 20) > g(6, 60, 50) && g(6, 60, 50) > g(6, 60, 90), 'a lower level gains more');
  assert.ok(R.battleXp(2, 30, 10) > 0, 'a species with no yield still gives something');
  assert.ok(R.battleXp(6, 100, 1) <= 99, 'never past Lv. 100');
});

test('day care: levels at a fixed rate and a chance of an egg every 2 hours', () => {
  const H = 3600000;
  assert.equal(K.daycareLevels(0), 0);
  assert.equal(K.daycareLevels(H), 2);
  assert.equal(K.daycareLevels(30 * 60000), 1);                 // fractions count
  assert.equal(K.daycareLevels(30 * H), 48);                    // 24 hours at most
  assert.equal(K.daycareLevels(-5), 0);
  assert.equal(K.daycareGain(10 * H, 95), 5, 'never past Lv. 100');
  assert.equal(K.daycareGain(10 * H, 50), 20);
  assert.equal(K.daycareGain(10 * H, 100), 0);
  assert.equal(K.eggRolls(1.9 * H), 0);
  assert.equal(K.eggRolls(2 * H), 1);
  assert.equal(K.eggRolls(100 * H), 12);
});

test('eggs hatch into a new base species of the type, then a shiny, then nothing', () => {
  const dex = fakeDex();
  for (let id = 1; id <= 5; id++) dex[id - 1] = { r: 0, f: 0, e: [], t: [10], g: 2 };   // five Fire species of generation 2
  dex[5] = { r: 3, f: 0, e: [], t: [10], g: 2, l: 1 };                                   // a legendary one: never
  dex[6] = { r: 0, f: 1, e: [], t: [10], g: 2 };                                         // an evolved one: never
  const R = K.create(dex);
  const own = (ids, shiny) => ids.map((id) => ({ id, shiny: !!shiny, lv: 5 }));
  for (let i = 0; i < 50; i++) {
    const h = R.hatchPick(10, [2], [], 0);
    assert.ok(h.id >= 1 && h.id <= 5 && !h.shiny && !h.dup);
  }
  for (let i = 0; i < 30; i++) assert.equal(R.hatchPick(10, [2], own([1, 2, 3, 4]), 0).id, 5);   // the one that is missing
  assert.equal(R.hatchPick(10, [2], own([1, 2, 3, 4, 5]), 0), null);                           // all owned: no shiny without the odds
  const s = R.hatchPick(10, [2], own([1, 2, 3, 4, 5]), 100);
  assert.ok(s.shiny && s.id >= 1 && s.id <= 5);                                                // with the odds: a shiny of one you have
  assert.equal(R.hatchPick(10, [2], own([1, 2, 3, 4, 5]).concat(own([1, 2, 3, 4, 5], true)), 100), null);   // all of them, both colours
  assert.equal(R.hatchPick(10, [1, 2], [], 0).id <= 5, true);                                  // generation 1 has none: the next one
  assert.equal(R.hatchPick(11, [1, 2], [], 0), null);                                          // a type nobody has
});
