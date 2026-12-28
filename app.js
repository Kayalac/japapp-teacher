'use strict';
{
const $ = (s, r = document) => r.querySelector(s), app = $('#app'), dlg = $('#dlg');
const rnd = n => Math.floor(Math.random() * n), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const shuf = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = n => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - n); return day(d); };

/* ---------- kana y rōmaji ---------- */
const RO = {};
const rows = { '':'あいうえお', k:'かきくけこ', s:'さしすせそ', t:'たちつてと', n:'なにぬねの', h:'はひふへほ', m:'まみむめも', r:'らりるれろ', g:'がぎぐげご', z:'ざじずぜぞ', d:'だぢづでど', b:'ばびぶべぼ', p:'ぱぴぷぺぽ' };
for (const c in rows) [...rows[c]].forEach((k, i) => RO[k] = c + 'aiueo'[i]);
Object.assign(RO, { や:'ya', ゆ:'yu', よ:'yo', わ:'wa', を:'o', ん:'n', し:'shi', ち:'chi', つ:'tsu', ふ:'fu', じ:'ji', ぢ:'ji', づ:'zu' });
for (const k of 'きにひみりぎびぴしちじ') 'ゃゅょ'.split('').forEach((y, i) => RO[k + y] = ('しちじ'.includes(k) ? RO[k].slice(0, -1) : RO[k][0] + 'y') + 'auo'[i]);
const hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
const kata = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96));
const PART = { は:'wa', へ:'e', を:'o', こんにちは:'konnichiwa', こんばんは:'konbanwa' };
function roma(s, token) {
  if (token && PART[s]) return PART[s];
  s = hira(s); let out = '', dbl = false;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === 'っ') { dbl = true; continue; }
    if (s[i] === 'ー') { out += out.slice(-1); continue; }
    let r = RO[s.slice(i, i + 2)]; if (r) i++; else r = RO[s[i]] || s[i];
    if (dbl) { r = (r.startsWith('ch') ? 't' : r[0]) + r; dbl = false; }
    out += r;
  }
  return out;
}
// Acepta las formas habituales de escribir rōmaji (ō, ou, oo; si/shi; tu/tsu…).
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0304\u0302]/g, '').replace(/[^a-z]/g, '')
  .replace(/tch/g, 'cch').replace(/sy/g, 'sh').replace(/[zj]y/g, 'j').replace(/ty/g, 'ch').replace(/si/g, 'shi').replace(/ti/g, 'chi').replace(/tu/g, 'tsu').replace(/(?<![sc])hu/g, 'fu').replace(/[zd]i/g, 'ji').replace(/du/g, 'zu').replace(/wo/g, 'o').replace(/mb/g, 'nb').replace(/mp/g, 'np')
  .replace(/ou|oo/g, 'o').replace(/uu/g, 'u').replace(/aa/g, 'a').replace(/ee|ei/g, 'e').replace(/ii/g, 'i');

/* ---------- temario ---------- */
const ITEMS = {}, LESSONS = [];
const tok = t => { const [k, j] = t.split(':'); return [k, j || k]; };
COURSE.forEach((u, ui) => {
  u.first = LESSONS.length;
  for (const l of u.lessons) {
    l.unit = ui; l.keys = []; l.glyph = '';
    const add = it => { if (!ITEMS[it.key]) ITEMS[it.key] = it; if (!l.keys.includes(it.key)) l.keys.push(it.key); };
    for (const c of l.k?.split(' ') || []) add({ t: 'k', key: 'k:' + c, c, r: roma(c), hint: HINTS[c] });
    for (const x of l.j || []) { const [c, r, e] = x.split('|'); add({ t: 'j', key: 'j:' + c, c, r, e }); }
    for (const x of l.w || []) { const [a, e] = x.split('|'), [k, j] = tok(a); add({ t: 'w', key: 'w:' + k, c: [[k, j]], r: roma(k, 1), e }); }
    for (const x of l.s || []) { const [a, e] = x.split('|'), c = a.split(' ').map(tok); add({ t: 's', key: 's:' + c.map(t => t[0]).join(''), c, r: c.map(t => roma(t[0], 1)).join(' '), e }); }
    const f = ITEMS[l.keys[0]]; l.glyph = typeof f.c === 'string' ? [...f.c][0] : f.c[0][0].slice(0, 2);
    LESSONS.push(l);
  }
  LESSONS.push({ id: 'r-' + u.lessons[0].id, name: 'Repaso de la unidad', unit: ui, rev: 1, keys: u.lessons.flatMap(l => l.keys) });
  u.last = LESSONS.length - 1;
});
const byId = id => LESSONS.find(l => l.id === id);
const gloss = k => GLOSS[k] || ITEMS['w:' + k]?.e || '';
const plain = it => typeof it.c === 'string' ? it.c : it.c.map(t => t[0]).join('');

/* ---------- progreso ---------- */
const LS = 'japapp.v1';
const fresh = () => ({ v: 1, epoch: 0, upd: 0, done: {}, days: {}, items: {}, hearts: { n: 5, t: 0 }, set: { ro: 'auto', kj: false, inf: false, snd: true, rate: .85, goal: 20 } });
let D = fresh();
const fix = d => { const f = fresh(); return d && d.v === 1 ? { ...f, ...d, set: { ...f.set, ...d.set }, hearts: { ...f.hearts, ...d.hearts } } : f; };
try { D = fix(JSON.parse(localStorage.getItem(LS))); } catch {}
function merge(a, b) {
  if (a.epoch !== b.epoch) return a.epoch > b.epoch ? a : b;
  const n = a.upd >= b.upd ? a : b, o = n === a ? b : a, m = { ...n, done: { ...n.done }, days: { ...n.days }, items: { ...n.items } };
  for (const k in o.done) m.done[k] = Math.max(m.done[k] || 0, o.done[k]);
  for (const k in o.days) m.days[k] = Math.max(m.days[k] || 0, o.days[k]);
  for (const k in o.items) if (!m.items[k] || m.items[k][2] < o.items[k][2]) m.items[k] = o.items[k];
  return m;
}
let ref = null, cloud = 'local', timer = 0, busy = false;
const local = () => { try { localStorage.setItem(LS, JSON.stringify(D)); } catch {} };
function save() { D.upd = Date.now(); local(); if (ref) { clearTimeout(timer); timer = setTimeout(sync, 2500); } }
// Lee antes de escribir, para no pisar lo guardado desde otro dispositivo.
async function sync() {
  if (!ref || busy) return; busy = true;
  try {
    const s = await ref.get();
    if (!s.exists && s.metadata?.fromCache) throw 0;
    const old = s.exists ? JSON.parse(s.data().json) : null, before = JSON.stringify(D);
    if (old) D = merge(D, fix(old));
    const now = JSON.stringify(D);
    if (now !== before) { local(); if (!S) render(); }
    if (D.upd && (!old || JSON.stringify(old) !== now)) await ref.set({ json: now });
    cloud = 'ok';
  } catch { cloud = 'error'; }
  busy = false;
  const el = $('#cloud'); if (el) el.textContent = cloudText();
}
const cloudText = () => ({ ok: 'Guardado en tu cuenta. Puedes seguir en otro dispositivo.', error: 'Guardado en este dispositivo. Se copiará a tu cuenta al recuperar la conexión.', local: 'Guardado en este navegador.' })[cloud];
let tts = null;
if (window.claude?.use) {
  Promise.all([claude.use('db'), claude.use('user')]).then(async ([db, user]) => {
    const id = db && user && await user.id(); if (!id) return;
    ref = db.doc(`data/users/${id}/progress`); sync();
  }).catch(() => {});
  claude.use('tts').then(t => tts = t).catch(() => {});
  addEventListener('visibilitychange', () => { if (ref) sync(); });
}
const isDone = id => (D.done[id] || 0) > 0;
const cur = () => { const i = LESSONS.findIndex(l => !isDone(l.id)); return i < 0 ? LESSONS.length : i; };
const xpAll = () => Object.values(D.days).reduce((a, b) => a + b, 0);
function streak() { let n = 0, i = D.days[daysAgo(0)] ? 0 : 1; while (D.days[daysAgo(i)]) { n++; i++; } return n; }
const HR = 20 * 60e3;
function hearts() {
  const h = D.hearts; if (h.n >= 5) return 5;
  const g = Math.floor((Date.now() - h.t) / HR);
  if (g > 0) { h.n = Math.min(5, h.n + g); h.t += g * HR; }
  return h.n;
}
const lose = () => { const n = hearts(); if (n >= 5) D.hearts.t = Date.now(); D.hearts.n = Math.max(0, n - 1); save(); };
const gain = () => { D.hearts.n = Math.min(5, hearts() + 1); save(); };
const GAP = [0, 4, 24, 72, 168, 384].map(h => h * 36e5);
// items[clave] = [fuerza 0-5, próxima revisión, última vez]
function grade(key, ok) { const o = D.items[key] || [0, 0, 0], s = clamp(o[0] + (ok ? 1 : -1), 0, 5), t = Date.now(); D.items[key] = [s, ok ? t + GAP[s] : t, t]; }
const due = () => Object.keys(D.items).filter(k => ITEMS[k] && D.items[k][1] <= Date.now()).sort((a, b) => D.items[a][0] - D.items[b][0] || D.items[a][1] - D.items[b][1]);
const known = () => { const s = new Set(S?.seen || []); for (const l of LESSONS) if (l.k && isDone(l.id)) for (const k of l.k.split(' ')) s.add(k); return s; };

