'use strict';
/* TafelArena – Tafelfußball. Reines JS, keine Abhängigkeiten, tonlos. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clone = o => JSON.parse(JSON.stringify(o));

const VALUES = [
  { k: 'A', pl: 'Asse', sub: 'Ass' }, { k: '2', pl: 'Zweien' }, { k: '3', pl: 'Dreien' }, { k: '4', pl: 'Vieren' },
  { k: '5', pl: 'Fünfen' }, { k: '6', pl: 'Sechsen' }, { k: '7', pl: 'Siebenen' }, { k: '8', pl: 'Achten' },
  { k: '9', pl: 'Neunen' }, { k: '10', pl: 'Zehnen' }, { k: 'B', pl: 'Buben', sub: 'Bube · J' },
  { k: 'D', pl: 'Damen', sub: 'Dame · Q' }, { k: 'K', pl: 'Könige', sub: 'König · K' }
];
const SUITS = {
  pik: { s: '♠︎', n: 'Pik', red: false }, herz: { s: '♥︎', n: 'Herz', red: true },
  karo: { s: '♦︎', n: 'Karo', red: true }, kreuz: { s: '♣︎', n: 'Kreuz', red: false }
};
const SWATCHES = ['#5E88D9', '#F46A8A', '#46C2B5', '#F2C14E', '#7B61FF', '#F59A3D', '#59B85C', '#243457', '#AFCBFF', '#C9A27A']; // Markenfarben
const DEF = {
  nameA: 'Team Blau', colorA: '#5E88D9', suitA: 'pik',
  nameB: 'Team Rosa', colorB: '#F46A8A', suitB: 'herz',
  positions: 7, minutes: 0, target: 0, pool: VALUES.map(v => v.k), noRepeat: true,
  mode: 'cards', release: true, numMin: 1, numMax: 30   // mode: cards | team | numbers
};
const MODES = [['cards', 'Kartenduell'], ['team', 'Mannschaftsduell'], ['numbers', 'Geheimes Zahlenduell']];
const NEWGAME = () => ({ a: 0, b: 0, ball: 0, clock: S.minutes ? S.minutes * 60 : null, used: [], card: null, nused: [], num: null });

function load(key, def) {
  try { return Object.assign(clone(def), JSON.parse(localStorage.getItem(key)) || {}); }
  catch (e) { return clone(def); }
}
let S = load('tafelarena-settings', DEF);
// Alte grelle Standardfarben auf die Markenfarben umstellen (selbst gewählte Farben bleiben)
if (S.colorA === '#1d6fe0') S.colorA = '#5E88D9';
if (S.colorB === '#e63946') { S.colorB = '#F46A8A'; if (S.nameB === 'Team Rot') S.nameB = 'Team Rosa'; }
if ('cards' in S) { if (S.cards === false) S.mode = 'team'; delete S.cards; } // alte Einstellung übernehmen
let G = load('tafelarena-game', { a: 0, b: 0, ball: 0, clock: null, used: [], card: null, nused: [], num: null });
let H = [];                  // Verlauf für „Zurück“
let busy = false, running = false, tick = null, rot = 0, lastX = null, D = null, cardToken = 0;

function save() {
  try {
    localStorage.setItem('tafelarena-settings', JSON.stringify(S));
    localStorage.setItem('tafelarena-game', JSON.stringify(G));
  } catch (e) { /* privater Modus o. Ä. */ }
}

/* ---------- Hilfen ---------- */
const stage = $('#stage'), world = $('#world');
const half = () => (S.positions - 1) / 2;
const spotX = i => 810 + i * (610 / half());
const team = t => ({ name: S['name' + t.toUpperCase()], color: S['color' + t.toUpperCase()], suit: SUITS[S['suit' + t.toUpperCase()]] });
const hexRgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, c => c + c); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const textOn = h => { const [r, g, b] = hexRgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.58 ? '#243457' : '#ffffff'; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
const show = id => $(id).classList.add('show');
const hide = id => $(id).classList.remove('show');

function fit() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = `translate(-50%,-50%) scale(${s})`;
}

