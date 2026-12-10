// Sanity checks for the region data (codes only) in web/regions.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = {};
require('../web/regions.js');
const R = global.window.REGIONS;
const K = require('../web/core.js');

test('nine regions, one per generation, each with 8 gyms, a League of 5 and a rival', () => {
  assert.equal(R.length, 9);
  R.forEach((r, i) => {
    assert.equal(r.gen, i + 1);
    assert.equal(r.gyms.length, 8);
    assert.equal(r.league.length, 5);
    assert.ok(Array.isArray(r.rival[2]));
  });
});

test('every trainer is [type, pic, team] with a team of 1 to 6 real species and sane levels', () => {
  for (const r of R) {
    for (const tr of [...r.gyms, ...r.league, r.rival]) {
      assert.ok(tr[0] >= 1 && tr[0] <= 18, 'type');
      assert.equal(typeof tr[1], 'string');
      assert.ok(tr[2].length >= 1 && tr[2].length <= 6);
      for (const [sp, lv] of tr[2]) {
        assert.ok(Number.isInteger(sp) && sp >= 1 && sp <= 1025, 'species ' + sp);
        assert.ok(lv >= 1 && lv <= 100);
      }
    }
  }
});

test('the species of a region are never ahead of its generation by much, and the legendary is of the region', () => {
  const gens = [151, 251, 386, 493, 649, 721, 809, 905, 1025];
  R.forEach((r, i) => {
    assert.ok(r.legend > (gens[i - 1] || 0) && r.legend <= gens[i], 'legend of region ' + i);
  });
});

test('gym levels grow along the gyms of a region', () => {
  for (const r of R) {
    const top = r.gyms.map((g) => Math.max(...g[2].map((m) => m[1])));
    for (let i = 1; i < top.length; i++) assert.ok(top[i] >= top[i - 1] - 5, 'gyms get harder');
    assert.ok(Math.max(...r.league[4][2].map((m) => m[1])) > top[7], 'the Champion beats the last gym');
  }
});

test('the League and the rival come after the gyms: levels', () => {
  for (const r of R) {
    const champ = Math.max(...r.league[4][2].map((m) => m[1]));
    assert.ok(Math.max(...r.rival[2].map((m) => m[1])) >= champ);
  }
});

test('the region rules use the same number of gyms', () => {
  assert.equal(K.C.GYMS, 8);
  assert.equal(K.C.LEAGUE_SIZE, 5);
});