/* ---------- sonido ---------- */
let voices = []; const ss = window.speechSynthesis;
const loadV = () => { voices = ss?.getVoices() || []; }; if (ss) { loadV(); ss.addEventListener?.('voiceschanged', loadV); }
const jaVoice = () => { const v = voices.filter(v => /^ja/i.test(v.lang)); return v.find(v => /premium|enhanced|siri|google|natural/i.test(v.name)) || v.find(v => /kyoko|o-ren|nanami/i.test(v.name)) || v[0]; };
const other = t => tts?.speak(t, { rate: clamp(D.set.rate, .7, 1.2) }).catch(() => {});
let spTimer = 0;
function say(t, slow) {
  clearTimeout(spTimer);
  const v = jaVoice();
  if (!ss || (voices.length && !v)) return other(t);
  const u = new SpeechSynthesisUtterance(t); u.lang = 'ja-JP'; if (v) u.voice = v; u.rate = slow ? .5 : D.set.rate;
  let on = false; u.onstart = () => { on = true; };
  if (ss.speaking || ss.pending) ss.cancel();
  ss.speak(u);
  spTimer = setTimeout(() => { if (!on && tts) { ss.cancel(); other(t); } }, 2500);
}
// La voz lee bien las frases con kanji, salvo estas palabras, que se le dan en kana.
const RISKY = new Set(['何', '日本', '家', '市場']);
function voice(it) {
  if (it.t === 'k') return kata(it.c); // «は» suelto se leería «wa»
  if (it.t === 'j') return it.r;
  if (it.t === 'w') return it.c[0][0];
  return it.c.map(t => RISKY.has(t[1]) ? t[0] : t[1]).join('') + (it.e.endsWith('?') ? '？' : '。');
}
const sayKey = (k, slow) => say(voice(ITEMS[k]), slow);
let ac;
function beep(ns) {
  if (!D.set.snd) return;
  try { ac ||= new (window.AudioContext || webkitAudioContext)(); ac.resume(); ns.forEach(([f, at, d = .13], i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(.16, t + .015); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); }); } catch {}
}
const SFX = { ok: () => beep([[659, 0], [988, .09, .22]]), bad: () => beep([[220, 0, .16], [175, .13, .25]]), end: () => beep([[523, 0], [659, .11], [784, .22], [1047, .33, .45]]) };

/* ---------- texto japonés ---------- */
const needRo = (s, set) => D.set.ro === 'always' || (D.set.ro === 'auto' && [...s].some(c => /[ぁ-んァ-ヶ]/.test(c) && !'っゃゅょッャュョァィゥェォ'.includes(c) && !set.has(c)));
function jp(toks, { ro = true, tap = false } = {}) {
  const set = known();
  return `<span class="jp" lang="ja">${toks.map(([k, j]) => {
    const body = D.set.kj && j !== k ? `<ruby>${j}<rt>${k}</rt></ruby>` : k, r = ro && needRo(k, set) ? `<i lang="ja-Latn">${roma(k, 1)}</i>` : '';
    return tap ? `<button data-g="${k}">${body}${r}</button>` : `<span>${body}${r}</span>`;
  }).join('')}</span>`;
}
const show = (it, o) => typeof it.c === 'string' ? `<span lang="ja">${it.c}</span>` : jp(it.c, o);
const readR = it => it.t === 'j' ? `<span lang="ja">${it.r}</span> · ${roma(it.r)}` : it.r;