let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------- Stadion ---------- */
function drawCrowd() {
  const c = $('#crowd'), x = c.getContext('2d');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const g = x.createLinearGradient(0, 0, 0, 1080);
  g.addColorStop(0, '#DCE8F6'); g.addColorStop(.5, '#F3ECDD'); g.addColorStop(1, '#E8DCC4'); // helle Tageslicht-Tribüne (TafelArena-Markenwelt)
  x.fillStyle = g; x.fillRect(0, 0, 1920, 1080);
  const skins = ['#f1c9a5', '#d9a074', '#a86b45', '#6b432a', '#e8b896'];
  const pal = t => [S['color' + t], S['color' + t], '#ffffff', '#F7F2E8', '#AFC3E0', '#D9C7A3'];
  const pA = pal('A'), pB = pal('B');
  for (let y = 6, row = 0; y < 1080; y += 17, row++) {
    if (row % 7 === 0) { x.fillStyle = 'rgba(36,52,87,.07)'; x.fillRect(0, y - 2, 1920, 3); continue; }
    for (let px = (row % 2) * 7; px < 1920; px += 14) {
      if (px > 135 && px < 1785 && y > 175 && y < 850) continue;
      const p = px + (rnd() - .5) * 300 < 960 ? pA : pB;
      x.globalAlpha = .22 + rnd() * .3; // zartere Zuschauer
      x.fillStyle = p[rnd() * p.length | 0];
      x.beginPath(); x.ellipse(px, y + 9, 6.5, 6, 0, 0, 7); x.fill();
      x.fillStyle = skins[rnd() * skins.length | 0];
      x.beginPath(); x.arc(px, y + 1, 3.8, 0, 7); x.fill();
    }
  }
  x.globalAlpha = 1;
  const v = x.createRadialGradient(960, 540, 400, 960, 540, 1150);
  v.addColorStop(0, 'rgba(247,242,232,0)'); v.addColorStop(1, 'rgba(36,52,87,.16)');
  x.fillStyle = v; x.fillRect(0, 0, 1920, 1080);
}

function buildFlashes() {
  let h = '';
  for (let i = 0; i < 46; i++) {
    let px, py;
    if (i % 3) { px = Math.random() < .5 ? Math.random() * 390 : 1530 + Math.random() * 390; py = Math.random() * 145; }
    else { px = Math.random() < .5 ? Math.random() * 60 : 1860 + Math.random() * 60; py = 190 + Math.random() * 640; }
    h += `<i style="left:${px | 0}px;top:${py | 0}px;--d:${(4 + Math.random() * 8).toFixed(1)}s;--dl:${(-Math.random() * 10).toFixed(1)}s"></i>`;
  }
  $('#flashes').innerHTML = h;
  const words = '★ TAFELARENA ★ FAIR PLAY ★ TEAMGEIST ★ RESPEKT ★ MITDENKEN ★ ZUSAMMEN STARK ';
  $$('.led-track').forEach(t => t.textContent = words.repeat(8));
}

/* ---------- Darstellung ---------- */
function applyTheme() {
  for (const t of ['a', 'b']) {
    const c = S['color' + t.toUpperCase()];
    stage.style.setProperty('--c' + t, c);
    stage.style.setProperty('--c' + t + '-rgb', hexRgb(c).join(','));
    stage.style.setProperty('--c' + t + '-t', textOn(c));
  }
  $('#nameA').textContent = $('#btnNameA').textContent = S.nameA;
  $('#nameB').textContent = $('#btnNameB').textContent = S.nameB;
  $('#suitA').textContent = SUITS[S.suitA].s;
  $('#suitB').textContent = SUITS[S.suitB].s;
  requestAnimationFrame(() => [['.sb-name', 38], ['.team-btn b', 50]].forEach(([q, max]) => $$(q).forEach(el => { let f = max; el.style.fontSize = f + 'px'; while (el.scrollWidth > el.clientWidth && f > 22) el.style.fontSize = --f + 'px'; })));
  $('#targetLbl').textContent = S.target ? `Spielziel · ${S.target} Tore` : '';
  document.body.classList.toggle('no-cards', S.mode !== 'cards');
  document.body.classList.toggle('mode-team', S.mode === 'team');
  document.body.classList.toggle('no-release', S.mode === 'team' && !S.release);
  $('#drawLbl').textContent = { cards: 'Karte ziehen', team: 'Antwort freigeben', numbers: 'Nummer ziehen' }[S.mode];
  $('#pickBtn').innerHTML = S.mode === 'numbers' ? 'Nummer<br>wählen' : 'Karte<br>wählen';
  drawCrowd();
  $('#spots').innerHTML = Array.from({ length: S.positions }, (_, n) => `<i class="spot" style="left:${spotX(n - half())}px"></i>`).join('');
  lastX = null; placeBall(false);
  renderScore(); renderClock(); renderChip();
}

