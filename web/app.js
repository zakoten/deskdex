// DeskDex: dashboard da scrivania. Gli obiettivi danno cibo e gioco al compagno,
// che va messo a dormire 8 ore al giorno; se trascurato va KO e va ritrovato.
(function () {
  'use strict';

  const KEY = 'deskdex.v2';
  const MAX_ID = 386;
  const HOUR = 3600 * 1000;
  const REST_TARGET_MIN = 8 * 60;
  const FIND_GOALS = 3;
  const WILD_EVERY = 3 * HOUR;                    // ogni 3 ore compare il "!" per un incontro
  const FOCUS_MIN = 25;                           // timer di concentrazione
  const START_SPECIES = 1;                        // Bulbasaur
  // Crescita automatica: ogni N ore (per rarità) il compagno riceve il 100% dell'esperienza
  // del livello attuale; quella che aveva già passa al livello successivo.
  const AUTO_LEVEL_H = [1, 2, 3, 4];
  const DROP_WEIGHT = [60, 28, 10, 2];            // probabilità relative degli incontri per rarità
  const STARTER_LINES = [[1, 9], [152, 160], [252, 260]];   // contano come comuni
  const BRANCH_LEVEL = 20;                        // evoluzioni a più rami: livello unico
  const SHINY_STREAK_STEP = 0.1, SHINY_STREAK_MAX = 2;  // +0,1% per giorno di serie, al massimo +2% (2% → 4%)
  const TYPE_SHINY_BONUS = 5;                     // oggetti incontro: +5% sulla probabilità attuale (max 9%)
  // Esperienza degli obiettivi in percentuale di quella che serve per il livello attuale.
  const GOAL_XP = { food: 0.3, play: 0.5, focus: 0.4 };
  const GROW_MIN = 30;                            // sotto il 30% di sazietà o felicità non cresce da solo
  const GOAL_ENCOUNTER_CHANCE = 0.5;              // obiettivo: 50% incontro, altrimenti un oggetto
  const KO_LEVEL_LOSS = 0.1;                      // il KO costa il 10% dei livelli (almeno 1)
  const TYPE_BOOST = 3;                           // peso dei tipi favoriti da meteo/orario
  // Città predefinita per il meteo; si cambia dalle impostazioni.
  const DEFAULT_CITY = { city: 'Roma', lat: 41.8919, lon: 12.5113 };
  const $ = (s) => document.querySelector(s);

  // Icone: sprites/items/<chiave>.png (icone di Smeraldo, vedi tools/fetch_sprites.py). Nomi e descrizioni in i18n.js.
  const ITEMS = {
    candy:    { w: 15 },
    lure:     { w: 25 },
    medicine: { w: 10 },
    charm:    { w: 15 },
    stone:    { w: 12 },
    whistle:  { w: 3 },
    boost:    { w: 19 },
    leftovers: { w: 19 },
    master:   { w: 1 },
  };
  const BOOST_MS = 24 * HOUR;
  const LEFTOVERS_MS = 24 * HOUR;

  // Oggetti incontro: uno per tipo (terza generazione, 17 tipi). Incontro garantito di quel tipo
  // con probabilità shiny al 20%. Si ottengono con evoluzioni, serie di 7 giorni e salite di livello.
  const TYPE_IDS = Array.from({ length: 17 }, (_, i) => i + 1);
  const typeIcon = (t) => 'sprites/items/type-' + t + '.png';
  const itemIcon = (k) => 'sprites/items/' + k + '.png';
  // Regalo del mattino (dalle 8): Master Ball 0,5%, Ultra Ball 2%, il resto diviso in parti uguali.
  const GIFT_HOUR = 8;
  const GIFT_ODDS = { master: 0.5, whistle: 2 };
  // Il resto (97,5%) in parti uguali, tranne la Revitalizzante che vale mezza parte: 15% ciascuno, 7,5% lei.
  ['candy', 'lure', 'charm', 'stone', 'boost', 'leftovers'].forEach((k) => { GIFT_ODDS[k] = 97.5 / 6.5; });
  GIFT_ODDS.medicine = 97.5 / 13;
  const MILESTONES = [
    { n: 10, items: ['lure'] }, { n: 25, items: ['charm'] }, { n: 50, items: ['stone'] },
    { n: 100, items: ['whistle'] }, { n: 200, items: ['whistle', 'charm'] }, { n: 414, items: ['whistle', 'whistle'] },
  ];

  // ---------- Lingua ----------
  // Testi in i18n.js; la lingua si sceglie nelle impostazioni (di default quella del dispositivo).
  const LANGS = Object.keys(window.I18N);
  const guessLang = () => { const l = String(navigator.language || '').slice(0, 2); return LANGS.includes(l) ? l : 'en'; };
  let lang = guessLang();
  const L = () => window.I18N[lang];
  function t(key, ...args) {
    const v = L()[key];
    if (typeof v === 'function') return v(...args);
    const vars = args[0] || {};
    return String(v).replace(/\{(\w+)\}/g, (_, k) => vars[k]);
  }
  const TYPES = (n) => L().types[n];
  const RARITY = (r) => L().rarity[r];
  const itemName = (k) => L().items[k][0];
  const itemDesc = (k) => L().items[k][1];
  const typeItem = (n) => L().typeItems[n];
  const formName = (f) => L().forms[f];

  // ---------- Stato ----------
  const defaults = () => {
    const first = newPet(START_SPECIES, false);
    return {
      goals: L().defaultGoals.map((text, i) => ({ id: uid(), text, kind: i === 2 ? 'play' : 'food', daily: true })),
      pets: [first],
      companion: first.uid,
      seen: { [START_SPECIES]: { n: 1, s: 0 } },
      sleep: { since: null, min: 0, key: restKey(Date.now()) },
      lastTick: Date.now(),
      settings: Object.assign({ shinyPct: 2, nightFrom: 23, nightTo: 7, lang }, DEFAULT_CITY),
    };
  };
  function fillMissing(s) {
    s.bag = Object.assign({ candy: 0, lure: 0, medicine: 0, charm: 0, stone: 0, whistle: 0, boost: 0, leftovers: 0, master: 0 }, s.bag || {});
    s.boostUntil = s.boostUntil || 0;
    s.leftoversUntil = s.leftoversUntil || 0;
    s.tbag = s.tbag || {};
    for (let t = 1; t <= 17; t++) s.tbag[t] = s.tbag[t] || 0;
    s.next = Object.assign({ minRarity: 0, shinyMult: 1 }, s.next || {});
    s.streak = s.streak || { count: 0, lastDay: null };
    s.milestones = s.milestones || [];
    s.focus = s.focus || { endsAt: null, done: 0 };
    s.wx = s.wx || null;
    // Prima delle forme: Unown visto senza lettera conta come Unown A.
    if (s.seen && s.seen[201]) { s.seen['201-a'] = s.seen['201-a'] || s.seen[201]; delete s.seen[201]; }
    return s;
  }

  function uid() { return Math.random().toString(36).slice(2, 10); }
  function dayStr(ts) {
    const d = new Date(ts);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  const today = () => dayStr(Date.now());
  const yesterday = () => dayStr(Date.now() - 24 * HOUR);
  // La "giornata di riposo" va da mezzogiorno a mezzogiorno, così una notte conta tutta insieme.
  function restKey(ts) { return dayStr(ts - 12 * HOUR); }
  const clamp = (v) => Math.max(0, Math.min(100, v));
  function newPet(id, shiny, form) {
    const p = { uid: uid(), id, shiny: !!shiny, lv: 5, xp: 0, food: 70, play: 70, health: 100, ko: false, find: 0 };
    if (form) p.form = form;
    return p;
  }

  let state = load();
  if (!LANGS.includes(state.settings.lang)) state.settings.lang = guessLang();
  lang = state.settings.lang;
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        const d = defaults();
        // Dati salvati prima della scelta della lingua: l'app era solo in italiano.
        if (s.settings && !s.settings.lang) s.settings.lang = 'it';
        s.settings = Object.assign(d.settings, s.settings || {});
        if (s.settings.lat == null) Object.assign(s.settings, DEFAULT_CITY);
        s.pets = s.pets || [];
        s.seen = s.seen || {};
        s.goals = (s.goals || []).map((g) => Object.assign({ kind: 'food' }, g));
        s.sleep = s.sleep || d.sleep;
        s.lastTick = s.lastTick || Date.now();
        if (!s.pets.length) { const p = newPet(START_SPECIES, false); s.pets.push(p); s.companion = p.uid; }
        if (!s.pets.some((p) => p.uid === s.companion)) s.companion = s.pets[0].uid;
        return fillMissing(s);
      }
    } catch (e) { /* storage non disponibile: si parte da zero */ }
    return fillMissing(defaults());
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignora */ } }

  // ---------- Forme ----------
  // Unown (28 lettere) e Deoxys (Normale/Velocità) hanno forme catturabili a parte, salvate in p.form.
  // Castform non ne ha: cambia forma col meteo della città (sole, pioggia, neve).
  const UNOWN = 201, CASTFORM = 351, DEOXYS = 386;
  const UNOWN_FORMS = 'abcdefghijklmnopqrstuvwxyz'.split('').concat(['em', 'qm']);
  const FORMS = { [UNOWN]: UNOWN_FORMS, [DEOXYS]: [null, 'speed'] };
  const formsOf = (id) => FORMS[id] || [null];
  const normForm = (id, form) => (FORMS[id] ? (form || FORMS[id][0]) : null);
  // Tutte le voci della collezione (specie + forme): 386 + 27 Unown + Deoxys Velocità = 414.
  const ENTRIES = [];
  for (let id = 1; id <= MAX_ID; id++) for (const f of formsOf(id)) ENTRIES.push({ id, form: f });
  const entryKey = (id, form) => (form ? id + '-' + form : String(id));
  function castformForm() {
    const c = state.wx ? state.wx.code : null;
    if (c == null) return null;
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snowy';
    if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95) return 'rainy';
    const h = new Date().getHours();
    if (c <= 1 && h >= 6 && h < 20) return 'sunny';
    return null;
  }
  // Forma da mostrare (per Castform dipende dal meteo di adesso).
  const shownForm = (m) => (m.id === CASTFORM ? castformForm() : normForm(m.id, m.form));
  const sprite = (id, shiny, form) => 'sprites/' + (shiny ? 'shiny' : 'normal') + '/' + entryKey(id, form) + '.png';
  const monSprite = (m) => sprite(m.id, m.shiny, shownForm(m));
  const monIcon = (id, form) => 'sprites/icons/' + entryKey(id, id === CASTFORM ? null : normForm(id, form)) + '.png';
  // names.js: { it: [...], en: [...] } (le versioni vecchie erano solo un elenco italiano).
  function baseName(id) {
    const sp = window.SPECIES;
    const list = Array.isArray(sp) ? sp : sp && (sp[lang] || sp.it);
    return (list && list[id - 1]) || ('#' + id);
  }
  function name(id, form) {
    const f = normForm(id, form);
    if (id === UNOWN) return baseName(id) + ' ' + (formName(f) || f.toUpperCase());
    return baseName(id) + (f ? ' ' + formName(f) : '');
  }
  const raw = (id) => (window.DEX && window.DEX[id - 1]) || { r: 0, f: 0, e: [], t: [] };
  const rarity = (id) => (STARTER_LINES.some(([a, b]) => id >= a && id <= b) ? 0 : raw(id).r);
  // Tipi come in terza generazione: Folletto non esisteva (chi era solo Folletto era Normale).
  function types(id) {
    const t = (raw(id).t || []).filter((x) => x !== 18);
    return t.length ? t : [1];
  }
  const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
  const pad3 = (n) => String(n).padStart(3, '0');
  const pet = () => state.pets.find((p) => p.uid === state.companion) || null;
  const owns = (id, shiny, form) => state.pets.some((p) => p.id === id && p.shiny === !!shiny && normForm(id, p.form) === normForm(id, form));
  const xpNeed = (lv) => 15 + 5 * lv;
  const label = (p) => (p.shiny ? '★ ' : '') + name(p.id, p.form);
  function fmtDur(ms) {
    const m = Math.max(0, Math.round(ms / 60000));
    return m >= 60 ? Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm' : m + 'm';
  }
  const fmtPct = (v) => (Math.round(v * 100) / 100).toString().replace('.', L().decimal) + '%';
  const fmtOdds = (v) => (Math.round(v * 10) / 10).toString().replace('.', L().decimal) + '%';   // probabilità shiny: al massimo 1 decimale

  // ---------- Avvisi in coda ----------
  const queue = [];
  let showing = null;
  function notify(card) { queue.push(card); if (!showing) nextCard(); }
  function nextCard() {
    showing = queue.shift() || null;
    const ov = $('#reward');
    if (!showing) { ov.classList.add('hidden'); return; }
    const c = showing;
    ov.className = 'overlay ' + (c.cls || '');
    $('#reward-title').textContent = c.title;
    const img = $('#reward-img');
    img.className = '';
    img.parentElement.classList.toggle('hidden', !c.img);
    if (c.img) {
      img.src = c.img;
      playFrames(img);   // azzera il frame dell'avviso precedente
      void img.offsetWidth;
      img.classList.add(c.anim || 'pop');
      if (c.swapTo) setTimeout(() => { if (showing === c) { img.src = c.swapTo; playFrames(img); } }, 1200);
      else setTimeout(() => { if (showing === c) playFrames(img); }, 700);
    }
    $('#reward-name').textContent = c.name;
    $('#reward-note').textContent = c.note || '';
    $('#reward-avatar').classList.toggle('hidden', !c.offer);
  }
  $('#reward-ok').addEventListener('click', nextCard);
  $('#reward-avatar').addEventListener('click', () => {
    if (showing && showing.offer) setCompanion(showing.offer);
    nextCard();
  });

  // ---------- Orologio ----------
  let lastDay = today();
  function tickClock() {
    const d = new Date();
    const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    $('#clock').textContent = hm;
    $('#night-clock').textContent = hm;
    $('#date').textContent = new Intl.DateTimeFormat(L().locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
    if (today() !== lastDay) { lastDay = today(); renderGoals(); renderSide(); }
  }

  // ---------- Simulazione del compagno ----------
  function simulate() {
    const now = Date.now();
    const dtH = Math.min((now - state.lastTick) / HOUR, 24 * 14);
    state.lastTick = now;
    const sleeping = !!state.sleep.since;
    if (sleeping) state.sleep.min += dtH * 60;

    // Fine della giornata di riposo (a mezzogiorno): controllo delle 8 ore.
    const key = restKey(now);
    if (key !== state.sleep.key) {
      const missed = Math.min(7, Math.round((Date.parse(key) - Date.parse(state.sleep.key)) / (24 * HOUR)));
      restCheck(state.sleep.min, state.sleep.key);
      for (let i = 1; i < missed; i++) restCheck(0, null);
      state.sleep.key = key;
      state.sleep.min = 0;
    }

    const p = pet();
    if (p && !p.ko) {
      // Con gli Avanzi attivi sazietà e felicità restano ferme (conta solo il tempo coperto).
      const fedH = Math.max(0, Math.min(dtH, (state.leftoversUntil - (now - dtH * HOUR)) / HOUR));
      const hungryH = dtH - fedH;
      p.food = clamp(p.food - (sleeping ? 2 : 5) * hungryH);       // vuoto in ~20 ore da sveglio
      p.play = clamp(p.play - (sleeping ? 0 : 2.5) * hungryH);     // vuoto in ~40 ore
      let dh = 0;
      if (p.food <= 0) dh -= 6 * dtH;
      if (p.play <= 0) dh -= 2 * dtH;
      if (p.food > 40 && p.play > 30) dh += 1 * dtH;
      p.health = clamp(p.health + dh);
      if (p.health <= 0) knockOut();
      else {
        autoLevel(p, now, dtH);
        tryLevel();
        checkEvolution(p);   // un ramo può liberarsi se l'altro esemplare si evolve
      }
    }
    if (p && p.ko && p.nextAutoAt) p.nextAutoAt += dtH * HOUR;   // da KO il tempo si ferma
    morningGift();
    if (!state.nextWildAt) state.nextWildAt = now + WILD_EVERY;
    $('#wild').classList.toggle('hidden', now < state.nextWildAt);
    save();
    renderPet();
    renderSide();
    updateNight();
  }

  // Tocco sul "!": incontro come dopo un obiettivo, poi si riparte con le 2 ore.
  $('#wild').addEventListener('click', () => {
    if (Date.now() < state.nextWildAt) return;
    state.nextWildAt = Date.now() + WILD_EVERY;
    $('#wild').classList.add('hidden');
    encounter(t('encounterTitle'));
    save();
    renderPet();
  });

  function restCheck(min, dayKey) {
    const p = pet();
    if (!p || p.ko) return;
    if (min >= REST_TARGET_MIN) {
      // 8 ore di sonno valgono un livello intero, in più della crescita automatica.
      p.health = clamp(p.health + 10);
      // Il sonno vale il 100% dell'esperienza del livello (quella già accumulata passa avanti).
      const lvBefore = p.lv;
      gainXp(p, 1);
      notify({ title: t('wakeTitle'), img: monSprite(p), cls: p.shiny ? 'shiny' : '', name: label(p),
        note: t('wakeNote', { a: lvBefore, b: p.lv }) });
      // Giornata perfetta: tutti gli obiettivi giornalieri di quel giorno + 8 ore di sonno.
      if (dayKey && state.perfectFrom === dayKey) {
        const it = pickItem(['candy', 'charm', 'stone']);
        giveItem(it, t('perfectTitle'), t('perfectWhy'));
        encounter(t('perfectTitle'), { shinyPct: typeShinyPct() });   // shiny base +5%
      }
    } else {
      const missingH = (REST_TARGET_MIN - min) / 60;
      p.health = clamp(p.health - 3 * missingH);
      p.play = clamp(p.play - 3 * missingH);
      if (p.health <= 0) knockOut();
    }
  }

  function knockOut() {
    const p = pet();
    if (!p || p.ko) return;
    p.ko = true;
    p.find = 0;
    const lost = Math.min(p.lv - 1, Math.max(1, Math.round(p.lv * KO_LEVEL_LOSS)));
    p.lv -= lost;
    p.xp = 0;
    state.sleep.since = null;
    notify({
      title: t('koTitle'), cls: 'sad', img: monSprite(p),
      name: t('koName', { who: label(p) }),
      note: t('koNote', lost, p.lv, FIND_GOALS),
    });
  }

  // Intervallo della crescita automatica: base per rarità × (1 + livello/10).
  // Comune: 1,5 h al Lv. 5, 3 h al Lv. 20, 6 h al Lv. 50, 10 h al Lv. 90.
  const autoEvery = (p) => AUTO_LEVEL_H[rarity(p.id)] * (1 + p.lv / 10) * HOUR;
  const growing = (p) => p.food >= GROW_MIN && p.play >= GROW_MIN;
  // Ogni intervallo scaduto aggiunge il 100% dell'esperienza del livello in corso.
  // Se il telefono era spento, recupera tutti gli intervalli passati.
  // Con sazietà o felicità sotto il 30% il conto alla rovescia resta fermo.
  function autoLevel(p, now, dtH) {
    if (!p.nextAutoAt) p.nextAutoAt = now + autoEvery(p);
    if (!growing(p)) { p.nextAutoAt += dtH * HOUR; return; }
    for (let guard = 0; now >= p.nextAutoAt && !p.ko && guard < 500; guard++) {
      const due = p.nextAutoAt;
      p.xp += xpNeed(p.lv);
      tryLevel(true);
      p.nextAutoAt = due + autoEvery(p);   // vale il nuovo livello (e la nuova rarità, se si è evoluto)
    }
  }

  // L'esperienza fa salire di livello appena basta (anche più livelli di fila).
  function tryLevel(auto) {
    const p = pet();
    if (!p || p.ko) return;
    for (let guard = 0; p.xp >= xpNeed(p.lv) && guard < 200; guard++) {
      p.xp -= xpNeed(p.lv);
      levelUp(p, null, auto);
    }
  }
  function gainXp(p, part) {
    p.xp += Math.round(xpNeed(p.lv) * part);
    tryLevel();
  }

  const boostActive = () => Date.now() < state.boostUntil;
  // Ogni livello guadagnato (esperienza, sonno, Caramella Rara) vale doppio con l'Exp Boost attivo.
  function levelUp(p, reason, auto) {
    const gain = boostActive() ? 2 : 1;
    // Per ogni livello raggiunto e per ogni tipo del Pokémon: probabilità pari al livello
    // (6% al 6, 50% al 50, sicuro dal 100) di ricevere l'oggetto incontro di quel tipo.
    // Sui livelli della crescita automatica la probabilità è un quarto (12,5% al 50).
    for (let i = 0; i < gain; i++) {
      p.lv += 1;
      const pct = Math.min(100, auto ? p.lv / 4 : p.lv);
      for (const ty of types(p.id)) {
        if (Math.random() * 100 < pct) {
          giveTypeItem(ty, t('typeItemTitle'), t('lvUpWhy', label(p), p.lv, fmtPct(pct), auto));
        }
      }
    }
    if (gain > 1) reason = (reason ? reason + ' · ' : '') + itemName('boost') + ' ×2';
    const flash = $('#pet-level');
    flash.style.color = 'var(--accent)';
    setTimeout(() => { flash.style.color = ''; }, 3000);
    if (!checkEvolution(p) && reason) {
      notify({ title: t('levelTitle', { lv: p.lv }), img: monSprite(p), cls: p.shiny ? 'shiny' : '', name: label(p), note: t('levelNote', reason, gain) });
    }
  }

  // ---------- Evoluzioni ----------
  // Con più rami (es. Eevee) si evolve al livello 20 in un ramo a caso; i rami già posseduti
  // (nella stessa versione normale/shiny) sono esclusi; se li possiedi tutti non si evolve.
  function evoInfo(p) {
    const list = raw(p.id).e;
    const all = list.map((x) => [x[0], list.length > 1 ? BRANCH_LEVEL : x[1]]);
    if (!all.length) return { level: null, all, open: [], blocked: [] };
    const others = (to) => state.pets.some((q) => q !== p && q.id === to && q.shiny === p.shiny);
    return {
      level: Math.min.apply(null, all.map((x) => x[1])),
      all,
      open: all.filter((x) => !others(x[0])),
      blocked: all.filter((x) => others(x[0])).map((x) => x[0]),
    };
  }
  function checkEvolution(p) {
    if (!p || p.ko) return false;
    const ready = evoInfo(p).open.filter((x) => p.lv >= x[1]);
    if (!ready.length) return false;
    evolve(p, ready[Math.floor(Math.random() * ready.length)][0]);
    return true;
  }
  function evolve(p, to) {
    const from = p.id;
    p.id = to;               // la forma di prima torna libera e si può reincontrare
    markSeen(to, p.shiny);
    notify({
      title: t('evoTitle'), img: sprite(from, p.shiny), swapTo: sprite(to, p.shiny), anim: 'evolve', cls: p.shiny ? 'shiny' : '',
      name: name(from) + ' → ' + name(to),
      note: t('evoNote', p.lv, RARITY(rarity(to)), AUTO_LEVEL_H[rarity(to)], name(from)),
    });
    // L'evoluzione dà sempre l'oggetto incontro di ogni tipo della nuova forma.
    for (const ty of types(to)) giveTypeItem(ty, t('typeItemTitle'), t('evoWhy', { name: name(to) }));
  }

  function setCompanion(petUid) {
    const cur = pet();
    if (cur && cur.ko && cur.uid !== petUid) return false;
    if (cur && cur.uid === petUid) return true;
    const now = Date.now();
    // Chi torna in squadra mette in pausa il conto alla rovescia; chi diventa compagno lo riprende.
    if (cur && cur.nextAutoAt) { cur.autoLeft = Math.max(0, cur.nextAutoAt - now); delete cur.nextAutoAt; }
    const next = state.pets.find((q) => q.uid === petUid);
    if (next) { next.nextAutoAt = now + (next.autoLeft != null ? next.autoLeft : autoEvery(next)); delete next.autoLeft; }
    state.sleep.since = null;
    state.companion = petUid;
    save();
    renderPet();
    return true;
  }

  // ---------- Sonno e schermo notte ----------
  let wakeUntil = 0;
  let lastNightOn = null;
  $('#sleep-btn').addEventListener('click', () => {
    if (state.sleep.since) state.sleep.since = null;
    else { state.sleep.since = Date.now(); wakeUntil = 0; }
    save();
    renderPet();
    updateNight();
  });
  function isNightHour(d) {
    const { nightFrom: f, nightTo: t } = state.settings;
    if (f === t) return false;
    const h = d.getHours();
    return f < t ? h >= f && h < t : h >= f || h < t;
  }
  function updateNight() {
    const sleeping = !!state.sleep.since;
    const on = (sleeping || isNightHour(new Date())) && Date.now() > wakeUntil;
    $('#night').classList.toggle('hidden', !on);
    // Nell'app Android: luminosità al minimo durante la schermata notte (risparmio energetico).
    if (on !== lastNightOn && window.DeskDexAndroid) { try { window.DeskDexAndroid.setNight(on); } catch (e) { /* ignora */ } }
    lastNightOn = on;
    const p = pet();
    $('#night-hint').textContent = sleeping ? t('nightSleeping') : (p && !p.ko ? t('nightAwake') : '');
  }
  $('#night').addEventListener('click', () => { wakeUntil = Date.now() + 60 * 1000; updateNight(); });
  setInterval(updateNight, 5000);   // la schermata notte torna puntuale dopo il minuto di risveglio

  // ---------- Meteo (Open-Meteo) e tipi favoriti ----------
  function boostTypes() {
    const out = [];
    const c = state.wx ? state.wx.code : null;
    if (c != null) {
      if (c >= 95) out.push(13, 11);                                  // temporale: Elettro, Acqua
      else if ((c >= 71 && c <= 77) || c === 85 || c === 86) out.push(15);   // neve: Ghiaccio
      else if (c >= 51 && c <= 82) out.push(11);                      // pioggia: Acqua
      else if (c === 45 || c === 48) out.push(8, 14);                 // nebbia: Spettro, Psico
      else if (c <= 1) out.push(10, 12);                              // sereno: Fuoco, Erba
      else out.push(1, 3);                                            // nuvoloso: Normale, Volante
    }
    const h = new Date().getHours();
    if (h >= 20 || h < 6) out.push(8, 17);                            // notte: Spettro, Buio
    return Array.from(new Set(out));
  }
  async function geocode(city) {
    const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=' + L().geoLang + '&name=' + encodeURIComponent(city));
    const j = await r.json();
    if (!j.results || !j.results.length) throw new Error('city not found');
    const g = j.results[0];
    return { city: g.name, lat: g.latitude, lon: g.longitude };
  }
  async function weather() {
    const s = state.settings;
    try {
      const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + s.lat + '&longitude=' + s.lon +
        '&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1';
      const j = await (await fetch(url)).json();
      state.wx = { code: j.current.weather_code, at: Date.now() };
      $('#w-temp').textContent = Math.round(j.current.temperature_2m) + '°';
      $('#w-icon').src = sprite(CASTFORM, false, castformForm());
      $('#w-desc').textContent = L().wmo[j.current.weather_code] || '—';
      $('#w-range').textContent = s.city + ' · ' + Math.round(j.daily.temperature_2m_min[0]) + '°/' + Math.round(j.daily.temperature_2m_max[0]) + '°';
      save();
    } catch (e) {
      $('#w-desc').textContent = t('wxUnavailable');
      $('#w-range').textContent = s.city;
    }
    renderSide();
  }

  // ---------- Obiettivi ----------
  function isDone(g) { return g.daily ? g.doneOn === today() : !!g.doneOn; }

  function renderGoals() {
    const ul = $('#goals');
    ul.innerHTML = '';
    state.goals = state.goals.filter((g) => g.daily || !g.doneOn || g.doneOn === today());
    if (!state.goals.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = t('noGoals');
      ul.appendChild(li);
    }
    for (const g of state.goals) {
      const li = document.createElement('li');
      if (isDone(g)) li.classList.add('done');
      li.innerHTML = '<span class="box"></span><span class="txt"></span>' +
        '<span class="tag ' + g.kind + '">' + (g.kind === 'play' ? t('kindPlay') : t('kindFood')) + '</span>' +
        (g.daily ? '<span class="tag">' + t('daily') + '</span>' : '') + '<button class="del" aria-label="' + t('del') + '">×</button>';
      li.querySelector('.txt').textContent = g.text;
      li.addEventListener('click', (ev) => {
        if (ev.target.classList.contains('del')) {
          if (confirm(t('confirmDel', { text: g.text }))) { state.goals = state.goals.filter((x) => x !== g); save(); renderGoals(); }
          return;
        }
        toggleGoal(g);
      });
      ul.appendChild(li);
    }
    const daily = state.goals.filter((g) => g.daily);
    $('#progress').textContent = daily.length ? t('progress', { done: daily.filter(isDone).length, n: daily.length }) : '';
    save();
  }

  function toggleGoal(g) {
    if (isDone(g)) {
      g.doneOn = null;   // si può annullare, ma gli effetti restano (niente doppie ricompense)
      save(); renderGoals();
      return;
    }
    g.doneOn = today();
    const firstTime = g.rewardedOn !== today();
    g.rewardedOn = today();
    renderGoals();
    if (!firstTime) return;

    const p = pet();
    if (p && p.ko) {
      p.find += 1;
      if (p.find >= FIND_GOALS) revive(p, 60, t('reviveFind'));
    } else if (p) {
      if (g.kind === 'play') { p.play = clamp(p.play + 30); gainXp(p, GOAL_XP.play); }
      else { p.food = clamp(p.food + 50); gainXp(p, GOAL_XP.food); }   // 2 pasti/giorno coprono il consumo (~96/giorno)
    }
    if (Math.random() < GOAL_ENCOUNTER_CHANCE) encounter();
    else giveItem(pickItem(), t('goalTitle'), t('itemFound'));
    checkStreak();
    save();
    renderPet();
    renderSide();
  }

  function revive(p, v, note) {
    Object.assign(p, { ko: false, find: 0, food: v, play: v, health: v });
    notify({ title: t('reviveTitle'), img: monSprite(p), name: t('reviveName', { who: label(p) }), cls: p.shiny ? 'shiny' : '', note });
  }

  $('#add').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const text = $('#add-text').value.trim();
    if (!text) return;
    state.goals.push({ id: uid(), text, kind: $('#add-kind').value, daily: $('#add-daily').checked, doneOn: null });
    $('#add-text').value = '';
    $('#add-text').blur();
    save(); renderGoals();
  });

  // ---------- Serie di giorni ----------
  // Un giorno conta se completi tutti gli obiettivi giornalieri. Ogni 3 giorni: incontro almeno
  // non comune; ogni 7: almeno raro; ogni 30: leggendario. Ogni giorno: +0,25% shiny (max 5%).
  function streakNow() {
    const s = state.streak;
    return s.lastDay === today() || s.lastDay === yesterday() ? s.count : 0;
  }
  function checkStreak() {
    const daily = state.goals.filter((x) => x.daily);
    if (!daily.length || !daily.every(isDone) || state.streak.lastDay === today()) return;
    state.streak.count = state.streak.lastDay === yesterday() ? state.streak.count + 1 : 1;
    state.streak.lastDay = today();
    state.perfectFrom = today();   // se stanotte dorme 8 ore, a mezzogiorno è "giornata perfetta"
    const n = state.streak.count;
    const title = t('streakTitle', { n });
    if (n % 30 === 0) encounter(title, { minRarity: 3 });
    else if (n % 7 === 0) encounter(title, { minRarity: 2 });
    else if (n % 3 === 0) encounter(title, { minRarity: 1 });
    // Ogni 7 giorni anche un oggetto incontro del tipo favorito dal meteo (a caso se nessuno).
    if (n % 7 === 0) {
      const b = boostTypes().filter((ty) => TYPE_IDS.includes(ty));
      giveTypeItem(b.length ? pickOne(b) : pickOne(TYPE_IDS), title, t('streakPrize'));
    }
  }
  // Shiny: base (2%) + 0,1% per giorno di serie, al massimo +2% (cioè 4%).
  function shinyPctNow() {
    return Number(state.settings.shinyPct) + Math.min(SHINY_STREAK_MAX, streakNow() * SHINY_STREAK_STEP);
  }
  const typeShinyPct = () => shinyPctNow() + TYPE_SHINY_BONUS;

  // ---------- Incontri ----------
  // Si estrae una forma base (pesata per rarità, e per tipo secondo meteo/orario) e si tira lo shiny.
  // Specie già posseduta: si incontra solo se esce lo shiny e non lo si ha; altrimenti si riestrae.
  let byRarity = null;
  function rollSpecies(minRarity, onlyType) {
    if (!byRarity) {
      byRarity = [[], [], [], []];
      for (let id = 1; id <= MAX_ID; id++) if (!raw(id).f) byRarity[rarity(id)].push(id);
    }
    const boost = onlyType ? [] : boostTypes();
    const pool = byRarity.map((l) => (onlyType ? l.filter((id) => types(id).includes(onlyType)) : l));
    const rs = [0, 1, 2, 3].filter((r) => r >= minRarity && pool[r].length);
    if (!rs.length) return null;
    let x = Math.random() * rs.reduce((s, r) => s + DROP_WEIGHT[r], 0);
    let r = rs[rs.length - 1];
    for (const k of rs) { x -= DROP_WEIGHT[k]; if (x <= 0) { r = k; break; } }
    const list = pool[r];
    const w = list.map((id) => (types(id).some((t) => boost.includes(t)) ? TYPE_BOOST : 1));
    let y = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < list.length; i++) { y -= w[i]; if (y <= 0) return list[i]; }
    return list[list.length - 1];
  }
  // Un solo tiro: specie (pesata per rarità/meteo/tipo) e shiny. Se quella versione ce l'hai già
  // è un doppione e diventa una Caramella Rara. Solo la Master Ball (onlyNew) cerca una specie che manca.
  // Unown e Deoxys: uscita la specie si tira anche la forma (tutte con la stessa probabilità).
  const rollForm = (id) => (FORMS[id] ? pickOne(FORMS[id]) : null);
  function findEncounter(opts) {
    opts = opts || {};
    const pct = Math.max(0, Math.min(100, opts.shinyPct != null ? opts.shinyPct : shinyPctNow()));
    if (opts.onlyNew) {
      for (let i = 0; i < 2000; i++) {
        const id = rollSpecies(opts.minRarity || 0, opts.type);
        if (id == null) break;
        const form = rollForm(id);
        const shinyRoll = Math.random() * 100 < pct;
        if (!owns(id, false, form)) return { id, form, shiny: shinyRoll && !owns(id, true, form), dup: false };
        if (shinyRoll && !owns(id, true, form)) return { id, form, shiny: true, dup: false };
      }
    }
    // Se a quella rarità/tipo non esiste nessuna specie, si scende di un gradino.
    for (let m = opts.minRarity || 0; m >= 0; m--) {
      const id = rollSpecies(m, opts.type);
      if (id == null) continue;
      const form = rollForm(id);
      const shiny = Math.random() * 100 < pct;
      return { id, form, shiny, dup: owns(id, shiny, form) };
    }
    return null;
  }

  function encounter(title, opts) {
    title = title || t('goalTitle');
    opts = Object.assign({}, opts);
    // Esca e Amuleto si consumano sul primo incontro successivo.
    const used = [];
    if (state.next.minRarity > (opts.minRarity || 0)) { opts.minRarity = state.next.minRarity; used.push(itemName('lure')); }
    let pct = opts.shinyPct != null ? Math.max(opts.shinyPct, shinyPctNow()) : shinyPctNow();
    if (state.next.shinyMult > 1) { pct = Math.min(100, pct * state.next.shinyMult); used.push(itemName('charm')); }
    opts.shinyPct = pct;
    state.next = { minRarity: 0, shinyMult: 1 };

    const found = findEncounter(opts);
    if (!found || found.dup) {
      // Doppione: niente nuovo Pokémon, ma una Caramella Rara.
      state.bag.candy += 1;
      if (found) markSeen(found.id, found.shiny, found.form);
      const who = found ? (found.shiny ? '★ ' : '') + name(found.id, found.form) : t('thisMon');
      notify({ title, img: found ? monSprite(found) : itemIcon('candy'), cls: found && found.shiny ? 'shiny' : '',
        name: who + (found ? ' #' + pad3(found.id) : ''),
        note: t('dupNote', who, used.join(' + ')) });
      return true;
    }
    const p = newPet(found.id, found.shiny, found.form);
    state.pets.push(p);
    markSeen(found.id, found.shiny, found.form);
    const cur = pet();
    const notes = [RARITY(rarity(found.id))];
    if (found.shiny) notes.push(t('shinyTag'));
    if (!opts.type && types(found.id).some((t) => boostTypes().includes(t))) notes.push(t('weatherFav'));
    if (used.length) notes.push(t('usedTag', { x: used.join(' + ') }));
    notes.push(t('joinsTeam'));
    notify({
      title, img: monSprite(found), cls: found.shiny ? 'shiny' : '',
      name: label(p) + ' #' + pad3(found.id),
      note: notes.join(' · '),
      offer: cur && cur.ko ? null : p.uid,
    });
    return true;
  }

  function giveTypeItem(ty, title, why) {
    state.tbag[ty] += 1;
    notify({ title, img: typeIcon(ty), cls: 'is-item', name: typeItem(ty),
      note: (why ? why + ' · ' : '') + t('typeItemNote', { type: TYPES(ty), bonus: TYPE_SHINY_BONUS }) });
  }
  function useTypeItem(ty) {
    if (state.tbag[ty] <= 0) return;
    $('#bag').classList.add('hidden');
    if (encounter(typeItem(ty).toUpperCase() + '!', { type: ty, shinyPct: typeShinyPct() })) state.tbag[ty] -= 1;
    save();
    renderPet();
    renderSide();
  }

  function markSeen(id, shiny, form) {
    const k = entryKey(id, normForm(id, form));
    const e = state.seen[k] || { n: 0, s: 0 };
    e.n += 1;
    if (shiny) e.s += 1;
    state.seen[k] = e;
    checkMilestones();
  }

  // ---------- Traguardi della collezione ----------
  function checkMilestones() {
    const seenN = Object.keys(state.seen).length;
    for (const m of MILESTONES) {
      if (seenN >= m.n && !state.milestones.includes(m.n)) {
        state.milestones.push(m.n);
        m.items.forEach((it) => { state.bag[it] += 1; });
        notify({ title: t('milestoneTitle', { n: m.n }), img: itemIcon(m.items[0]), cls: 'is-item', name: t('milestoneName'),
          note: t('milestoneNote', { items: m.items.map(itemName).join(' + ') }) });
      }
    }
  }

  // ---------- Zaino ----------
  function pickItem(only) {
    const keys = only || Object.keys(ITEMS);
    let x = Math.random() * keys.reduce((s, k) => s + ITEMS[k].w, 0);
    for (const k of keys) { x -= ITEMS[k].w; if (x <= 0) return k; }
    return keys[0];
  }
  function giveItem(k, title, why) {
    state.bag[k] += 1;
    notify({ title, img: itemIcon(k), cls: 'is-item', name: itemName(k), note: (why ? why + ' · ' : '') + itemDesc(k) + ' ' + t('inBag') });
  }

  // Un regalo al giorno, dalle 8 in poi (se il telefono era spento arriva appena riparte).
  // Alla prima installazione dopo le 8 si parte dal mattino seguente.
  function morningGift() {
    const d = new Date();
    if (d.getHours() < GIFT_HOUR || state.giftDay === today()) return;
    if (!state.giftDay) { state.giftDay = today(); return; }
    state.giftDay = today();
    let x = Math.random() * 100, k = 'candy';
    for (const key of Object.keys(GIFT_ODDS)) { x -= GIFT_ODDS[key]; if (x <= 0) { k = key; break; } }
    giveItem(k, t('morningTitle'), t('morningWhy'));
  }

  function itemUsable(k) {
    const p = pet();
    if (state.bag[k] <= 0) return t('whyNone');
    if (k === 'candy') return !p || p.ko ? t('whyKo') : '';
    if (k === 'medicine') return !p ? t('whyNoPet') : (!p.ko && p.health >= 100 && p.food >= 100 ? t('whyFit') : '');
    if (k === 'lure') return state.next.minRarity > 0 ? t('whyActiveF') : '';
    if (k === 'charm') return state.next.shinyMult > 1 ? t('whyActiveM') : '';
    if (k === 'stone') {
      if (!p || p.ko) return t('whyKo');
      const ev = evoInfo(p);
      if (ev.all.length < 2) return t('whyMulti');
      return ev.open.length ? '' : t('whyAll');
    }
    return '';
  }

  let bagTab = 'tools';
  document.querySelectorAll('#bag .tab').forEach((b) => b.addEventListener('click', () => { bagTab = b.dataset.tab; renderBag(); }));

  function renderBag() {
    document.querySelectorAll('#bag .tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === bagTab));
    const nTypes = Object.values(state.tbag).reduce((a, b) => a + b, 0);
    document.querySelector('#bag .tab[data-tab="types"]').textContent = t('tabTypes') + (nTypes ? ' (' + nTypes + ')' : '');
    if (bagTab === 'types') { renderTypeBag(); return; }
    const list = $('#bag-list');
    list.innerHTML = '';
    $('#bag-hint').textContent = state.next.minRarity || state.next.shinyMult > 1 ?
      t('nextActive', { x: [state.next.minRarity ? itemName('lure') : '', state.next.shinyMult > 1 ? itemName('charm') : ''].filter(Boolean).join(' + ') }) : '';
    for (const k of Object.keys(ITEMS)) {
      const why = itemUsable(k);
      const el = document.createElement('div');
      el.className = 'item' + (state.bag[k] ? '' : ' empty');
      el.innerHTML = '<img alt=""><b></b><button class="btn small"></button><p></p>';
      el.querySelector('img').src = itemIcon(k);
      el.querySelector('b').innerHTML = itemName(k) + '<span class="qty">×' + state.bag[k] + '</span>';
      el.querySelector('p').textContent = itemDesc(k) + (why && state.bag[k] ? ' (' + why + ')' : '');
      const btn = el.querySelector('button');
      btn.textContent = t('use');
      btn.disabled = !!why;
      if (why) btn.classList.add('ghost');
      btn.addEventListener('click', () => useItem(k));
      list.appendChild(el);
    }
  }

  function renderTypeBag() {
    const list = $('#bag-list');
    list.innerHTML = '';
    $('#bag-hint').textContent = t('typeBagHint', { pct: fmtPct(typeShinyPct()), bonus: TYPE_SHINY_BONUS });
    // Prima quelli che possiedi, poi gli altri in ordine di tipo.
    const order = TYPE_IDS.slice().sort((a, b) => (state.tbag[b] > 0) - (state.tbag[a] > 0) || a - b);
    for (const ty of order) {
      const n = state.tbag[ty];
      const el = document.createElement('div');
      el.className = 'item' + (n ? '' : ' empty');
      el.innerHTML = '<img alt=""><b></b><button class="btn small"></button><p></p>';
      el.querySelector('img').src = typeIcon(ty);
      el.querySelector('b').innerHTML = typeItem(ty) + '<span class="qty">×' + n + '</span>';
      el.querySelector('p').textContent = t('typeItemDesc', { type: TYPES(ty) });
      const btn = el.querySelector('button');
      btn.textContent = t('use');
      btn.disabled = !n;
      if (!n) btn.classList.add('ghost');
      btn.addEventListener('click', () => useTypeItem(ty));
      list.appendChild(el);
    }
  }

  function useItem(k) {
    if (itemUsable(k)) return;
    const p = pet();
    if (k === 'stone') { chooseBranch(p); return; }
    state.bag[k] -= 1;
    $('#bag').classList.add('hidden');
    if (k === 'candy') levelUp(p, itemName('candy'));
    else if (k === 'medicine') {
      if (p.ko) revive(p, 80, t('reviveMedicine'));
      else { p.health = 100; p.food = Math.max(p.food, 80); }
    } else if (k === 'lure') state.next.minRarity = 1;
    else if (k === 'charm') state.next.shinyMult = 5;
    else if (k === 'whistle') for (let i = 1; i <= 5; i++) encounter(t('ultraTitle', { i }));
    else if (k === 'master') encounter(t('masterTitle'), { minRarity: 3, onlyNew: true });
    else if (k === 'leftovers') {
      state.leftoversUntil = Math.max(Date.now(), state.leftoversUntil) + LEFTOVERS_MS;
      notify({ title: t('leftTitle'), img: itemIcon('leftovers'), cls: 'is-item', name: t('leftName'),
        note: t('leftNote', { d: fmtDur(state.leftoversUntil - Date.now()) }) });
    } else if (k === 'boost') {
      // Se è già attivo, si aggiungono altre 24 ore.
      state.boostUntil = Math.max(Date.now(), state.boostUntil) + BOOST_MS;
      notify({ title: t('boostTitle'), img: itemIcon('boost'), cls: 'is-item', name: t('boostName'),
        note: t('boostNote', { d: fmtDur(state.boostUntil - Date.now()) }) });
    }
    save();
    renderPet();
    renderSide();
  }

  function chooseBranch(p) {
    const ev = evoInfo(p);
    const list = $('#bag-list');
    list.innerHTML = '';
    $('#bag-hint').textContent = t('branchHint', { who: label(p) });
    for (const [to] of ev.open) {
      const b = document.createElement('button');
      b.className = 'branch';
      b.innerHTML = '<img alt=""><span></span>';
      b.querySelector('img').src = sprite(to, p.shiny);
      b.querySelector('span').textContent = name(to);
      b.addEventListener('click', () => {
        state.bag.stone -= 1;
        $('#bag').classList.add('hidden');
        evolve(p, to);
        save(); renderPet(); renderSide();
      });
      list.appendChild(b);
    }
    const back = document.createElement('button');
    back.className = 'btn ghost small';
    back.textContent = t('cancel');
    back.addEventListener('click', renderBag);
    list.appendChild(back);
  }
  $('#bag-btn').addEventListener('click', () => { renderBag(); $('#bag').classList.remove('hidden'); });

  // ---------- Timer di concentrazione ----------
  // Tocco: parte il timer; se sta già andando, chiede se annullarlo.
  $('#focus-btn').addEventListener('click', () => {
    if (state.focus.endsAt && !confirm(t('focusCancelAsk'))) return;
    state.focus.endsAt = state.focus.endsAt ? null : Date.now() + FOCUS_MIN * 60 * 1000;
    save();
    renderFocus();
  });
  function renderFocus() {
    const f = state.focus;
    const box = $('#focus-btn');
    if (f.endsAt && Date.now() >= f.endsAt) finishFocus();
    box.classList.toggle('running', !!f.endsAt);
    if (f.endsAt) {
      const s = Math.max(0, Math.ceil((f.endsAt - Date.now()) / 1000));
      $('#focus-time').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    } else {
      $('#focus-time').textContent = FOCUS_MIN + "'";
    }
    const done = f.done % 4;
    $('#focus-pips').innerHTML = [0, 1, 2, 3].map((i) => '<img src="sprites/items/ui-ball.png" alt=""' + (i < done ? ' class="on"' : '') + '>').join('');
    box.title = t('focusToNext', { n: 4 - done });
  }
  function finishFocus() {
    const f = state.focus;
    f.endsAt = null;
    f.done += 1;
    const p = pet();
    if (p && !p.ko) { p.play = clamp(p.play + 20); gainXp(p, GOAL_XP.focus); }
    notify({ title: t('focusTitle'), img: p ? monSprite(p) : null, name: t('focusName', { m: FOCUS_MIN }),
      note: p && !p.ko ? t('focusNote', { who: label(p), pct: Math.round(GOAL_XP.focus * 100) }) : '' });
    if (f.done % 4 === 0) giveItem(pickItem(), t('focusItemTitle'), t('focusItemWhy'));
    save();
    renderPet();
    renderSide();
  }

  // ---------- Animazione a 2 frame ----------
  // Gli sprite frontali sono fogli 64x128 (frame 0 sopra, frame 1 sotto) mostrati in un riquadro
  // quadrato; window.ANIMS ha la sequenza del gioco per ogni specie, con le durate in 1/60 di secondo.
  const ANIM_EVERY = 12000;                       // il compagno ripete la sua animazione ogni 12 s
  function playFrames(img) {
    const m = /\/(?:normal|shiny)\/([\w-]+)\.png$/.exec(img.getAttribute('src') || '');
    const seq = m && window.ANIMS && window.ANIMS[m[1]];
    clearTimeout(img._animT);
    img.style.objectPosition = '';
    if (!seq) return;
    let i = 0;
    const step = () => {
      if (i >= seq.length) { img.style.objectPosition = ''; return; }
      const [frame, ticks] = seq[i++];
      img.style.objectPosition = frame ? '50% 100%' : '';
      img._animT = setTimeout(step, ticks * 1000 / 60);
    };
    step();
  }
  setInterval(() => {
    const p = pet();
    if (p && !p.ko && !state.sleep.since && document.visibilityState !== 'hidden') playFrames($('#avatar'));
  }, ANIM_EVERY);

  // ---------- Pannelli ----------
  function setBar(el, v) {
    el.style.width = Math.round(v) + '%';
    el.className = v < 25 ? 'low' : v < 50 ? 'mid' : '';
  }
  function renderPet() {
    const p = pet();
    const box = $('#pet');
    box.classList.toggle('shiny', !!(p && p.shiny));
    box.classList.toggle('ko', !!(p && p.ko));
    box.classList.toggle('sleeping', !!state.sleep.since);
    $('#pet-zz').classList.toggle('hidden', !state.sleep.since);
    $('#night-zz').classList.toggle('hidden', !state.sleep.since);
    $('#pet-slp').classList.toggle('hidden', !state.sleep.since || !pet() || pet().ko);
    if (!p) return;
    const src = monSprite(p);
    if ($('#avatar').getAttribute('src') !== src) {
      $('#avatar').src = src;
      $('#night-avatar').src = src;
      if (!p.ko && !state.sleep.since) playFrames($('#avatar'));
    }
    $('#avatar-name').textContent = label(p);
    $('#pet-level').textContent = t('lvRar', { lv: p.lv, rar: RARITY(rarity(p.id)) });
    const buffs = [];
    if (boostActive()) buffs.push(t('buffExp', { d: fmtDur(state.boostUntil - Date.now()) }));
    if (Date.now() < state.leftoversUntil) buffs.push(t('buffLeft', { d: fmtDur(state.leftoversUntil - Date.now()) }));
    $('#pet-buffs').textContent = buffs.join(' · ');
    $('#pet-alive').classList.toggle('hidden', p.ko);
    $('#pet-ko').classList.toggle('hidden', !p.ko);
    if (p.ko) {
      $('#pet-ko-text').textContent = t('koText', { f: p.find, n: FIND_GOALS });
      $('#b-find').style.width = (100 * p.find / FIND_GOALS) + '%';
      return;
    }
    setBar($('#b-food'), p.food);
    setBar($('#b-play'), p.play);
    setBar($('#b-health'), p.health);
    const need = xpNeed(p.lv);
    $('#b-xp').style.width = Math.min(100, 100 * p.xp / need) + '%';
    const wait = (p.nextAutoAt || Date.now() + autoEvery(p)) - Date.now();
    $('#pet-cool').textContent = t('expLine', { xp: Math.floor(p.xp), need }) +
      (growing(p) ? t('autoIn', { d: fmtDur(wait) }) : t('paused', { why: p.food < GROW_MIN ? t('hungry') : t('sad') }));
    const ev = evoInfo(p);
    $('#pet-evo').textContent = ev.level == null ? t('noEvo') :
      !ev.open.length ? t('noEvoOwned', { list: ev.blocked.map((x) => name(x)).join(', ') }) :
      t('evoAt', { lv: Math.min.apply(null, ev.open.map((x) => x[1])) }) + (ev.open.length > 1 ? t('randomBranch') : '');
    $('#pet-rest').textContent = t('rest', { d: fmtDur(state.sleep.min * 60000) });
    $('#sleep-btn').textContent = state.sleep.since ? t('wakeUp') : t('sleep');
  }
  function renderSide() {
    const n = streakNow();
    $('#streak-days').innerHTML = '<b class="pixel">' + n + '</b> ' + t('streakDays', n);
    $('#shiny-odds').textContent = t('shinyOdds', { pct: fmtOdds(shinyPctNow()) });
    $('#emblems').innerHTML = state.milestones.map((m) => '<span>' + m + '</span>').join('');
    const items = Object.values(state.bag).reduce((a, b) => a + b, 0) + Object.values(state.tbag).reduce((a, b) => a + b, 0);
    $('#bag-count').textContent = items;
    $('#bag-count').classList.toggle('hidden', !items);
    const b = boostTypes();
    // Tipi più frequenti: freccia "^" dei menu e le etichette colorate dei tipi di Smeraldo.
    $('#w-boost').innerHTML = b.length ? '<img class="up" src="sprites/fx/up.png" alt="">' +
      b.map((ty) => '<img class="type" src="sprites/fx/type-' + ty + '.png" alt="' + TYPES(ty) + '" title="' + TYPES(ty) + '">').join('') : '';
    $('#w-boost').classList.toggle('many', b.length > 3);   // di notte con tempo sereno sono 4: più piccole per stare su una riga
    $('#w-boost').setAttribute('aria-label', b.length ? t('favTypes', { list: b.map(TYPES).join(', ') }) : '');
    renderFocus();
  }

  // ---------- Collezione ----------
  // Le celle mostrano l'icona del menu di Smeraldo (2 frame, saltella via CSS).
  function cell(id, form, cls, top, topCls) {
    const c = document.createElement('div');
    c.className = 'cell ' + cls;
    c.innerHTML = '<img class="icon" loading="lazy" alt=""><div></div>' + (top ? '<span class="' + topCls + '"></span>' : '');
    c.querySelector('img').src = monIcon(id, form);
    if (top) c.querySelector('span').textContent = top;
    return c;
  }
  function renderDex() {
    const cur = pet();
    $('#dex-hint').textContent = cur && cur.ko ? t('dexKo', { who: label(cur) }) : t('dexHint');
    const team = $('#team-grid');
    team.innerHTML = '';
    const fi = (p) => formsOf(p.id).indexOf(normForm(p.id, p.form));
    const sorted = state.pets.slice().sort((a, b) => a.id - b.id || fi(a) - fi(b) || a.shiny - b.shiny);
    for (const p of sorted) {
      const c = cell(p.id, p.form, 'owned' + (p.shiny ? ' has-shiny' : '') + (p.ko ? ' ko' : '') + (p.uid === state.companion ? ' current' : ''),
        'Lv' + p.lv, 'lv');
      c.querySelector('div').textContent = label(p);
      c.addEventListener('click', () => { if (setCompanion(p.uid)) renderDex(); });
      team.appendChild(c);
    }
    $('#team-count').textContent = state.pets.length;
    const grid = $('#dex-grid');
    grid.innerHTML = '';
    const frag = document.createDocumentFragment();
    let seenN = 0;
    for (const { id, form } of ENTRIES) {
      const e = state.seen[entryKey(id, form)];
      if (e) seenN++;
      const c = cell(id, form, e ? 'seen' : 'locked', e && e.s ? '★' : '', 'badge');
      c.querySelector('div').textContent = e ? name(id, form) : '#' + pad3(id) + (form ? ' ' + (formName(form) || form.toUpperCase()) : '');
      frag.appendChild(c);
    }
    grid.appendChild(frag);
    $('#seen-count').textContent = seenN + '/' + ENTRIES.length;
  }
  $('#pet-sprite-btn').addEventListener('click', () => { renderDex(); $('#dex').classList.remove('hidden'); });
  document.querySelectorAll('.overlay .close').forEach((b) => b.addEventListener('click', () => b.closest('.overlay').classList.add('hidden')));

  // ---------- Impostazioni ----------
  $('#gear').addEventListener('click', () => {
    const s = state.settings;
    $('#set-lang').value = lang;
    $('#set-city').value = s.city || '';
    $('#set-odds').value = s.shinyPct;
    $('#set-night-from').value = s.nightFrom;
    $('#set-night-to').value = s.nightTo;
    $('#set-msg').textContent = '';
    $('#settings').classList.remove('hidden');
  });
  $('#settings-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const s = state.settings;
    const pct = parseFloat($('#set-odds').value);
    s.shinyPct = isNaN(pct) ? 2 : Math.min(100, Math.max(0, pct));
    s.nightFrom = Math.min(23, Math.max(0, parseInt($('#set-night-from').value, 10) || 0));
    s.nightTo = Math.min(23, Math.max(0, parseInt($('#set-night-to').value, 10) || 0));
    if ($('#set-lang').value !== lang) { s.lang = lang = $('#set-lang').value; applyLang(); }
    const city = $('#set-city').value.trim();
    if (city && city !== s.city) {
      $('#set-msg').textContent = t('searching');
      try {
        Object.assign(s, await geocode(city));
      } catch (e) {
        $('#set-msg').textContent = t('cityErr');
        save();
        return;
      }
    }
    save();
    weather();
    updateNight();
    $('#settings').classList.add('hidden');
  });

  // ---------- Protezione AMOLED ----------
  const SHIFTS = [[0, 0], [4, 2], [-3, 4], [2, -3], [-4, -2], [3, 3]];
  let shiftIdx = 0;
  function pixelShift() {
    shiftIdx = (shiftIdx + 1) % SHIFTS.length;
    const [x, y] = SHIFTS[shiftIdx];
    $('#stage').style.transform = 'translate(' + x + 'px,' + y + 'px)';
    const nx = Math.round((Math.random() * 2 - 1) * 12), ny = Math.round((Math.random() * 2 - 1) * 12);
    $('#night-box').style.transform = 'translate(' + nx + 'px,' + ny + 'px)';
  }

  // ---------- Testi della pagina ----------
  // Gli elementi con data-i18n (testo), data-i18n-ph (segnaposto) e data-i18n-aria prendono il testo da i18n.js.
  function applyLang() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    tickClock();
    renderGoals();
    renderPet();
    renderSide();
  }

  // ---------- Avvio ----------
  applyLang();
  renderGoals();
  checkStreak();   // conta anche gli obiettivi completati prima dell'avvio
  tickClock();
  simulate();
  pixelShift();
  weather();
  setInterval(tickClock, 10 * 1000);
  setInterval(simulate, 30 * 1000);
  setInterval(() => { if (state.focus.endsAt) renderFocus(); }, 1000);
  setInterval(pixelShift, 2 * 60 * 1000);
  setInterval(weather, 30 * 60 * 1000);
  window.__deskdex = { state: () => state, simulate, save, findEncounter, rarity, evoInfo, checkEvolution, boostTypes, useItem, restCheck, finishFocus, useTypeItem, types, autoEvery, shinyPctNow, typeShinyPct, encounter, markSeen, playFrames, ENTRIES, castformForm, owns, t, applyLang, name };
})();