/* ---------- generador de ejercicios ---------- */
const same = (a, b) => a.t === b.t && (a.t !== 'k' || (a.c.length === b.c.length && /[ァ-ヶ]/.test(a.c) === /[ァ-ヶ]/.test(b.c)));
function pool(it, near) {
  const until = Math.max(0, LESSONS.findIndex(l => l.keys.includes(it.key)));
  const all = [...shuf(near), ...shuf(LESSONS.slice(0, until + 1).flatMap(l => l.keys)), ...shuf(LESSONS.slice(until + 1).flatMap(l => l.keys))];
  const out = [it], ok = b => out.every(a => a.key !== b.key && plain(a) !== plain(b) && a.r !== b.r && (!a.e || a.e !== b.e));
  for (const k of all) { const b = ITEMS[k]; if (same(it, b) && ok(b)) out.push(b); if (out.length === 4) break; }
  return shuf(out.map(i => i.key));
}
const pick = (key, m, near) => ({ x: 'pick', m, key, opts: pool(ITEMS[key], near) });
const MODES = { k: ['c2r', 'r2c', 'hear'], j: ['c2e', 'e2c', 'c2r'], w: ['c2e', 'e2c', 'hear'], s: ['c2e', 'hearE'] };
const PT = { は:'をにで', を:'にので', に:'をのは', が:'にへの', の:'をにへ', で:'をのが', と:'をにへ', も:'をにへ', か:'をはに' };
function build(key, near) {
  const it = ITEMS[key], have = it.c.map(t => t[0]);
  const extra = shuf([...near, ...Object.keys(ITEMS).filter(k => k[0] === 'w').slice(0, 40)].flatMap(k => ITEMS[k].t === 'w' || ITEMS[k].t === 's' ? ITEMS[k].c : [])).filter(t => !PT[t[0]] && !have.includes(t[0]) && gloss(t[0]) !== '' && !have.some(h => gloss(h) === gloss(t[0])));
  const ex = []; for (const t of extra) if (!ex.some(e => e[0] === t[0]) && ex.length < Math.max(2, 5 - have.length)) ex.push(t);
  return { x: 'build', key, tiles: shuf([...it.c, ...ex]) };
}
function gap(key) {
  const c = ITEMS[key].c; let at = c.map((t, i) => PT[t[0]] ? i : -1).filter(i => i >= 0);
  if (at.length > 1) at = at.filter(i => c[i][0] !== 'か'); if (!at.length) return null;
  const i = at[rnd(at.length)]; return { x: 'gap', key, i, opts: shuf([c[i][0], ...PT[c[i][0]]]) };
}
const canBuild = k => ITEMS[k].t === 's' && ITEMS[k].c.length > 1;
const canTrace = k => typeof ITEMS[k].c === 'string' && STROKES[ITEMS[k].c];
function match(keys) {
  const out = [];
  for (const k of shuf(keys)) { const i = ITEMS[k]; if (i.t !== 's' && (!out.length || i.t === ITEMS[out[0]].t) && !out.some(o => ITEMS[o].r === i.r || (i.e && ITEMS[o].e === i.e) || plain(ITEMS[o]) === plain(i))) out.push(k); if (out.length === 5) break; }
  return out.length > 3 ? { x: 'match', keys: out, a: shuf(out), b: shuf(out) } : null;
}
function lessonQ(l) {
  const q = [], n = l.keys, base = n.filter(k => ITEMS[k].t !== 's'), sen = n.filter(k => ITEMS[k].t === 's');
  if (l.tip) q.push({ x: 'tip', html: l.tip });
  const later = [];
  base.forEach((k, i) => {
    q.push({ x: 'teach', key: k });
    const t = ITEMS[k].t, ms = MODES[t]; later.push([k, i]);
    if (canTrace(k) && (i % 2 === 0 || t === 'j')) q.push({ x: 'trace', key: k });
    if (i % 2 === 1 || i === base.length - 1) while (later.length) { const [a, j] = later.shift(); q.push(pick(a, ms[j % 2], n)); }
  });
  if (l.k || l.j) {
    const r = shuf(base);
    if (l.k) q.push(pick(r[0], 'hear', n), pick(r[1], 'hear', n), { x: 'type', key: r[2] }, pick(r[3 % r.length], 'c2r', n), pick(r[4 % r.length], 'r2c', n));
    else r.forEach(k => q.push(pick(k, 'c2r', n)));
  } else if (!sen.length) shuf(base).slice(0, 5).forEach((k, i) => q.push(i === 2 ? { x: 'type', key: k } : pick(k, i % 2 ? 'hear' : 'e2c', n)));
  else if (base.length) q.push(pick(base[rnd(base.length)], 'hear', n));
  sen.forEach((k, i) => { q.push(pick(k, i % 3 === 2 ? 'hearE' : 'c2e', n)); if (canBuild(k)) q.push(build(k, n)); });
  shuf(sen).map(gap).filter(Boolean).slice(0, 2).forEach(g => q.push(g));
  const m = match(base); if (m) q.push(m);
  return q;
}
function mixQ(keys, n) {
  const q = [], ks = keys.slice(0, n);
  ks.forEach((k, i) => {
    const t = ITEMS[k].t, r = rnd(6);
    if (t === 's') { const g = r > 3 && gap(k); q.push(g || (canBuild(k) && r > 0 ? build(k, keys) : pick(k, MODES.s[r % 2], keys))); }
    else if (r === 5 && canTrace(k)) q.push({ x: 'trace', key: k });
    else if (r === 4 && t !== 'j') q.push({ x: 'type', key: k });
    else q.push(pick(k, MODES[t][(i + r) % 3], keys));
  });
  const m = match(keys); if (m) q.push(m);
  return q;
}