function renderSpots() {
  $$('.spot').forEach((el, n) => {
    const i = n - half(), b = G.ball;
    el.className = 'spot' + (i === 0 ? ' mid' : '') + (i === b ? ' on' : '') +
      (b > 0 && i > 0 && i <= b ? ' la' : '') + (b < 0 && i < 0 && i >= b ? ' lb' : '');
  });
}

function placeBall(anim = true, x) {
  if (x === undefined) x = spotX(G.ball);
  const pos = $('#ballPos'), spin = $('#ballSpin');
  if (lastX !== null) rot += (x - lastX) / (Math.PI * 68) * 360;
  lastX = x;
  pos.style.transition = spin.style.transition = anim ? '' : 'none';
  pos.style.transform = `translateX(${x}px)`;
  spin.style.transform = `rotate(${rot}deg)`;
  if (anim) restart(pos, 'hop');
  renderSpots();
}

function renderScore(bumpTeam) {
  $('#scoreA').textContent = G.a; $('#scoreB').textContent = G.b;
  if (bumpTeam) restart($(bumpTeam === 'a' ? '#scoreA' : '#scoreB'), 'bump');
}

/* ---------- Spielzüge ---------- */
function move(t) {
  if (busy || $('.overlay.show')) return;
  H.push({ a: G.a, b: G.b, ball: G.ball }); if (H.length > 300) H.shift();
  if (S.minutes && !running && G.clock === S.minutes * 60) startClock(); // Uhr startet mit dem ersten Spielzug
  G.ball += t === 'a' ? 1 : -1;
  if (Math.abs(G.ball) > half()) return goal(t);
  placeBall(); save();
}

function goal(t) {
  busy = true;
  const right = t === 'a';
  G[t]++; G.ball = 0; save();
  placeBall(true, right ? 1620 + 50 : -50);
  $$('.spot').forEach(s => s.classList.remove('on'));
  setTimeout(() => {
    restart($(right ? '#goalR' : '#goalL'), 'hit');
    const fx = $('#goalFx'), tm = team(t);
    fx.style.setProperty('--g', tm.color);
    fx.style.setProperty('--g-rgb', hexRgb(tm.color).join(','));
    fx.style.setProperty('--gt', textOn(tm.color));
    $('#fxTeam').textContent = tm.name;
    $('#fxScore').textContent = `${G.a} : ${G.b}`;
    restart(fx, 'show');
    world.classList.add('shake', 'party');
    renderScore(t);
    confetti([tm.color, '#f5c542', '#ffffff', tm.color], 170);
  }, 650);
  setTimeout(() => {
    $('#goalFx').classList.remove('show');
    world.classList.remove('shake', 'party');
    placeBall(false);
    restart($('#ballPos'), 'spawn');
    busy = false;
    if (S.target && (G.a >= S.target || G.b >= S.target)) endGame('target');
    else if (S.minutes && G.clock <= 0) endGame('time');
  }, 3750);
}

function undo() {
  if (busy) return;
  if (!H.length) return toast('Nichts zum Rückgängigmachen');
  const s = H.pop();
  Object.assign(G, s); save();
  placeBall(); renderScore();
  hide('#endOv');
  toast('Spielzug rückgängig gemacht');
}

function confetti(colors, n) {
  const box = $('#confetti'); let h = '';
  for (let i = 0; i < n; i++) {
    h += `<i style="left:${Math.random() * 1920 | 0}px;background:${colors[i % colors.length]};--dx:${(Math.random() * 400 - 200) | 0}px;` +
      `--r:${(Math.random() * 1440 - 720) | 0}deg;--d:${(2.2 + Math.random() * 2).toFixed(2)}s;animation-delay:${(Math.random() * .6).toFixed(2)}s;` +
      `width:${10 + Math.random() * 10 | 0}px"></i>`;
  }
  box.innerHTML = h;
  clearTimeout(confetti.t); confetti.t = setTimeout(() => box.innerHTML = '', 5000);
}