/* ---------- sesión ---------- */
let S = null, U = {}, tab = 'path', kt = 'h', listQ = '';
function start(kind, id, title, q) { S = { kind, id, title, q, i: 0, ok: 0, bad: 0, total: q.length, good: 0, t0: Date.now(), seen: [], miss: {}, mute: false, lives: 3 }; dlg.close(); renderLes(); }
function go(l) {
  if (!D.set.inf && hearts() < 1) return noHearts();
  start(l.rev ? 'review' : 'lesson', l.id, l.name, l.rev ? mixQ(shuf(l.keys), 15) : lessonQ(l));
}
function practice() {
  let ks = due(); if (ks.length < 6) ks = [...ks, ...shuf(Object.keys(D.items).filter(k => ITEMS[k] && !ks.includes(k))).sort((a, b) => D.items[a][0] - D.items[b][0])];
  if (!ks.length) { tab = 'path'; return render(); }
  start('practice', '', 'Repaso', mixQ(ks.slice(0, 12), 12));
}
function exam(ui) { start('exam', String(ui), 'Examen', mixQ(shuf([...new Set(LESSONS.slice(0, COURSE[ui].first).flatMap(l => l.keys))]), 14)); }
const item = () => ITEMS[S.q[S.i].key];
const spkBtn = (big) => `<button class="spk ${big ? 'big' : ''}" data-act="say" aria-label="Escuchar">${I.spk}</button>`;
const free = e => e.x === 'tip' || e.x === 'teach';
function renderLes() {
  const e = S.q[S.i]; U = { sel: null, done: false, picked: [], hit: [], a: null, b: null, fails: 0 };
  // Sin audio, los ejercicios de escuchar pasan a ser de leer.
  if (S.mute && e.x === 'pick' && e.m.startsWith('hear')) e.m = e.m === 'hearE' ? 'c2e' : ITEMS[e.key].t === 'k' ? 'r2c' : 'e2c';
  const lives = S.kind === 'exam' ? S.lives : D.set.inf ? '∞' : hearts(), h = S.kind === 'practice' ? '' : `<span class="stat" aria-label="Vidas">${I.heart}<span id="lv">${lives}</span></span>`;
  app.innerHTML = `<div class="les"><header class="lhead"><button class="icon" data-act="quit" aria-label="Salir de la lección">${I.x}</button><div class="bar" role="progressbar" aria-label="Avance" aria-valuenow="${Math.round(S.good / S.total * 100)}"><i style="width:${S.good / S.total * 100}%"></i></div>${h}</header><div class="lbody"><div class="ex">${VIEW[e.x](e)}</div></div><footer class="foot" id="foot"></footer></div>`;
  foot();
  if (e.x === 'teach' || (e.x === 'pick' && (e.m.startsWith('hear') || (e.m[0] === 'c' && item().t !== 'k' && e.m !== 'c2r')))) sayKey(e.key);
  if (e.x === 'teach') { if (item().t === 'k') S.seen.push(item().c); if (canTrace(e.key)) animate($('.pad'), item().c); }
  if (e.x === 'trace') tracer($('.pad'), item().c, f => { U.done = true; if (f < 4) grade(e.key, true); SFX.ok(); sayKey(e.key); result(true, true); }, t => { $('#th').textContent = t; });
  if (e.x === 'type') $('#ans').focus({ preventScroll: true });
}
const ASK = { c2r: '¿Cómo se lee?', r2c: '¿Qué signo es?', hear: 'Escucha y elige', hearE: '¿Qué significa lo que oyes?', c2e: '¿Qué significa?', e2c: '¿Cómo se dice?' };
const VIEW = {
  tip: e => `<h2>Antes de empezar</h2><div class="mid">${daruma('calm', 1, 'tipd')}<div class="tip">${e.html}</div></div>`,
  teach: e => {
    const it = ITEMS[e.key], one = typeof it.c === 'string', drawn = one && STROKES[it.c];
    let hint = it.hint || '';
    if (it.t === 'k' && !hint) {
      const [b, m] = it.c.normalize('NFD'), h = hira(it.c);
      hint = it.c.length > 1 ? `${it.c[0]} + ${it.c[1]} pequeña, en una sola sílaba.` : m ? `Es ${b} con ${m === '\u309a' ? 'un circulito' : 'dos rayitas'}.` : h !== it.c ? `Suena igual que ${h} en hiragana.` : '';
    }
    return `<h2>${it.t === 'k' ? 'Signo nuevo' : it.t === 'j' ? 'Kanji nuevo' : 'Palabra nueva'}</h2><div class="mid teach">${drawn ? `<svg class="pad" viewBox="0 0 109 109" role="img" aria-label="${it.c}"></svg>` : `<div class="word">${show(it, { ro: false })}</div>`}
<div class="hear" style="padding:0">${spkBtn()}<span class="ro">${readR(it)}</span></div>${it.e ? `<p class="es">${it.e}</p>` : ''}${hint ? `<p class="hint">${hint}</p>` : ''}${drawn ? `<button class="link" data-act="replay">Ver los trazos otra vez</button>` : ''}</div>`;
  },
  pick: e => {
    const it = ITEMS[e.key], [q, o] = e.m === 'hear' ? ['', 'c'] : e.m === 'hearE' ? ['', 'e'] : e.m.split('2'), ch = o === 'c' && it.t !== 'w' && it.t !== 's';
    const top = !q ? `<div class="hear">${spkBtn(1)}<button class="link" data-act="slow">Más lento</button></div>`
      : `<div class="ask">${daruma('calm', 1)}<div class="bub ${q === 'c' ? (typeof it.c === 'string' ? 'one' : '') : 'es'}">${q === 'c' ? (it.t === 'k' || it.t === 'j' ? '' : spkBtn()) + show(it, { tap: it.t === 's' }) : q === 'r' ? `<span style="font-size:36px">${it.r}</span>` : it.e}</div></div>${it.t === 's' ? '<p class="gloss" id="gl">Toca una palabra para ver qué significa.</p>' : ''}`;
    const side = k => { const x = ITEMS[k]; return o === 'c' ? show(x) : o === 'r' ? (x.t === 'j' ? `<span><span lang="ja">${x.r}</span><br>${roma(x.r)}</span>` : x.r) : x.e; };
    return `<h2>${ASK[e.m]}</h2><div class="mid">${top}<div class="opts ${it.t === 's' ? '' : 'grid'}">${e.opts.map((k, i) => `<button class="opt ${ch ? 'ch' : o === 'r' ? 'ro' : ''}" data-opt="${i}">${side(k)}</button>`).join('')}</div>${!q ? '<button class="link" data-act="mute">Ahora no puedo escuchar</button>' : ''}</div>`;
  },
  build: e => `<h2>Ordena la frase en japonés</h2><div class="ask">${daruma('calm', 1)}<div class="bub es">${ITEMS[e.key].e}</div></div><div class="mid"><div class="line" id="line" aria-label="Tu frase"></div><div class="tiles">${e.tiles.map((t, i) => `<button class="tile" data-tile="${i}">${jp([t])}</button>`).join('')}</div></div>`,
  gap: e => { const it = ITEMS[e.key]; return `<h2>Completa la frase</h2><div class="mid"><div class="ask">${daruma('calm', 1)}<div class="bub"><span class="jp" lang="ja">${it.c.map((t, i) => i === e.i ? '<span class="blank" id="bl">&nbsp;</span>' : jp([t])).join('')}</span></div></div><p class="dim">${it.e}</p><div class="opts grid">${e.opts.map((o, i) => `<button class="opt ro" data-opt="${i}">${jp([[o, o]])}</button>`).join('')}</div></div>`; },
  type: e => { const it = ITEMS[e.key]; return `<h2>Escribe cómo se lee</h2><div class="mid"><div class="ask">${daruma('calm', 1)}<div class="bub one" ${it.t === 'w' ? 'style="font-size:36px"' : ''}>${show(it, { ro: false })}</div></div><input class="inp" id="ans" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="en letras latinas" aria-label="Lectura en letras latinas"></div>`; },
  trace: e => { const it = ITEMS[e.key]; return `<h2>Traza ${it.t === 'k' ? it.r : it.e}</h2><div class="mid" style="text-align:center"><svg class="pad draw" viewBox="0 0 109 109"></svg><p id="th" class="dim">Sigue la línea roja desde el punto.</p></div>`; },
  match: e => { const f = ITEMS[e.keys[0]].t; return `<h2>Une las parejas</h2><div class="mid"><div class="opts grid">${e.a.map((k, i) => `<button class="opt ${f === 'w' ? '' : 'ch'}" data-m="a${i}" style="min-height:62px">${show(ITEMS[k])}</button><button class="opt ${f === 'k' ? 'ro' : ''}" data-m="b${i}" style="min-height:62px">${f === 'k' ? ITEMS[e.b[i]].r : ITEMS[e.b[i]].e}</button>`).join('')}</div></div>`; },
};
const PRAISE = ['¡Muy bien!', '¡Correcto!', '¡Eso es!', '¡Perfecto!', '¡Así se hace!'];
function foot(res) {
  const e = S.q[S.i], f = $('#foot'); f.className = 'foot' + (res ? ' ' + res : '');
  if (res) {
    const it = e.key && ITEMS[e.key], again = res === 'bad' && S.kind !== 'exam';
    f.innerHTML = `<div role="status"><h3>${res === 'ok' ? PRAISE[rnd(5)] : 'Casi. La respuesta es:'}</h3>${it ? `<p class="ans"><span lang="ja">${plain(it)}</span>${it.t === 's' ? '' : ' · ' + readR(it)}<small>${it.t === 's' ? it.r + '<br>' : ''}${it.e || ''}${again ? `${it.e ? '. ' : ''}La repetimos al final.` : ''}</small></p>` : ''}<button class="btn wide ${res === 'ok' ? 'green' : 'red'}" data-act="next">Continuar</button></div>`;
  } else if (free(e)) f.innerHTML = '<div><button class="btn wide" data-act="next">Continuar</button></div>';
  else if (e.x === 'trace') f.innerHTML = '<div><button class="btn wide ghost" data-act="skip">Saltar este trazo</button></div>';
  else if (e.x === 'match') f.innerHTML = '<div><button class="btn wide" disabled>Toca un signo y su pareja</button></div>';
  else f.innerHTML = '<div><button class="btn wide" id="chk" data-act="check" disabled>Comprobar</button></div>';
}
const ready = v => { const b = $('#chk'); if (b) b.disabled = !v; };
function result(ok, noSay) {
  const e = S.q[S.i]; U.done = true;
  if (e.key && e.x !== 'trace') grade(e.key, ok);
  if (ok) { S.good++; S.ok++; }
  else {
    S.bad++; S.miss[e.key] = 1;
    if (S.kind === 'exam') S.lives--; else { S.q.push(e.x === 'build' ? { ...e, tiles: shuf(e.tiles) } : { ...e, opts: e.opts && shuf(e.opts) }); if (S.kind !== 'practice' && !D.set.inf) lose(); }
    const v = $('#lv'); if (v) v.textContent = S.kind === 'exam' ? S.lives : D.set.inf ? '∞' : hearts();
  }
  if (!noSay) { ok ? SFX.ok() : SFX.bad(); if (e.key && !S.mute) setTimeout(() => sayKey(e.key), 330); }
  $('.lhead .bar i').style.width = Math.min(100, S.good / S.total * 100) + '%';
  save(); foot(ok ? 'ok' : 'bad'); $('#foot button').focus({ preventScroll: true });
}
// El orden de los complementos es libre en japonés; el predicado cierra la frase.
function sameSentence(a, b) {
  if (a.join() === b.join()) return true;
  const cut = s => { const out = [[]]; for (const t of s) { out.at(-1).push(t); if ('はがをにでも'.includes(t) || ['きょう', 'あした', 'きのう', 'まいにち', 'いま'].includes(t)) out.push([]); } const p = out.pop().join('+'); return p + '|' + out.map(c => c.join('+')).sort().join('|'); };
  return cut(a) === cut(b);
}
function check() {
  const e = S.q[S.i], it = ITEMS[e.key]; if (U.done) return;
  if (e.x === 'pick' || e.x === 'gap') {
    if (U.sel == null) return;
    const right = e.x === 'pick' ? e.opts.indexOf(e.key) : e.opts.indexOf(it.c[e.i][0]), ok = U.sel === right;
    app.querySelectorAll('.opt').forEach((b, i) => { b.disabled = true; b.classList.remove('sel'); b.classList.add(i === right ? 'ok' : i === U.sel ? 'bad' : 'gone'); });
    result(ok);
  } else if (e.x === 'build') { if (!U.picked.length) return; app.querySelectorAll('.tile').forEach(b => b.disabled = true); result(sameSentence(U.picked.map(i => e.tiles[i][0]), it.c.map(t => t[0]))); }
  else if (e.x === 'type') { const v = $('#ans'); if (!v.value.trim()) return; v.disabled = true; result(norm(v.value) === norm(it.r) || hira(v.value.trim()) === hira(plain(it))); }
}
function next() {
  const e = S.q[S.i]; if (free(e)) S.good++;
  if (S.kind === 'exam' && S.lives <= 0) return finish(false);
  if (S.kind !== 'practice' && S.kind !== 'exam' && !D.set.inf && hearts() < 1 && S.i < S.q.length - 1) return noHearts();
  if (++S.i >= S.q.length) return finish(true);
  renderLes();
}
function finish(pass) {
  const s = S, acc = Math.round(100 * s.ok / Math.max(1, s.ok + s.bad)), secs = Math.round((Date.now() - s.t0) / 1e3), was = streak(), first = s.kind === 'lesson' || s.kind === 'review' ? !isDone(s.id) : false;
  let xp = pass ? { lesson: 10, review: 15, practice: 8, exam: 20 }[s.kind] + (s.bad ? 0 : 5) : 0, h = '¡Lección completada!', msg = '';
  if (pass) {
    if (s.kind === 'practice') { h = '¡Repaso hecho!'; if (!D.set.inf && hearts() < 5) { gain(); msg = 'Recuperaste una vida.'; } }
    else if (s.kind === 'exam') { const u = COURSE[+s.id]; for (const l of LESSONS.slice(0, u.first)) { if (!isDone(l.id)) { D.done[l.id] = 1; for (const k of l.keys) D.items[k] ||= [2, Date.now() + GAP[2], Date.now()]; } } h = '¡Examen aprobado!'; msg = `Se abrió «${u.name}».`; }
    else { D.done[s.id] = (D.done[s.id] || 0) + 1; if (s.kind === 'review') { h = first ? '¡Unidad completada!' : '¡Repaso completado!'; if (first) msg = 'Tu daruma ya tiene los dos ojos: así se celebra en Japón una meta cumplida.'; } }
    D.days[day()] = (D.days[day()] || 0) + xp; save(); if (ref) { clearTimeout(timer); sync(); } SFX.end();
  } else { h = 'Todavía no'; msg = 'Fallaste tres preguntas. Sigue la ruta y vuelve a intentarlo cuando quieras.'; }
  const st = streak(); if (pass && st > was) msg += ` ${st === 1 ? 'Empezaste una racha: vuelve mañana para mantenerla.' : `Llevas ${st} días seguidos.`}`;
  S = null;
  app.innerHTML = `<div class="fin"><div>${daruma(pass ? 'happy' : 'sad', pass && s.kind === 'review' ? 2 : 1, 'd pop')}<h1>${h}</h1>${msg ? `<p>${msg}</p>` : ''}${pass ? `<div class="tri"><div><b>+${xp}</b>XP</div><div><b>${acc}%</b>aciertos</div><div><b>${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</b>tiempo</div></div>` : ''}<button class="btn wide" data-act="home">Continuar</button></div></div>`;
  $('.fin .btn').focus({ preventScroll: true });
}

/* ---------- trazos ---------- */
const NS = 'http://www.w3.org/2000/svg';
const guides = '<path class="g" d="M54.500 3v103M3 54.500h103"/>';
function animate(svg, c) {
  if (!svg) return; const p = STROKES[c];
  svg.innerHTML = guides + p.map(d => `<path class="ghost" d="${d}"/>`).join('') + p.map((d, i) => `<path class="an" pathLength="1" style="animation-delay:${.25 + i * .65}s" d="${d}"/>`).join('') + p.map((d, i) => { const m = d.match(/^M\s*([\d.]+)[ ,]([\d.]+)/); return `<text x="${clamp(m[1] - 7, 2, 100)}" y="${clamp(+m[2] - 2, 8, 106)}">${i + 1}</text>`; }).join('');
}
function tracer(svg, c, done, tell) {
  const P = STROKES[c]; let n = 0, fails = 0, bad = 0, pts = null, line = null;
  const sample = d => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); const L = p.getTotalLength(); return Array.from({ length: 24 }, (_, i) => { const q = p.getPointAtLength(L * i / 23); return [q.x, q.y]; }); };
  const re = a => { const s = [0]; for (let i = 1; i < a.length; i++) s.push(s[i - 1] + Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1])); const L = s.at(-1) || 1; let j = 0; return Array.from({ length: 24 }, (_, i) => { const t = L * i / 23; while (j < s.length - 2 && s[j + 1] < t) j++; const f = clamp((t - s[j]) / ((s[j + 1] - s[j]) || 1), 0, 1), A = a[j], B = a[j + 1] || A; return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f]; }); };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), mean = (a, b) => a.reduce((s, p, i) => s + dist(p, b[i]), 0) / a.length;
  const draw = () => {
    const nx = P[n], s = nx && sample(nx)[0];
    svg.innerHTML = guides + P.map((d, i) => `<path class="${i < n ? '' : 'ghost'}" d="${d}"/>`).join('') + (nx ? `<path class="next" d="${nx}"/><circle cx="${s[0]}" cy="${s[1]}" r="4" fill="#d13a28"/>${bad > 1 ? `<path class="an" pathLength="1" style="stroke:#d13a28;stroke-width:3" d="${nx}"/>` : ''}` : '');
  };
  const at = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) * 109 / r.width, (e.clientY - r.top) * 109 / r.height]; };
  svg.onpointerdown = e => { if (n >= P.length || pts) return; e.preventDefault(); try { svg.setPointerCapture(e.pointerId); } catch {} pts = [at(e)]; line = document.createElementNS(NS, 'path'); line.setAttribute('class', 'mine'); svg.append(line); };
  svg.onpointermove = e => { if (!pts) return; for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) pts.push(at(c)); line.setAttribute('d', 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')); };
  svg.onpointercancel = () => { pts = null; draw(); };
  svg.onpointerup = () => {
    if (!pts) return; const m = re(pts), g = sample(P[n]), len = pts.reduce((s, p, i) => i ? s + dist(p, pts[i - 1]) : 0, 0); pts = null;
    if (dist(m[0], g[0]) < 24 && dist(m[23], g[23]) < 26 && mean(m, g) < 17) { n++; bad = 0; draw(); if (n >= P.length) { tell('¡Trazado!'); done(fails); } else tell(`Trazo ${n + 1} de ${P.length}.`); }
    else { fails++; bad++; draw(); tell(len < 4 ? 'Arrastra el dedo sin levantarlo.' : mean([...m].reverse(), g) < 17 ? 'Al revés: empieza por el punto rojo.' : 'Casi. Empieza en el punto y sigue la línea.'); }
  };
  draw(); tell(P.length > 1 ? `Trazo 1 de ${P.length}. Sigue la línea roja desde el punto.` : 'Sigue la línea roja desde el punto.');
}