function endGame(reason) {
  stopClock();
  const w = G.a > G.b ? S.nameA : G.b > G.a ? S.nameB : null;
  $('#endTitle').textContent = reason === 'time' ? 'ABPFIFF' : 'SIEG!';
  $('#endSub').textContent = w ? `${w} gewinnt!` : 'Unentschieden!';
  $('#endScore').textContent = `${S.nameA}  ${G.a} : ${G.b}  ${S.nameB}`;
  show('#endOv');
  const wc = G.a > G.b ? S.colorA : G.b > G.a ? S.colorB : '#ffffff';
  confetti([wc, '#f5c542', '#ffffff'], 220);
}

function newGame() {
  stopClock();
  G = NEWGAME(); H = []; save();
  $$('.overlay').forEach(o => o.classList.remove('show'));
  placeBall(false); restart($('#ballPos'), 'spawn');
  renderScore(); renderClock(); renderChip();
}

/* ---------- Spielzeit ---------- */
function renderClock() {
  const el = $('#clock');
  el.classList.toggle('off', !S.minutes);
  if (!S.minutes) return;
  const s = Math.max(0, Math.ceil(G.clock));
  $('#clockTime').textContent = `${String(s / 60 | 0).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  $('#clockHint').textContent = s <= 0 ? 'Abgelaufen' : running ? '❚❚ Pause' : (G.clock === S.minutes * 60 ? '▶ Start' : '▶ Weiter');
  el.classList.toggle('running', running);
  el.classList.toggle('low', running && s <= 60);
}
function startClock() {
  if (!S.minutes || G.clock <= 0 || running) return;
  running = true;
  let last = performance.now();
  tick = setInterval(() => {
    const now = performance.now(); G.clock -= (now - last) / 1000; last = now;
    if (G.clock <= 0) {
      G.clock = 0; stopClock();
      if (!busy) endGame('time'); // sonst nach der Torjubel-Animation
    }
    renderClock(); save();
  }, 250);
  renderClock();
}
function stopClock() { running = false; clearInterval(tick); renderClock(); }

/* ---------- Karten ---------- */
const val = k => VALUES.find(v => v.k === k);
const suitColor = s => s.red ? '#d0142c' : '#111';

const numRange = () => Array.from({ length: S.numMax - S.numMin + 1 }, (_, i) => String(S.numMin + i));

function renderChip() {
  if (S.mode === 'numbers') {
    const all = numRange(), left = all.filter(n => !G.nused.includes(n)).length;
    const rest = S.noRepeat ? `noch ${left} von ${all.length}` : `Nummern ${S.numMin}–${S.numMax}`;
    $('#chip').innerHTML = G.num ? `<span class="cv">${G.num}</span><span><b>Nummer ${G.num}</b>${rest}</span>` : `<span><b>Keine Nummer</b>${rest}</span>`;
    return;
  }
  const pool = S.pool.length, left = S.pool.filter(k => !G.used.includes(k)).length;
  const rest = S.noRepeat ? `noch ${left} von ${pool}` : `${pool} Karten im Pool`;
  $('#chip').innerHTML = G.card
    ? `<span class="cv">${G.card}</span><span><b>${val(G.card).pl}</b>${rest}</span>`
    : `<span><b>Keine Karte</b>${rest}</span>`;
}

function primary() {
  if (S.mode === 'team') return release();
  if (S.mode === 'numbers') {
    const all = numRange();
    let av = S.noRepeat ? all.filter(n => !G.nused.includes(n)) : all.slice();
    if (!av.length) { G.nused = []; av = all.slice(); toast('Alle Nummern aufgerufen – neu gemischt'); }
    if (!S.noRepeat && av.length > 1 && G.num) av = av.filter(n => n !== G.num);
    return openCard(av[Math.random() * av.length | 0], true);
  }
  drawRandom();
}

let callT;
function release() {
  const el = $('#callFx');
  restart(el, 'show');
  clearTimeout(callT); callT = setTimeout(() => el.classList.remove('show'), 1800);
}

function drawRandom() {
  if (!S.pool.length) return toast('Kartenpool ist leer – siehe Einstellungen');
  let av = S.noRepeat ? S.pool.filter(k => !G.used.includes(k)) : S.pool.slice();
  if (!av.length) { G.used = []; av = S.pool.slice(); toast('Alle Karten gezogen – Stapel neu gemischt'); }
  if (!S.noRepeat && av.length > 1 && G.card) av = av.filter(k => k !== G.card);
  openCard(av[Math.random() * av.length | 0], true);
}

function openCard(k, shuffle) {
  const my = ++cardToken, card = $('#bigCard'), head = $('#cardHead'), v = val(k);
  const A = team('a'), B = team('b'), num = S.mode === 'numbers';
  $('#cardKicker').textContent = num ? 'Nummernaufruf' : 'Kartenaufruf';
  $('#cardNote').textContent = num ? 'Nur wer diese Nummer hat, darf antworten.' : 'Nur wer diese Karte hat, darf antworten.';
  if (num) {
    $('#cardFront').innerHTML = `<div class="corner tl"><b>${k}</b></div><div class="corner br"><b>${k}</b></div>` +
      `<div class="c-mid"><div class="c-sub">Geheime Nummer</div><div class="c-val">${k}</div></div>`;
    $('#cardTeams').innerHTML = '';
    head.textContent = `Nummer ${k} antwortet!`;
  } else {
  $('#cardFront').innerHTML =
    `<div class="corner tl"><b>${k}</b><span style="color:${suitColor(A.suit)}">${A.suit.s}</span></div>` +
    `<div class="corner br"><b>${k}</b><span style="color:${suitColor(B.suit)}">${B.suit.s}</span></div>` +
    `<div class="c-mid"><div class="c-val">${k}</div>${v.sub ? `<div class="c-sub">${v.sub}</div>` : ''}` +
    `<div class="c-suits"><span style="color:${suitColor(A.suit)}">${A.suit.s}</span><span style="color:${suitColor(B.suit)}">${B.suit.s}</span></div></div>`;
  $('#cardTeams').innerHTML =
    `<span style="--c:var(--ca);--t:var(--ca-t)">${A.suit.s} ${A.suit.n} · ${esc(A.name)}</span>` +
    `<span style="--c:var(--cb);--t:var(--cb-t)">${B.suit.s} ${B.suit.n} · ${esc(B.name)}</span>`;
  head.textContent = `Die ${v.pl} antworten!`;
  }
  head.classList.remove('in');
  card.classList.remove('flipped', 'shuffling');
  hide('#pickOv'); show('#cardOv');
  const reveal = () => {
    if (my !== cardToken) return;
    card.classList.remove('shuffling'); card.classList.add('flipped');
    setTimeout(() => my === cardToken && head.classList.add('in'), 350);
  };
  if (shuffle) { card.classList.add('shuffling'); setTimeout(reveal, 1000); } else setTimeout(reveal, 120);
  if (num) { G.num = k; if (!G.nused.includes(k)) G.nused.push(k); }
  else { G.card = k; if (!G.used.includes(k)) G.used.push(k); }
  save(); renderChip();
}

function openPicker() {
  const num = S.mode === 'numbers';
  $('#pickTitle').textContent = num ? 'Nummer wählen' : 'Karte wählen';
  $('#pickGrid').classList.toggle('nums', num);
  if (num) {
    $('#pickGrid').innerHTML = numRange().map(n => `<button class="pick${G.nused.includes(n) ? ' used' : ''}" data-k="${n}" type="button"><b>${n}</b></button>`).join('');
    return show('#pickOv');
  }
  const items = VALUES.filter(v => S.pool.includes(v.k));
  $('#pickGrid').innerHTML = items.length
    ? items.map(v => `<button class="pick${G.used.includes(v.k) ? ' used' : ''}" data-k="${v.k}" type="button"><b>${v.k}</b><small>${v.sub || v.pl}</small></button>`).join('')
    : '<p class="pick-empty">Der Kartenpool ist leer. Bitte in den Einstellungen Karten auswählen.</p>';
  show('#pickOv');
}

/* ---------- Einstellungen ---------- */
function seg(key, opts, cls = '') {
  return `<div class="seg">${opts.map(([v, l, extra = '']) =>
    `<button type="button" class="${cls} ${extra} ${D[key] === v ? 'sel' : ''}" data-k="${key}" data-v='${JSON.stringify(v)}'>${l}</button>`).join('')}</div>`;
}
function renderSettings() {
  const teamBlock = T => `
    <div class="set-team" style="--c:${D['color' + T]}">
      <h3>Mannschaft ${T === 'A' ? '1 · spielt nach rechts' : '2 · spielt nach links'}</h3>
      <input type="text" maxlength="18" data-name="${T}" value="${esc(D['name' + T])}" placeholder="Mannschaftsname">
      <div class="sw-row">${SWATCHES.map(c => `<button type="button" class="sw ${D['color' + T].toLowerCase() === c ? 'sel' : ''}" style="background:${c}" data-k="color${T}" data-v='"${c}"' aria-label="Farbe ${c}"></button>`).join('')}
        <input type="color" data-color="${T}" value="${D['color' + T]}" aria-label="Eigene Farbe"></div>
      ${seg('suit' + T, Object.entries(SUITS).map(([k, s]) => [k, s.s, s.red ? 'red' : '']), 'suit')}
    </div>`;
  $('#setBody').innerHTML = `
    <div class="set-teams">${teamBlock('A')}${teamBlock('B')}</div>
    <div class="set-grid">
      <div class="set-row"><h3>Spielfeldpositionen</h3>${seg('positions', [5, 7, 9, 11, 13].map(n => [n, n]))}
        <p class="set-note">Richtige Antworten von der Mitte bis zum Tor: ${(D.positions - 1) / 2 + 1}</p></div>
      <div class="set-row"><h3>Spielzeit</h3>${seg('minutes', [[0, 'Aus'], [5, '5 min'], [10, '10'], [15, '15'], [20, '20'], [30, '30'], [45, '45']])}</div>
      <div class="set-row"><h3>Spielziel</h3>${seg('target', [[0, 'Aus'], [3, '3 Tore'], [5, '5'], [7, '7'], [10, '10']])}</div>
      ${D.mode === 'team'
        ? `<div class="set-row"><h3>Button „Antwort freigeben“</h3>${seg('release', [[true, 'Anzeigen'], [false, 'Ausblenden']])}</div>`
        : `<div class="set-row"><h3>Ziehung</h3>${seg('noRepeat', [[true, 'Ohne Wiederholung'], [false, 'Mit Wiederholung']])}</div>`}
      <div class="set-row full"><h3>Antwortmodus</h3>${seg('mode', MODES)}</div>
      ${D.mode === 'cards' ? `<div class="set-row full"><h3>Kartenpool</h3>
        <div class="seg">${VALUES.map(v => `<button type="button" class="pc ${D.pool.includes(v.k) ? 'sel' : ''}" data-pool="${v.k}">${v.k}</button>`).join('')}
          <button type="button" data-poolset="all">Alle</button><button type="button" data-poolset="num">2–10</button><button type="button" data-poolset="none">Keine</button></div>
        <p class="set-note">Bei 2 Spielfarben × 13 Werten reicht ein Kartenpool für 26 Kinder. Weniger Kinder → Werte abwählen.</p></div>`
      : D.mode === 'numbers' ? `<div class="set-row full"><h3>Zahlenbereich</h3>
        <div class="seg stepper">Von <button type="button" data-step="numMin:-1">−</button><b>${D.numMin}</b><button type="button" data-step="numMin:1">+</button>
          &nbsp; bis <button type="button" data-step="numMax:-5">−5</button><button type="button" data-step="numMax:-1">−</button><b>${D.numMax}</b><button type="button" data-step="numMax:1">+</button><button type="button" data-step="numMax:5">+5</button></div>
        <p class="set-note">Jedes Kind erhält geheim eine Nummer aus diesem Bereich.</p></div>`
      : `<div class="set-row full"><p class="set-note">Keine Karten nötig: Frage stellen, ggf. „Antwort freigeben“ drücken und den Spielzug direkt vergeben.</p></div>`}
    </div>`;
}
function openSettings() { D = clone(S); renderSettings(); show('#setOv'); }
function applySettings() {
  D.nameA = D.nameA.trim() || 'Team A'; D.nameB = D.nameB.trim() || 'Team B';
  D.pool = VALUES.map(v => v.k).filter(k => D.pool.includes(k));
  const posChanged = D.positions !== S.positions, minChanged = D.minutes !== S.minutes;
  S = D;
  if (posChanged) { G.ball = 0; H = []; }
  if (minChanged) { stopClock(); G.clock = S.minutes ? S.minutes * 60 : null; }
  G.used = G.used.filter(k => S.pool.includes(k));
  if (G.card && !S.pool.includes(G.card)) G.card = null;
  const range = numRange();
  G.nused = (G.nused || []).filter(n => range.includes(n));
  if (G.num && !range.includes(G.num)) G.num = null;
  save(); applyTheme(); hide('#setOv');
}

$('#setBody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.k) {
    const k = b.dataset.k, v = JSON.parse(b.dataset.v);
    if (k.startsWith('suit')) { const o = k === 'suitA' ? 'suitB' : 'suitA'; if (D[o] === v) D[o] = D[k]; }
    D[k] = v;
  } else if (b.dataset.pool) {
    const k = b.dataset.pool; D.pool = D.pool.includes(k) ? D.pool.filter(x => x !== k) : D.pool.concat(k);
  } else if (b.dataset.poolset) {
    D.pool = { all: VALUES.map(v => v.k), num: ['2', '3', '4', '5', '6', '7', '8', '9', '10'], none: [] }[b.dataset.poolset];
  } else if (b.dataset.step) {
    const [k, d] = b.dataset.step.split(':');
    D[k] = Math.max(1, Math.min(99, D[k] + +d));
    if (k === 'numMin') D.numMin = Math.min(D.numMin, D.numMax); else D.numMax = Math.max(D.numMax, D.numMin);
  } else return;
  renderSettings();
});
$('#setBody').addEventListener('input', e => {
  if (e.target.dataset.name) D['name' + e.target.dataset.name] = e.target.value;
  if (e.target.dataset.color) { D['color' + e.target.dataset.color] = e.target.value; }
});
$('#setBody').addEventListener('change', e => { if (e.target.dataset.color) renderSettings(); });

/* ---------- Vollbild ---------- */
function toggleFs() {
  const d = document, el = d.documentElement;
  if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
  else { const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el); if (r && r.catch) r.catch(() => toast('Vollbild nicht verfügbar')); }
}

/* ---------- Ereignisse ---------- */
$('#moveA').addEventListener('click', () => move('a'));
$('#moveB').addEventListener('click', () => move('b'));
$('#undoBtn').addEventListener('click', undo);
$('#setBtn').addEventListener('click', openSettings);
$('#fsBtn').addEventListener('click', toggleFs);
$('#resetBtn').addEventListener('click', () => show('#confirmOv'));
$('#confirmYes').addEventListener('click', newGame);
$('#endNew').addEventListener('click', newGame);
$('#setApply').addEventListener('click', applySettings);
$('#drawBtn').addEventListener('click', primary);
$('#pickBtn').addEventListener('click', openPicker);
$('#clock').addEventListener('click', () => running ? stopClock() : startClock());
$('#clearUsed').addEventListener('click', () => { if (S.mode === 'numbers') G.nused = []; else G.used = []; save(); renderChip(); openPicker(); toast('Alle Karten wieder im Stapel'); });
$('#pickGrid').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) openCard(b.dataset.k, false); });
$$('.overlay').forEach(o => o.addEventListener('click', e => {
  if (e.target.closest('[data-close]') || (e.target === o && o.id === 'cardOv')) { o.classList.remove('show'); cardToken++; }
}));
$('#cardOv .card-stage').addEventListener('click', e => { if (e.target.closest('.bigcard')) hide('#cardOv'); });
document.addEventListener('contextmenu', e => e.preventDefault());

addEventListener('keydown', e => {
  if (e.target.matches('input')) { if (e.key === 'Enter') applySettings(); return; }
  const open = $('.overlay.show');
  if (open) {
    if (e.key === 'Escape' || (open.id === 'cardOv' && (e.key === 'Enter' || e.key === ' '))) { open.classList.remove('show'); e.preventDefault(); }
    return;
  }
  const k = e.key.toLowerCase();
  if (k === 'arrowright' || k === 'pagedown') move('a');
  else if (k === 'arrowleft' || k === 'pageup') move('b');
  else if (k === ' ' && !(S.mode === 'team' && !S.release)) { e.preventDefault(); primary(); }
  else if (k === 'backspace' || (k === 'z' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); undo(); }
  else if (k === 'f') toggleFs();
});
addEventListener('resize', fit);

/* ---------- Start ---------- */
if (Math.abs(G.ball) > half()) G.ball = 0;
if (S.minutes && (G.clock == null || G.clock > S.minutes * 60)) G.clock = S.minutes * 60;
fit(); buildFlashes(); applyTheme();