/* ---------- pantallas ---------- */
const TABS = [['path', 'Ruta', I.path], ['kana', 'Kana', I.kana], ['rep', 'Repaso', I.rep], ['me', 'Perfil', I.me]];
function render(top) {
  const m = $('main'), y = m && !top ? m.scrollTop : null, t = D.days[day()] || 0, g = D.set.goal, d = due().length;
  app.innerHTML = `<div class="shell"><header class="top"><div class="goal">${t >= g ? `Meta de hoy cumplida: ${t} XP` : `Meta de hoy: ${t} de ${g} XP`}<div class="bar" style="margin-top:4px"><i style="width:${Math.min(100, t / g * 100)}%"></i></div></div><button class="stat" data-tab="me" aria-label="Racha de ${streak()} días">${I.fire}${streak()}</button><button class="stat" data-act="hearts" aria-label="Vidas">${I.heart}${D.set.inf ? '∞' : hearts()}</button></header>
<main>${PAGE[tab]()}</main><nav aria-label="Secciones"><div class="logo">${daruma('happy', 2)}Japapp</div>${TABS.map(([k, n, i]) => `<button data-tab="${k}" ${tab === k ? 'aria-current="page"' : ''}>${i}${n}${k === 'rep' && d ? `<span class="dot">${Math.min(99, d)}</span>` : ''}</button>`).join('')}</nav></div>`;
  if (y != null) $('main').scrollTop = y;
  else if (tab === 'path' && cur() > 3) $('.node.now')?.scrollIntoView({ block: 'center' });
}
const PAGE = {
  path: () => {
    const c = cur();
    return COURSE.map((u, ui) => {
      const ls = LESSONS.slice(u.first, u.last + 1), open = c >= u.first, side = ui % 2 ? -1 : 1, X = i => Math.round(Math.sin(i * .95) * 66 * side);
      const pt = i => [160 + X(i), 55 + i * 112], curve = n => 'M' + pt(0) + Array.from({ length: n }, (_, i) => { const [a, b] = pt(i), [x, y] = pt(i + 1); return `C${a} ${b + 56} ${x} ${y - 56} ${x} ${y}`; }).join('');
      const dn = clamp(c - u.first, 0, ls.length - 1);
      return `<section><header class="unit" style="--c:${u.color};background:${u.color}">${scene(u)}<div><p>Unidad ${ui + 1}</p><h2>${u.name}</h2><p>${u.goal}</p>${open ? '' : `<button class="btn" data-exam="${ui}">Saltar aquí con un examen</button>`}</div></header>
<div class="path"><svg width="320" height="${ls.length * 112}" aria-hidden="true" fill="none" stroke-linecap="round"><path d="${curve(ls.length - 1)}" stroke="var(--line)" stroke-width="13"/>${dn ? `<path d="${curve(dn)}" stroke="#d13a28" stroke-width="13"/>` : ''}<path d="${curve(ls.length - 1)}" stroke="var(--bg)" stroke-width="3" stroke-dasharray="1 11"/></svg>${ls.map((l, i) => {
        const n = u.first + i, st = isDone(l.id) ? 'done' : n === c ? 'now' : 'lock', x = X(i), r = x > 0 ? 'l' : 'r', q = x > 0 ? 'r' : 'l';
        const g = l.rev ? I.star : `<span lang="ja">${l.glyph}</span>`;
        return `<div class="row" style="--x:${x}"><button class="node ${st} ${l.glyph?.length > 1 ? 'sm' : ''}" data-les="${l.id}" aria-label="${l.name}${st === 'lock' ? ', bloqueada' : st === 'done' ? ', completada' : ''}">${st === 'lock' && l.rev ? I.lock : g}</button><div class="lab ${r}">${st === 'now' ? '<em>Empieza aquí</em>' : ''}${l.name}</div>${st === 'now' ? `<div class="mate ${q}">${daruma('happy', 1)}</div>` : ''}</div>`;
      }).join('')}</div></section>`;
    }).join('') + `<div class="end">${daruma('calm', c >= LESSONS.length ? 2 : 0)}<h2>${c >= LESSONS.length ? '¡Terminaste la ruta!' : 'Aquí te espera tu daruma'}</h2><p class="dim">${c >= LESSONS.length ? 'Mantén vivo lo aprendido con el repaso diario.' : 'Se pinta un ojo al ponerse una meta y el otro al cumplirla.'}</p></div>`;
  },
  kana: () => {
    const f = kt === 'h' ? s => s : kata, kn = known();
    const cell = k => { if (!k) return '<span></span>'; const c = f(k), s = D.items['k:' + c]?.[0] || 0; return `<button lang="ja" class="${s >= 4 ? 'top5' : kn.has(c) || s ? 'kn' : ''}" data-kana="${c}">${c}<small>${roma(k)}</small></button>`; };
    const y = ['や', '', 'ゆ', '', 'よ', 'ら', 'り', 'る', 'れ', 'ろ', 'わ', '', 'を', '', 'ん'];
    const basic = [...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめも', ...y];
    return `<div class="page"><h1>Kana</h1><p class="dim">Toca un signo para oírlo y ver sus trazos. En rojo claro, los que ya viste; en rojo, los que dominas.</p><div class="seg"><button data-kt="h" aria-pressed="${kt === 'h'}">Hiragana</button><button data-kt="k" aria-pressed="${kt === 'k'}">Katakana</button></div><div class="kg">${basic.map(cell).join('')}</div><h2>Con marca</h2><div class="kg">${[...'がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ'].map(cell).join('')}</div><h2>Combinados</h2><div class="kg t3">${[...'きしちにひみりぎじびぴ'].flatMap(k => ['ゃ', 'ゅ', 'ょ'].map(y => cell(k + y))).join('')}</div></div>`;
  },
  rep: () => {
    const d = due().length, all = Object.keys(D.items).filter(k => ITEMS[k]), ws = all.filter(k => 'wjs'.includes(k[0]));
    return `<div class="page"><h1>Repaso</h1><div class="hero">${daruma(d ? 'calm' : 'happy', d ? 1 : 2)}<div><h2>${!all.length ? 'Aún no hay nada que repasar' : d ? `${d} ${d === 1 ? 'elemento listo' : 'elementos listos'} para repasar` : 'Estás al día'}</h2><p>${!all.length ? 'Haz tu primera lección y aquí aparecerá lo aprendido.' : 'Lo que fallas vuelve pronto; lo que aciertas, cada vez más tarde. Cada repaso devuelve una vida.'}</p><button class="btn" data-act="practice">${!all.length ? 'Ir a la ruta' : 'Repasar ahora'}</button></div></div>
${ws.length ? `<h2>Tus palabras y frases</h2><input class="inp" id="find" style="font-size:17px;min-height:50px;text-align:left;margin-bottom:14px" placeholder="Buscar en español o rōmaji" aria-label="Buscar" value="${esc(listQ)}"><div class="list" id="wl">${words()}</div>` : ''}</div>`;
  },
  me: () => {
    const wk = Array.from({ length: 7 }, (_, i) => 6 - i).map(n => { const k = daysAgo(n), d = new Date(k + 'T12:00'); return [n ? 'dom lun mar mié jue vie sáb'.split(' ')[d.getDay()] : 'hoy', D.days[k] || 0]; }), mx = Math.max(D.set.goal, ...wk.map(w => w[1]));
    const st = streak(), xp = xpAll(), nw = Object.keys(D.items).filter(k => 'wj'.includes(k[0]) && D.items[k][0] > 0).length, kn = known();
    const has = f => LESSONS.filter(l => l.k && l.id.startsWith(f)).every(l => isDone(l.id));
    const A = [['Primer paso', 'Completa una lección', cur() > 0], ['Tres días', 'Racha de 3 días', st >= 3], ['Una semana', 'Racha de 7 días', st >= 7], ['Hiragana completo', 'Termina todo el hiragana', has('h-')], ['Katakana completo', 'Termina todo el katakana', has('t-')], ['Cien palabras', 'Aprende 100 palabras', nw >= 100], ['500 XP', 'Suma 500 XP', xp >= 500], ['Kanji', 'Completa los primeros kanji', isDone('j-6')]];
    const sw = (k, t, s) => `<label class="set"><span>${t}<small>${s}</small></span><input type="checkbox" id="s-${k}" data-set="${k}" ${D.set[k] ? 'checked' : ''}></label>`;
    const sl = (k, t, s, o) => `<label class="set"><span>${t}<small>${s}</small></span><select id="s-${k}" data-set="${k}">${o.map(([v, n]) => `<option value="${v}" ${String(D.set[k]) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
    return `<div class="page"><h1>Perfil</h1><p class="dim" id="cloud">${cloudText()}</p><div class="tri" style="margin-top:16px">${[[st, st === 1 ? 'día de racha' : 'días de racha'], [xp, 'XP en total'], [nw, 'palabras']].map(([a, b]) => `<div style="background:var(--soft);text-align:center"><b>${a}</b>${b}</div>`).join('')}</div>
<h2>Últimos siete días</h2><div class="week">${wk.map(([n, v]) => `<div><div class="col ${v ? '' : 'zero'}">${v || ''}<i style="height:${v / mx * 90}px"></i></div>${n}</div>`).join('')}</div><h2>Logros</h2><div class="ach">${A.map(([a, b, c]) => `<div class="${c ? 'has' : ''}"><b>${a}</b>${b}</div>`).join('')}</div>
<h2>Ajustes</h2>${sl('goal', 'Meta diaria', 'Una lección da entre 10 y 15 XP', [[10, '10 XP, tranquila'], [20, '20 XP, normal'], [40, '40 XP, seria'], [60, '60 XP, intensa']])}${sl('ro', 'Rōmaji', 'La lectura en letras latinas', [['auto', 'Hasta aprender'], ['always', 'Siempre'], ['never', 'Nunca']])}${sl('rate', 'Velocidad de la voz', 'Usa la voz japonesa de tu dispositivo', [[.65, 'Lenta'], [.85, 'Normal'], [1, 'Nativa']])}${sw('kj', 'Mostrar kanji', 'Con su lectura encima')}${sw('snd', 'Efectos de sonido', 'Aciertos y errores')}${sw('inf', 'Vidas sin límite', 'Aprende sin que los errores te detengan')}
<p style="margin-top:18px"><button class="btn ghost" data-act="test">Probar la voz japonesa</button> <button class="link" data-act="reset">Borrar mi progreso</button></p><p class="dim" style="font-size:14px;margin-top:22px">Orden de los trazos: <a style="color:inherit" href="https://kanjivg.tagaini.net">KanjiVG</a>, © Ulrich Apel, <a style="color:inherit" href="https://creativecommons.org/licenses/by-sa/3.0/deed.es">CC BY-SA 3.0</a>.</p></div>`;
  },
};
function words() {
  const q = norm(listQ), raw = listQ.trim().toLowerCase(), r = Object.keys(D.items).filter(k => ITEMS[k] && 'wjs'.includes(k[0])).filter(k => !raw || ITEMS[k].e.toLowerCase().includes(raw) || plain(ITEMS[k]).includes(raw) || (q && norm(ITEMS[k].r).includes(q)));
  return r.map(k => { const i = ITEMS[k]; return `<div class="li"><button class="spk" data-say="${k}" aria-label="Escuchar">${I.spk}</button><div><b lang="ja">${plain(i)}</b><p class="dim">${readR(i)}<br>${i.e}</p></div><span class="pips" title="Dominio ${D.items[k][0]} de 5">${[1, 2, 3, 4, 5].map(n => `<i class="${n <= D.items[k][0] ? 'on' : ''}"></i>`).join('')}</span></div>`; }).join('') || '<p style="padding:16px 0">No hay resultados.</p>';
}

/* ---------- diálogos ---------- */
function modal(h) { dlg.innerHTML = h; if (!dlg.open) dlg.showModal(); }
const btns = (...b) => `<div class="btns">${b.map(([t, a, c = '']) => `<button class="btn ${c}" data-act="${a}">${t}</button>`).join('')}</div>`;
function noHearts() {
  const w = Math.ceil((D.hearts.t + HR - Date.now()) / 6e4), can = Object.keys(D.items).length > 3;
  modal(`${daruma('sad', 1)}<h2 id="dlg-t">Te quedaste sin vidas</h2><p>Recuperas una en ${w} min${can ? ', o ahora mismo con un repaso corto' : ''}.</p>${btns(...(can ? [['Repasar y ganar una vida', 'practice']] : []), ['Seguir con vidas sin límite', 'inf', 'ghost'], ['Salir', 'leave', 'ghost'])}`);
}
function lesSheet(l) {
  const n = LESSONS.indexOf(l), lock = n > cur();
  modal(`${lock ? daruma('calm', 0) : daruma('happy', 1)}<h2 id="dlg-t">${l.name}</h2>${lock ? '<p>Completa las lecciones anteriores para llegar aquí.</p>' : l.rev ? '<p>Un repaso con todo lo visto en la unidad.</p>' : `<div class="prev" lang="ja">${l.keys.filter(k => k[0] !== 's').slice(0, 10).map(k => `<span>${plain(ITEMS[k])}</span>`).join('')}</div>`}${lock ? btns(['Entendido', 'close']) : btns([isDone(l.id) ? 'Repetir la lección' : 'Empezar', 'go:' + l.id, 'red'], ['Ahora no', 'close', 'ghost'])}`);
}
function kanaSheet(c) {
  const h = HINTS[c], big = STROKES[c];
  modal(`${big ? '<svg class="pad" viewBox="0 0 109 109"></svg>' : `<div lang="ja" style="font-size:88px;font-weight:800;line-height:1.1">${c}</div>`}<div class="hear" style="padding:0"><button class="spk" data-kv="${c}" aria-label="Escuchar">${I.spk}</button><h2 id="dlg-t">${roma(c)}</h2></div>${h ? `<p>${h}</p>` : ''}<p id="th" class="dim"></p>${btns(...(big ? [['Practicar el trazo', 'draw:' + c]] : []), ['Cerrar', 'close', 'ghost'])}`);
  if (big) animate($('.pad', dlg), c); say(kata(c));
}

/* ---------- eventos ---------- */
const ACT = {
  next, check, home: () => { tab = 'path'; render(); }, close: () => dlg.close(), practice, say: () => sayKey(S.q[S.i].key), slow: () => sayKey(S.q[S.i].key, true),
  replay: () => animate($('.pad'), item().c), skip: () => { S.good++; S.i++; S.i >= S.q.length ? finish(true) : renderLes(); }, mute: () => { S.mute = true; renderLes(); },
  quit: () => S.i ? modal(`${daruma('sad', 1)}<h2 id="dlg-t">¿Salir de la lección?</h2><p>Perderás el avance de esta lección.</p>${btns(['Seguir aprendiendo', 'close'], ['Salir', 'leave', 'ghost'])}`) : ACT.leave(),
  leave: () => { S = null; dlg.close(); render(); },
  inf: () => { D.set.inf = true; save(); dlg.close(); if (S) next(); else render(); },
  hearts: () => D.set.inf ? modal(`${daruma('happy', 2)}<h2 id="dlg-t">Vidas sin límite</h2><p>Puedes cambiarlo en Perfil, Ajustes.</p>${btns(['Entendido', 'close'])}`) : hearts() < 1 ? noHearts() : modal(`${daruma('calm', 2)}<h2 id="dlg-t">Tienes ${hearts()} de 5 vidas</h2><p>Pierdes una con cada error en las lecciones. Vuelve una cada 20 minutos y otra con cada repaso.</p>${btns(['Entendido', 'close'])}`),
  test: () => say('こんにちは。はじめまして。'),
  reset: () => modal(`${daruma('sad', 0)}<h2 id="dlg-t">¿Borrar todo tu progreso?</h2><p>Se pierden las lecciones, la racha y los XP. No se puede deshacer.</p>${btns(['Conservar mi progreso', 'close'], ['Borrar todo', 'wipe', 'red'])}`),
  wipe: () => { D = { ...fresh(), set: D.set, epoch: Date.now() }; save(); dlg.close(); tab = 'path'; render(true); },
};
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset, e = S?.q[S.i];
  if (d.act) { const [a, x] = d.act.split(':'); if (a === 'go') return go(byId(x)); if (a === 'draw') { b.hidden = true; return tracer($('.pad', dlg), x, () => { SFX.ok(); say(kata(x)); b.hidden = false; b.textContent = 'Otra vez'; }, t => { $('#th', dlg).textContent = t; }); } return ACT[a](); }
  if (d.tab) { const ch = tab !== d.tab; tab = d.tab; render(); if (ch && tab !== 'path') $('main').scrollTop = 0; else if (ch) { $('main').scrollTop = 0; if (cur() > 3) $('.node.now')?.scrollIntoView({ block: 'center' }); } }
  else if (d.les) lesSheet(byId(d.les));
  else if (d.exam) modal(`${daruma('calm', 1)}<h2 id="dlg-t">¿Ya sabes esto?</h2><p>Unas 15 preguntas sobre todo lo anterior. Si fallas menos de tres, se abre «${COURSE[d.exam].name}».</p>${btns(['Hacer el examen', 'exam' + d.exam], ['Ahora no', 'close', 'ghost'])}`);
  else if (d.kana) kanaSheet(d.kana);
  else if (d.kv) say(kata(d.kv));
  else if (d.kt) { kt = d.kt; render(); }
  else if (d.say) sayKey(d.say);
  else if (d.g) { say(d.g.length < 2 && PART[d.g] ? kata({ は: 'わ', へ: 'え', を: 'お' }[d.g]) : d.g); const g = $('#gl'); if (g) g.textContent = `${d.g} (${roma(d.g, 1)}): ${gloss(d.g) || 'nombre propio'}`; }
  else if (!e || U.done) return;
  else if (d.opt) {
    U.sel = +d.opt; app.querySelectorAll('.opt').forEach((o, i) => { o.classList.toggle('sel', i === U.sel); o.setAttribute('aria-pressed', i === U.sel); }); ready(true);
    if (e.x === 'gap') $('#bl').textContent = e.opts[U.sel];
    else if (!S.mute && (e.m === 'e2c' || e.m === 'r2c')) sayKey(e.opts[U.sel]);
  } else if (d.tile) {
    U.picked.push(+d.tile); b.classList.add('used'); const c = document.createElement('button'); c.className = 'tile'; c.dataset.back = d.tile; c.innerHTML = b.innerHTML; $('#line').append(c); ready(true); const t = e.tiles[+d.tile]; if (!S.mute) say(PART[t[0]] && t[0].length < 2 ? { は: 'ワ', へ: 'エ', を: 'オ' }[t[0]] : t[0]);
  } else if (d.back) { U.picked = U.picked.filter(i => i !== +d.back); $(`.tiles [data-tile="${d.back}"]`).classList.remove('used'); b.remove(); ready(U.picked.length); }
  else if (d.m) pair(d.m, b, e);
});
function pair(m, b, e) {
  const s = m[0], k = e[s][+m.slice(1)]; if (U.hit.includes(k)) return;
  if (U[s]) U[s].b.classList.remove('sel');
  U[s] = { k, b }; b.classList.add('sel'); if (s === 'a' && !S.mute) sayKey(k);
  if (!U.a || !U.b) return;
  const { a, b: z } = U; U.a = U.b = null; a.b.classList.remove('sel'); z.b.classList.remove('sel');
  const ok = a.k === z.k, c = ok ? 'ok' : 'bad'; a.b.classList.add(c); z.b.classList.add(c); grade(a.k, ok);
  if (ok) { U.hit.push(k); a.b.disabled = z.b.disabled = true; if (U.hit.length === e.keys.length) { SFX.ok(); result(true, true); } else setTimeout(() => { a.b.classList.add('gone'); z.b.classList.add('gone'); }, 300); }
  else { SFX.bad(); setTimeout(() => { a.b.classList.remove('bad'); z.b.classList.remove('bad'); }, 450); }
}
document.addEventListener('input', ev => {
  if (ev.target.id === 'ans') ready(ev.target.value.trim());
  if (ev.target.id === 'find') { listQ = ev.target.value; $('#wl').innerHTML = words(); }
});
document.addEventListener('change', ev => { const k = ev.target.dataset?.set; if (!k) return; const v = ev.target; D.set[k] = v.type === 'checkbox' ? v.checked : k === 'ro' ? v.value : +v.value; save(); render(); $('#s-' + k)?.focus({ preventScroll: true }); });
document.addEventListener('keydown', ev => {
  if (!S || dlg.open || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (ev.key === 'Enter') { const b = $('#foot button:not(:disabled)'); if (b && b.dataset.act !== 'skip' && ev.target !== b && (!ev.target.closest?.('button') || ev.target.dataset.opt)) { ev.preventDefault(); b.click(); } }
  else if (/^[1-4]$/.test(ev.key) && ev.target.id !== 'ans') $(`[data-opt="${ev.key - 1}"]`)?.click();
});
dlg.addEventListener('cancel', ev => { if (S && !D.set.inf && hearts() < 1 && U.done) { ev.preventDefault(); ACT.leave(); } });
COURSE.forEach((_, i) => { ACT['exam' + i] = () => exam(i); });
setInterval(() => { if (!S && !dlg.open && D.hearts.n < 5 && $('.shell')) { const n = D.hearts.n; if (hearts() !== n) { local(); if (document.activeElement?.id !== 'find') render(); } } }, 3e4);

/* ---------- arranque ---------- */
const boot = d => { if (d?.S) { S = d.S; tab = d.tab; renderLes(); } else { if (d?.tab) tab = d.tab; render(); } };
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ S, tab }));
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
window.__japapp = { ITEMS, LESSONS, roma, norm, lessonQ, mixQ, sameSentence, get S() { return S; }, get D() { return D; } };
}
