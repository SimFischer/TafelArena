'use strict';
/* TafelArena – Bosskampf. Kooperativ, tonlos, ohne Schülerdaten. Reines JS. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clone = o => JSON.parse(JSON.stringify(o));
const rnd = (a, b) => a + Math.random() * (b - a);

const VALUES = [
  { k: 'A', pl: 'Asse', sub: 'Ass' }, { k: '2', pl: 'Zweien' }, { k: '3', pl: 'Dreien' }, { k: '4', pl: 'Vieren' },
  { k: '5', pl: 'Fünfen' }, { k: '6', pl: 'Sechsen' }, { k: '7', pl: 'Siebenen' }, { k: '8', pl: 'Achten' },
  { k: '9', pl: 'Neunen' }, { k: '10', pl: 'Zehnen' }, { k: 'B', pl: 'Buben', sub: 'Bube · J' },
  { k: 'D', pl: 'Damen', sub: 'Dame · Q' }, { k: 'K', pl: 'Könige', sub: 'König · K' }
];
const MODES = [['free', 'Freie Klassenrunde'], ['numbers', 'Geheime Nummern'], ['cards', 'Kartenaufruf'],
  ['sequence', 'Reihenfolge'], ['partner', 'Partnerberatung'], ['class', 'Klassenberatung']];
const ATK = [
  { id: 'fire', name: 'Feuer', icon: '<svg viewBox="0 0 24 24"><path d="M12 2c.8 3.6 5.5 5.6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.3 1-3.9 2.2-5 .1 2.1 1 3.2 2.1 3.4C10.6 8.6 10.4 5 12 2z"/></svg>' },
  { id: 'ice', name: 'Eis', icon: '<svg viewBox="0 0 24 24"><path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10M9 4l3 2 3-2M9 20l3-2 3 2" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
  { id: 'bolt', name: 'Blitz', icon: '<svg viewBox="0 0 24 24"><path d="M13.5 2 4.5 13.5h6.5L10 22l9.5-12H13z"/></svg>' },
  { id: 'magic', name: 'Magie', icon: '<svg viewBox="0 0 24 24"><path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z"/></svg>' }
];
const DEF = { hits: 12, attack: 'random', limit: 0, mode: 'free', numMin: 1, numMax: 30, pool: VALUES.map(v => v.k), noRepeat: true, seqType: 'numbers', talk: 60 };
const NEWGAME = () => ({ hits: 0, clock: S.limit ? S.limit * 60 : null, elapsed: 0, used: [], nused: [], card: null, num: null, seq: -1 });
const KEY = { set: 'tafelarena-boss-settings', game: 'tafelarena-boss-game' };
const load = (k, d) => { try { return Object.assign(clone(d), JSON.parse(localStorage.getItem(k)) || {}); } catch (e) { return clone(d); } };
let S = load(KEY.set, DEF);
let G = load(KEY.game, { hits: 0, clock: null, elapsed: 0, used: [], nused: [], card: null, num: null, seq: -1 });
let H = [], D = null, SC = 1, busy = false, paused = false, running = false, tick = null, cardToken = 0, lastAtk = null;
const save = () => { try { localStorage.setItem(KEY.set, JSON.stringify(S)); localStorage.setItem(KEY.game, JSON.stringify(G)); } catch (e) { } };

const stage = $('#stage'), world = $('#world'), fx = $('#fx');
const T = { x: 932, y: 360 }, O = { x: 932, y: 760 }; // Ziel (Drache) und Ursprung der Zauber in Weltkoordinaten
const show = id => $(id).classList.add('show');
const hide = id => $(id).classList.remove('show');
const restart = (el, c) => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function fit() { SC = Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = `translate(-50%,-50%) scale(${SC})`; }
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400); }
function confetti(n) {
  const c = ['#F2C14E', '#5E88D9', '#F46A8A', '#46C2B5', '#7B61FF', '#59B85C', '#F59A3D']; let h = '';
  for (let i = 0; i < n; i++) h += `<i style="left:${Math.random() * 1920 | 0}px;background:${c[i % c.length]};--dx:${rnd(-200, 200) | 0}px;--r:${rnd(-720, 720) | 0}deg;--d:${rnd(2.2, 4.2).toFixed(2)}s;animation-delay:${rnd(0, .6).toFixed(2)}s"></i>`;
  $('#confetti').innerHTML = h; clearTimeout(confetti.t); confetti.t = setTimeout(() => $('#confetti').innerHTML = '', 5200);
}

/* ---------- Zustand & Anzeige ---------- */
const pct = () => Math.round((S.hits - G.hits) / S.hits * 100);
const phase = () => { const p = pct(); return p <= 0 ? 0 : p >= 67 ? 1 : p >= 34 ? 2 : 3; };
const PHASE = ['Besiegt!', 'Phase 1 · Schutzschild', 'Phase 2 · Erwachter Drache', 'Phase 3 · Das große Finale'];
function render() {
  const p = phase(), P = Math.max(0, pct());
  world.className = (p ? 'phase' + p : 'won') + (have.defeated ? ' has-defeated' : '') + (still() ? ' still' : '');
  if (!p && curPose !== 'defeated') { poseTok++; setPose('defeated'); $('#dragon').classList.remove('roar', 'rise', 'flap'); }
  else if (p && curPose === 'defeated') setPose('base');
  $('#barFill').style.width = P + '%';
  $('#pctLbl').textContent = P + ' %';
  $('#phaseChip').textContent = PHASE[p];
  $('#hitNum').textContent = G.hits; $('#hitTotal').textContent = S.hits;
  $('#barTicks').innerHTML = S.hits <= 30 ? '<i></i>'.repeat(S.hits) : '';
  const dots = $('#dots'); dots.classList.toggle('small', S.hits > 24);
  dots.innerHTML = Array.from({ length: S.hits }, (_, i) => `<i${i < G.hits ? ' class="on"' : ''}></i>`).join('');
  // Risse im Schild je nach Fortschritt in Phase 1
  let p1 = 0; while (Math.round((S.hits - p1 - 1) / S.hits * 100) >= 67) p1++;
  const cracks = p === 1 ? Math.min(6, Math.round(G.hits / (p1 + 1) * 6)) : 6;
  $$('#shield .cracks path').forEach((el, i) => el.classList.toggle('on', i < cracks));
  if (p) { const f = $('#flag'); if (f) f.remove(); }
  renderClock();
}
function renderControls() {
  const m = S.mode, seqCards = S.seqType === 'cards';
  $('#modeLbl').textContent = MODES.find(x => x[0] === m)[1];
  $('#callBtn').textContent = { free: 'Frage freigeben', numbers: 'Nummer ziehen', cards: 'Karte ziehen', sequence: seqCards ? 'Nächste Karte' : 'Nächste Nummer',
    partner: 'Partnerberatung starten', class: 'Klassenberatung starten' }[m];
  const pickable = ['numbers', 'cards', 'sequence'].includes(m);
  stage.classList.toggle('no-pick', !pickable);
  $('#pickBtn').innerHTML = (m === 'cards' || (m === 'sequence' && seqCards)) ? 'Karte<br>wählen' : 'Nummer<br>wählen';
  $('#releaseBtn').style.visibility = m === 'free' ? 'hidden' : '';
  $('#hitArea').innerHTML = S.attack === 'manual'
    ? `<small>Richtige Antwort – Zauber wählen</small><div class="atks">${ATK.map(a => `<button class="btn atk ${a.id}" data-atk="${a.id}" type="button">${a.icon}${a.name}</button>`).join('')}</div>`
    : '<small>Lehrkraft wertet</small><button class="btn hit-btn" data-atk="" type="button">✓ Richtige Antwort<small>Der Zauber wird zufällig gewählt</small></button>';
  renderChip();
}
function renderChip() {
  const m = S.mode, c = $('#chip');
  if (m === 'free') c.innerHTML = 'Alle denken nach – alle dürfen antworten.';
  else if (m === 'partner' || m === 'class') c.innerHTML = (m === 'partner' ? 'Zu zweit beraten' : 'Die ganze Klasse berät sich') + (S.talk ? ` · Countdown ${S.talk} s` : ' · ohne Countdown');
  else if (m === 'sequence') {
    const list = seqList(), cur = list[G.seq];
    c.innerHTML = cur ? `<span class="cv">${cur}</span> zuletzt aufgerufen · als Nächstes: <b>&nbsp;${list[(G.seq + 1) % list.length]}</b>` : `Reihenfolge: ${list[0]} bis ${list[list.length - 1]}`;
  } else {
    const num = m === 'numbers', all = num ? numRange() : S.pool, used = num ? G.nused : G.used, cur = num ? G.num : G.card;
    const left = all.filter(k => !used.includes(k)).length;
    c.innerHTML = (cur ? `<span class="cv">${cur}</span>` : '') + (S.noRepeat ? `noch ${left} von ${all.length} im Stapel` : `${all.length} im Pool · mit Zurücklegen`);
  }
}

/* ---------- Spielzeit ---------- */
function renderClock() {
  const el = $('#clock');
  if (!S.limit) { el.textContent = ''; return; }
  el.textContent = '⏱ ' + mmss(Math.max(0, Math.ceil(G.clock)));
  el.classList.toggle('low', G.clock <= 60);
}
function startClock() {
  if (running || phase() === 0) return;
  running = true; let last = performance.now();
  tick = setInterval(() => {
    const n = performance.now(), dt = (n - last) / 1000; last = n;
    if (paused) return;
    G.elapsed += dt;
    if (S.limit) {
      G.clock -= dt;
      if (G.clock <= 0) { G.clock = 0; stopClock(); renderClock(); save(); if (!busy) timeUp(); return; }
      renderClock();
    }
    save();
  }, 250);
}
function stopClock() { running = false; clearInterval(tick); }
function timeUp() {
  $('#endOv .trophy').style.display = 'none';
  $('#endTitle').textContent = 'Zeit ist um!';
  $('#endSub').innerHTML = `Ihr habt <b>${G.hits} von ${S.hits}</b> Treffern geschafft – der Drache hat noch ${pct()} % Energie.<br>Beim nächsten Mal klappt es bestimmt!`;
  $('#endClose').textContent = 'Weiterspielen';
  show('#endOv');
}

/* ---------- Zauber-Effekte ---------- */
function part(cls, x, y, html) {
  const e = document.createElement('div'); e.className = cls; e.style.left = x + 'px'; e.style.top = y + 'px';
  if (html) e.innerHTML = html; fx.appendChild(e); setTimeout(() => e.remove(), 2600); return e;
}
function burst(cls, x, y, n, dist, dur, html) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, Math.PI * 2), d = dist * rnd(.45, 1.1), e = part(cls, x, y, html);
    e.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(.3) rotate(${rnd(-200, 200)}deg)`, opacity: 0 }],
      { duration: dur * rnd(.7, 1.2), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
  }
}
function ring(x, y, color, size) {
  const e = part('ring', x, y); e.style.setProperty('--c', color);
  e.animate([{ transform: 'scale(.4)', opacity: 1 }, { transform: `scale(${size})`, opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'forwards' });
}
function travel(el, from, to, dur, mid, rot = 0) {
  const kf = [{ transform: 'translate(0,0) scale(.55)' }];
  if (mid) kf.push({ transform: `translate(${mid.x - from.x}px,${mid.y - from.y}px) scale(.9) rotate(${rot / 2}deg)`, offset: .5 });
  kf.push({ transform: `translate(${to.x - from.x}px,${to.y - from.y}px) scale(1.15) rotate(${rot}deg)` });
  el.animate(kf, { duration: dur, easing: mid ? 'ease-in-out' : 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' });
  setTimeout(() => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }), dur);
}
const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
// Jeder Zauber liefert die Zeit bis zum Einschlag (ms). k = Verstärkung im Finale.
const SPELLS = {
  fire(k) {
    travel(part('fireball', O.x, O.y), O, T, 620);
    for (let i = 1; i < 11; i++) setTimeout(() => { const p = lerp(O, T, i / 11), e = part('ember', p.x + rnd(-14, 14), p.y);
      e.animate([{ opacity: 1 }, { opacity: 0, transform: `translateY(${rnd(20, 50)}px) scale(.3)` }], { duration: 600, fill: 'forwards' }); }, i * 55);
    setTimeout(() => { burst('ember', T.x, T.y, 20 * k, 190 * k, 750); ring(T.x, T.y, '#F59A3D', 7 * k); }, 620);
    return 620;
  },
  ice(k) {
    for (let i = 0; i < 6; i++) setTimeout(() => { const f = { x: O.x + (i - 2.5) * 170, y: O.y }; travel(part('crystal', f.x, f.y), f, T, 520, null, rnd(-40, 40)); }, i * 55);
    setTimeout(() => {
      burst('flake', T.x, T.y, 14 * k, 210 * k, 950, '✻'); ring(T.x, T.y, '#AFCBFF', 7 * k);
      const d = $('#dragon'); d.classList.add('frost'); setTimeout(() => d.classList.remove('frost'), 900);
    }, 650);
    return 650;
  },
  bolt(k) {
    const x0 = T.x + rnd(-220, 220); let pts = `${x0},0`, y = 0, x = x0;
    for (let i = 1; i < 7; i++) { y = T.y * i / 7; x = x0 + (T.x - x0) * i / 7 + rnd(-45, 45); pts += ` ${x | 0},${y | 0}`; }
    pts += ` ${T.x},${T.y}`;
    setTimeout(() => {
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'bolt'); s.setAttribute('viewBox', '0 0 1864 748');
      s.innerHTML = `<polyline points="${pts}" fill="none" stroke="#FFE27A" stroke-width="${22 * k}" stroke-linejoin="round" opacity=".55"/><polyline points="${pts}" fill="none" stroke="#fff" stroke-width="${8 * k}" stroke-linejoin="round"/>`;
      fx.appendChild(s); setTimeout(() => s.remove(), 700);
      s.animate([{ opacity: 0 }, { opacity: 1, offset: .1 }, { opacity: .3, offset: .3 }, { opacity: 1, offset: .5 }, { opacity: 0 }], { duration: 600, fill: 'forwards' });
      part('wflash', 0, 0).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' });
    }, 150);
    setTimeout(() => { burst('spark gold', T.x, T.y, 16 * k, 180 * k, 750, '✦'); ring(T.x, T.y, '#F2C14E', 6 * k); }, 450);
    return 450;
  },
  magic(k) {
    const orb = part('orb', O.x, O.y); travel(orb, O, T, 720, { x: O.x - 420, y: 470 });
    for (let i = 1; i < 9; i++) setTimeout(() => { const e = part('spark', O.x - 420 * Math.sin(i / 9 * Math.PI) + rnd(-20, 20), O.y + (T.y - O.y) * i / 9, '✦');
      e.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.2)' }], { duration: 700, fill: 'forwards' }); }, i * 75);
    setTimeout(() => { burst('spark', T.x, T.y, 22 * k, 230 * k, 900, '✦'); ring(T.x, T.y, '#7B61FF', 7 * k); }, 720);
    return 720;
  }
};
const CHEERS = ['Treffer!', 'Volltreffer!', 'Super!', 'Stark!', 'Weiter so!', 'Klasse!'];
/* ---------- Drache: Posen, Atmen, Idle-Verhalten, Rauch ---------- */
// Optionale Posen in boss/assets/. Fehlt eine Datei, bleibt die Grundhaltung (bzw. der Platzhalter) sichtbar.
const POSES = { base: 'dragon.png', up: 'dragon-wings-up.png', down: 'dragon-wings-down.png', roar: 'dragon-roar.png', hit: 'dragon-hit.png', defeated: 'dragon-defeated.png' };
const have = {}, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let curPose = 'base', poseTok = 0;
const NOSE = { x: 932, y: 10 + 680 * .165 }; // Nüstern in Weltkoordinaten (ca. 16,5 % von oben in dragon.png)
function setPose(p) {
  curPose = p;
  const use = have[p] ? p : 'base';
  $$('#dragonBody .pose').forEach(i => i.classList.toggle('on', i.dataset.pose === use));
}
function loadPoses() { // vorab laden, damit Wechsel ohne Verzögerung erfolgen
  for (const [k, f] of Object.entries(POSES)) {
    const im = new Image();
    im.onload = () => {
      have[k] = true;
      const img = document.createElement('img'); img.className = 'pose'; img.dataset.pose = k === 'base' && rig ? 'base-flat' : k; img.src = im.src; img.alt = k === 'base' ? 'Drache' : '';
      $('#dragonBody').appendChild(img);
      if (k === 'base') { const ph = $('#dragonPh'); if (ph) ph.remove(); } // Platzhalter nur als Fallback – mit echter Grafik vollständig entfernen
      setPose(curPose); render();
    };
    im.src = 'assets/' + f;
  }
  loadRig();
}
/* Ebenen-Drache (optional): Körper fest, Flügel drehen um die Schultergelenke, Unterkiefer senkt sich.
   Ersetzt die Grundhaltung, sobald alle vier Ebenen geladen sind. Drehpunkte in Prozent der 1120-px-Leinwand. */
const RIG = { wl: ['dragon-wing-left.png', '41.25% 39.3%'], wr: ['dragon-wing-right.png', '59.64% 38.57%'], body: ['dragon-body.png'], jaw: ['dragon-jaw.png'] };
let rig = null, rigAnims = [];
function loadRig() {
  const parts = Object.entries(RIG), loaded = {};
  parts.forEach(([k, [f]]) => {
    const im = new Image();
    im.onload = () => {
      loaded[k] = im.src;
      if (Object.keys(loaded).length < parts.length) return;
      rig = document.createElement('div'); rig.className = 'pose rig'; rig.dataset.pose = 'base';
      rig.innerHTML = parts.map(([n, [, o]]) => `<img class="r-${n}" src="${loaded[n]}" alt=""${o ? ` style="transform-origin:${o}"` : ''}>`).join('');
      const flat = $('#dragonBody .pose[data-pose="base"]'); if (flat) flat.dataset.pose = 'base-flat';
      $('#dragonBody').appendChild(rig);
      const ph = $('#dragonPh'); if (ph) ph.remove();
      have.base = true; setPose(curPose);
    };
    im.src = 'assets/' + f;
  });
}
const rigPart = n => rig && rig.querySelector('.r-' + n);
function rigAnim(n, frames, ms) { // weiche Bewegung eines Körperteils (Web Animations API, kein Dauerloop)
  const el = rigPart(n); if (!el) return;
  const a = el.animate(frames, { duration: ms, easing: 'ease-in-out' }); rigAnims.push(a);
  a.onfinish = a.oncancel = () => { rigAnims = rigAnims.filter(x => x !== a); };
}
const stopRig = () => rigAnims.slice().forEach(a => a.cancel());
const still = () => paused || document.hidden;
const canIdle = () => !busy && !still() && phase() > 0 && !$('.overlay.show');
function poseSeq(steps) { // [[pose, ms], …] – wird abgebrochen, sobald eine neue Reaktion beginnt
  const tok = ++poseTok; let t = 0;
  steps.forEach(([p, ms]) => { setTimeout(() => { if (tok === poseTok) setPose(p); }, t); t += ms; });
  return tok;
}
// Flügel: ganzer Schlag oder nur kurzes Anheben, Haltezeiten leicht zufällig – kein mechanischer Takt
// Flügel: mit Ebenen flüssig gedreht (Amplitude/Tempo leicht zufällig), sonst Wechsel der Flügel-Posen
function wings(full) {
  if (rig && curPose === 'base') {
    const up = rnd(10, 14) * (phase() === 3 ? 1.15 : 1), dn = rnd(5, 8), ms = full ? rnd(2000, 2600) : rnd(1400, 1900);
    const f = s => full ? [{ transform: 'none' }, { transform: `rotate(${s * up}deg)`, offset: .32 }, { transform: `rotate(${-s * dn}deg)`, offset: .66 }, { transform: `rotate(${s * up * .4}deg)`, offset: .85 }, { transform: 'none' }]
      : [{ transform: 'none' }, { transform: `rotate(${s * up * .7}deg)`, offset: .45 }, { transform: 'none' }];
    rigAnim('wl', f(1), ms); rigAnim('wr', f(-1), ms * rnd(.97, 1.03));
    return;
  }
  if (!have.up) return;
  const h = () => rnd(520, 820);
  poseSeq(full && have.down ? [['up', h()], ['down', h()], ['up', h()], ['base', 0]] : [['up', rnd(900, 1400)], ['base', 0]]);
}
// Drohgebärde: idle mit Ebenen (Maul öffnet sich, Flügel spreizen sich); bei Phasenwechseln (ms gesetzt) die ausdrucksstarke Brüll-Pose
function roar(cls, ms) {
  if (rig && !ms && curPose === 'base') {
    const t = rnd(1500, 2100), open = rnd(1.2, 1.7);
    rigAnim('jaw', [{ transform: 'none' }, { transform: `translateY(${open}%)`, offset: .25 }, { transform: `translateY(${open}%)`, offset: .75 }, { transform: 'none' }], t);
    rigAnim('wl', [{ transform: 'none' }, { transform: 'rotate(7deg)', offset: .3 }, { transform: 'rotate(7deg)', offset: .7 }, { transform: 'none' }], t);
    rigAnim('wr', [{ transform: 'none' }, { transform: 'rotate(-7deg)', offset: .3 }, { transform: 'rotate(-7deg)', offset: .7 }, { transform: 'none' }], t);
    setTimeout(() => smoke(3), t * .3);
    return;
  }
  if (!have.roar && have.base) return;
  stopRig();
  poseSeq([['roar', ms || rnd(1300, 1800)], ['base', 0]]);
  setTimeout(() => smoke(3), 250);
}
function react() {
  stopRig();
  const p = phase(), tok = poseSeq([['hit', p === 3 ? 700 : 520], ['base', 0]]);
  restart($('#dragon'), 'hit');
  return tok;
}
// Kopfhöhe je Pose (Brüllen/Treffer senken den Kopf etwas) für den Rauchansatz
const noseY = () => NOSE.y + ({ roar: 68, hit: 27 }[curPose] || 0);
function smoke(n = 1) {
  if (reduced || phase() === 0) return;
  for (let i = 0; i < n; i++) setTimeout(() => {
    const s = part('smoke', NOSE.x + rnd(-30, 30), noseY() + rnd(-6, 6));
    s.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: .8, offset: .2 }, { opacity: 0, transform: `translate(${rnd(-50, 50)}px,-${rnd(90, 150)}px) scale(${rnd(1.8, 2.6)})` }],
      { duration: 2400, easing: 'ease-out', fill: 'forwards' });
  }, i * 180);
}
let lastIdle = '';
function idleLoop() { // unregelmäßige Abstände und wechselnde Aktionen, nie zweimal dieselbe hintereinander
  setTimeout(() => {
    if (canIdle() && !reduced) {
      const p = phase(), pool = [['wings', 4], ['lift', 3], ['roar', p === 3 ? 3 : 1.5], ['smoke', p >= 2 ? 2 : 0], ['rest', 2]].filter(a => a[0] !== lastIdle && a[1]);
      let r = Math.random() * pool.reduce((s, a) => s + a[1], 0), act = pool[0][0];
      for (const [a, w] of pool) { if ((r -= w) <= 0) { act = a; break; } }
      lastIdle = act;
      if (act === 'wings') wings(true); else if (act === 'lift') wings(false); else if (act === 'roar') roar(); else if (act === 'smoke') smoke(2);
    }
    idleLoop();
  }, rnd(4500, 13000));
}
function smokeLoop() { setTimeout(() => { if (canIdle() && phase() >= 2) smoke(Math.random() < .5 ? 1 : 2); smokeLoop(); }, rnd(3000, 5500)); }
document.addEventListener('visibilitychange', () => world.classList.toggle('still', still()));

function shatter() {
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * Math.PI * 2, x = 932 + Math.cos(a) * 370, y = 350 + Math.sin(a) * 370, e = part('shard', x, y);
    e.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * rnd(120, 260)}px,${Math.sin(a) * rnd(120, 260) + 80}px) rotate(${rnd(-300, 300)}deg) scale(.5)`, opacity: 0 }],
      { duration: rnd(800, 1200), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
  }
  burst('flake', 932, 350, 22, 420, 1000, '✻');
}
function banner(title, sub) { $('#bannerTitle').textContent = title; $('#bannerSub').textContent = sub; restart($('#banner'), 'show'); }

/* ---------- Treffer ---------- */
function hit(type) {
  if (busy || paused || phase() === 0 || $('.overlay.show')) return;
  if (!type) { const ids = ATK.map(a => a.id).filter(a => a !== lastAtk); type = ids[Math.random() * ids.length | 0]; }
  lastAtk = type; busy = true; stage.classList.add('busy'); startClock();
  const before = phase(); H.push(G.hits); G.hits++; save();
  const k = before === 3 ? 1.6 : 1, delay = SPELLS[type](k);
  setTimeout(() => {
    if (before === 1) restart($('#shield'), 'flash'); else react();
    if (before === 3) restart(world, 'shake');
    restart($('#bar'), 'hitflash');
    const p = part('pop', T.x + rnd(-160, 160), T.y - 170, CHEERS[Math.random() * CHEERS.length | 0]);
    p.animate([{ opacity: 0, transform: 'translate(-50%,-30%) scale(.6)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1.05)', offset: .25 }, { opacity: 0, transform: 'translate(-50%,-110%) scale(1)' }],
      { duration: 1300, easing: 'ease-out', fill: 'forwards' });
    render();
    const after = phase();
    let wait = 650;
    if (after === 0) { setTimeout(victory, 500); wait = 2200; }
    else if (after !== before) {
      if (before === 1) shatter();
      // Phase 2: Drohgebärde · Phase 3: der Drache richtet sich auf, goldene Aura erscheint (CSS)
      setTimeout(() => after === 2 ? roar('roar', 1600) : roar('rise', 1800), 350);
      setTimeout(() => after === 2 ? banner('Der Schild ist gebrochen!', 'Jetzt trifft jeder Zauber den Drachen direkt.') : banner('Das große Finale!', 'Nur noch wenige richtige Antworten!'), 450);
      wait = 2600;
    }
    setTimeout(() => { busy = false; stage.classList.remove('busy'); if (S.limit && G.clock <= 0 && phase()) timeUp(); }, wait);
  }, delay);
}
function victory() {
  stopClock();
  const f = document.createElement('div'); f.id = 'flag'; f.className = 'pop'; f.textContent = '🏳️';
  f.style.cssText = 'position:absolute;left:1180px;top:250px;font-size:110px;z-index:4;text-shadow:none';
  world.appendChild(f); f.animate([{ transform: 'translate(-50%,-50%) scale(0) rotate(-30deg)' }, { transform: 'translate(-50%,-50%) scale(1) rotate(0)' }], { duration: 600, easing: 'cubic-bezier(.3,1.6,.5,1)', fill: 'forwards' });
  burst('spark gold', 932, 350, 30, 380, 1300, '✦');
  setTimeout(() => {
    $('#endOv .trophy').style.display = '';
    $('#endTitle').textContent = 'GEMEINSAM GESCHAFFT!';
    $('#endSub').innerHTML = `Der Drache gibt sich geschlagen.<br><b>${S.hits} richtige Antworten</b>${G.elapsed > 5 ? ` in ${mmss(G.elapsed)} min` : ''} – starke Teamarbeit!`;
    $('#endClose').textContent = 'Schließen';
    show('#endOv'); confetti(240);
  }, 1300);
}
function undo() {
  if (busy) return;
  if (!H.length) return toast('Nichts zum Rückgängigmachen');
  G.hits = H.pop(); save(); render(); hide('#endOv');
  if (S.limit && G.clock > 0 && !running && G.elapsed > 0) startClock();
  toast('Letzter Treffer zurückgenommen');
}
function newGame() {
  stopClock(); G = NEWGAME(); H = []; busy = false; stage.classList.remove('busy'); fx.innerHTML = ''; stopTalk(true);
  $$('.overlay').forEach(o => o.classList.remove('show'));
  save(); render(); renderChip();
  banner('Der Drache erscheint!', 'Besiegt ihn gemeinsam – jede richtige Antwort zählt.');
}
function setPause(on) {
  paused = on; $('#pauseBtn').classList.toggle('on', on); world.classList.toggle('still', still());
  if (on) show('#pauseOv'); else hide('#pauseOv');
}

/* ---------- Aufrufe ---------- */
const val = k => VALUES.find(v => v.k === k);
const numRange = () => Array.from({ length: S.numMax - S.numMin + 1 }, (_, i) => String(S.numMin + i));
const seqList = () => S.seqType === 'cards' ? S.pool.slice() : numRange();
let callT;
function callFx(html) {
  $('#callText').innerHTML = html; restart($('#callFx'), 'show');
  clearTimeout(callT); callT = setTimeout(() => $('#callFx').classList.remove('show'), 1800);
}
function primary() {
  if (paused) return;
  startClock();
  const m = S.mode;
  if (m === 'free') return callFx('JETZT<br>ANTWORTEN!');
  if (m === 'partner' || m === 'class') return startTalk();
  if (m === 'sequence') {
    const list = seqList(); if (!list.length) return toast('Der Kartenpool ist leer – siehe Einstellungen');
    G.seq = (G.seq + 1) % list.length; return openCard(list[G.seq], false, S.seqType === 'cards' ? 'card' : 'num');
  }
  const num = m === 'numbers', all = num ? numRange() : S.pool.slice(), used = num ? G.nused : G.used, last = num ? G.num : G.card;
  if (!all.length) return toast('Der Kartenpool ist leer – siehe Einstellungen');
  let av = S.noRepeat ? all.filter(k => !used.includes(k)) : all.slice();
  if (!av.length) { if (num) G.nused = []; else G.used = []; av = all.slice(); toast('Alle gezogen – neu gemischt'); }
  if (!S.noRepeat && av.length > 1 && last) av = av.filter(k => k !== last);
  openCard(av[Math.random() * av.length | 0], true, num ? 'num' : 'card');
}
function openCard(k, shuffle, kind) {
  const my = ++cardToken, card = $('#bigCard'), head = $('#cardHead'), num = kind === 'num';
  $('#cardKicker').textContent = num ? 'Nummernaufruf' : 'Kartenaufruf';
  $('#cardNote').textContent = num ? 'Nur wer diese Nummer hat, darf antworten.' : 'Nur wer diese Karte hat, darf antworten.';
  const v = num ? null : val(k);
  $('#cardFront').innerHTML = `<div class="corner tl">${k}</div><div class="corner br">${k}</div><div class="c-mid">` +
    (num ? `<div class="c-sub">Geheime Nummer</div><div class="c-val">${k}</div>` :
      `<div class="c-val">${k}</div>${v.sub ? `<div class="c-sub">${v.sub}</div>` : ''}<div class="c-suits"><span>♠︎</span><span style="color:#E0545F">♥︎</span><span style="color:#E0545F">♦︎</span><span>♣︎</span></div>`) + '</div>';
  head.textContent = num ? `Nummer ${k} antwortet!` : `Die ${v.pl} antworten!`;
  head.classList.remove('in'); card.classList.remove('flipped', 'shuffling');
  hide('#pickOv'); show('#cardOv');
  const reveal = () => { if (my !== cardToken) return; card.classList.remove('shuffling'); card.classList.add('flipped'); setTimeout(() => my === cardToken && head.classList.add('in'), 350); };
  if (shuffle) { card.classList.add('shuffling'); setTimeout(reveal, 1000); } else setTimeout(reveal, 120);
  if (S.mode !== 'sequence') { if (num) { G.num = k; if (!G.nused.includes(k)) G.nused.push(k); } else { G.card = k; if (!G.used.includes(k)) G.used.push(k); } }
  save(); renderChip();
}
function openPicker() {
  const m = S.mode, seq = m === 'sequence', num = m === 'numbers' || (seq && S.seqType !== 'cards');
  const list = seq ? seqList() : num ? numRange() : S.pool, used = num ? G.nused : G.used;
  $('#pickTitle').textContent = num ? 'Nummer wählen' : 'Karte wählen';
  $('#pickGrid').classList.toggle('nums', num);
  $('#clearUsed').style.visibility = seq ? 'hidden' : '';
  $('#pickGrid').innerHTML = list.map((k, i) => `<button class="pick${seq ? (i === G.seq ? ' cur' : '') : (used.includes(k) ? ' used' : '')}" data-k="${k}" data-i="${i}" type="button"><b>${k}</b>${num ? '' : `<small>${val(k).sub || val(k).pl}</small>`}</button>`).join('');
  show('#pickOv');
}
let talkT = null, talkLeft = 0;
function startTalk() {
  callFx(S.mode === 'partner' ? 'PARTNER-<br>BERATUNG' : 'KLASSEN-<br>BERATUNG');
  stopTalk(true);
  if (!S.talk) return;
  talkLeft = S.talk; const el = $('#talk'); el.hidden = false; el.classList.remove('out');
  let last = performance.now();
  const draw = () => { $('#talkLbl').textContent = talkLeft > 0 ? `Beratungszeit ${mmss(Math.ceil(talkLeft))}` : 'Zeit! Wer möchte antworten?'; $('#talkBar').style.width = (talkLeft / S.talk * 100) + '%'; };
  draw();
  talkT = setInterval(() => {
    const n = performance.now(), dt = (n - last) / 1000; last = n; if (paused) return;
    talkLeft -= dt;
    if (talkLeft <= 0) { talkLeft = 0; clearInterval(talkT); talkT = null; el.classList.add('out'); setTimeout(() => { if (!talkT) el.hidden = true; }, 4000); }
    draw();
  }, 200);
}
function stopTalk(silent) { clearInterval(talkT); talkT = null; $('#talk').hidden = true; }

/* ---------- Einstellungen ---------- */
function seg(key, opts, cls = '') {
  return `<div class="seg">${opts.map(([v, l]) => `<button type="button" class="${cls} ${D[key] === v ? 'sel' : ''}" data-k="${key}" data-v='${JSON.stringify(v)}'>${l}</button>`).join('')}</div>`;
}
const stepper = (k, label, steps) => `<div class="seg stepper">${label}${steps.filter(s => s < 0).map(s => `<button type="button" data-step="${k}:${s}">${s === -1 ? '−' : '−' + -s}</button>`).join('')}<b>${D[k]}</b>${steps.filter(s => s > 0).map(s => `<button type="button" data-step="${k}:${s}">${s === 1 ? '+' : '+' + s}</button>`).join('')}</div>`;
function renderSettings() {
  const range = `<div class="set-row full"><h3>Zahlenbereich · Ziehung</h3>${stepper('numMin', 'Von ', [-1, 1])}${stepper('numMax', 'bis ', [-5, -1, 1, 5])}`;
  const pool = `<div class="set-row full"><h3>Kartenpool</h3><div class="seg">${VALUES.map(v => `<button type="button" class="pc ${D.pool.includes(v.k) ? 'sel' : ''}" data-pool="${v.k}">${v.k}</button>`).join('')}
    <button type="button" data-poolset="all">Alle</button><button type="button" data-poolset="none">Keine</button></div>`;
  const noRep = seg('noRepeat', [[true, 'Ohne Zurücklegen'], [false, 'Mit Zurücklegen']]);
  const m = D.mode;
  const specific = m === 'numbers' ? range + noRep + '</div>'
    : m === 'cards' ? pool + noRep + '</div>'
    : m === 'sequence' ? `<div class="set-row full"><h3>Reihenfolge mit</h3>${seg('seqType', [['numbers', 'Nummern'], ['cards', 'Kartenwerten']])}</div>` + (D.seqType === 'cards' ? pool + '</div>' : range + '</div>')
    : m === 'partner' || m === 'class' ? `<div class="set-row full"><h3>Countdown für die Beratung</h3>${seg('talk', [[0, 'Aus'], [30, '30 s'], [60, '60 s'], [90, '90 s'], [120, '2 min']])}</div>`
    : '<p class="set-row full set-note">Alle dürfen nachdenken und antworten. „Frage freigeben“ blendet groß „Jetzt antworten!“ ein.</p>';
  $('#setBody').innerHTML = `<div class="set-grid">
    <div class="set-row full"><h3>Benötigte richtige Antworten (3–50)</h3>${stepper('hits', '', [-5, -1, 1, 5])}${seg('hits', [6, 9, 12, 15, 20, 30].map(n => [n, n]))}</div>
    <div class="set-row"><h3>Zauber nach richtiger Antwort</h3>${seg('attack', [['random', 'Zufällig'], ['manual', 'Selbst wählen']])}</div>
    <div class="set-row"><h3>Zeitlimit</h3>${seg('limit', [[0, 'Aus'], [5, '5 min'], [10, '10'], [15, '15'], [20, '20'], [30, '30'], [45, '45']])}</div>
    <div class="set-row full"><h3>Antwortmodus</h3>${seg('mode', MODES)}</div>
    ${specific}</div>`;
}
function openSettings() { D = clone(S); renderSettings(); show('#setOv'); }
function applySettings() {
  D.pool = VALUES.map(v => v.k).filter(k => D.pool.includes(k));
  const limitChanged = D.limit !== S.limit;
  if (D.hits !== S.hits) { G.hits = Math.min(G.hits, D.hits); H = []; }
  S = D;
  if (limitChanged) { stopClock(); G.clock = S.limit ? S.limit * 60 : null; }
  const r = numRange(); G.nused = G.nused.filter(n => r.includes(n)); G.used = G.used.filter(k => S.pool.includes(k));
  if (G.num && !r.includes(G.num)) G.num = null;
  if (G.card && !S.pool.includes(G.card)) G.card = null;
  G.seq = Math.min(G.seq, seqList().length - 1);
  save(); render(); renderControls(); hide('#setOv');
}
$('#setBody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.k) D[d.k] = JSON.parse(d.v);
  else if (d.pool) D.pool = D.pool.includes(d.pool) ? D.pool.filter(x => x !== d.pool) : D.pool.concat(d.pool);
  else if (d.poolset) D.pool = d.poolset === 'all' ? VALUES.map(v => v.k) : [];
  else if (d.step) {
    const [k, n] = d.step.split(':');
    D[k] = k === 'hits' ? Math.max(3, Math.min(50, D[k] + +n)) : Math.max(1, Math.min(99, D[k] + +n));
    if (k === 'numMin') D.numMin = Math.min(D.numMin, D.numMax); if (k === 'numMax') D.numMax = Math.max(D.numMax, D.numMin);
  } else return;
  renderSettings();
});

/* ---------- Vollbild & Ereignisse ---------- */
function toggleFs() {
  const d = document, el = d.documentElement;
  if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
  else { const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el); if (r && r.catch) r.catch(() => toast('Vollbild nicht verfügbar')); }
}
$('#hitArea').addEventListener('click', e => { const b = e.target.closest('[data-atk]'); if (b) hit(b.dataset.atk || null); });
$('#callBtn').addEventListener('click', primary);
$('#pickBtn').addEventListener('click', openPicker);
$('#releaseBtn').addEventListener('click', () => { startClock(); callFx('JETZT<br>ANTWORTEN!'); });
$('#pickGrid').addEventListener('click', e => {
  const b = e.target.closest('[data-k]'); if (!b) return;
  if (S.mode === 'sequence') { G.seq = +b.dataset.i; openCard(b.dataset.k, false, S.seqType === 'cards' ? 'card' : 'num'); }
  else openCard(b.dataset.k, false, S.mode === 'numbers' ? 'num' : 'card');
});
$('#clearUsed').addEventListener('click', () => { if (S.mode === 'numbers') G.nused = []; else G.used = []; save(); renderChip(); openPicker(); });
$('#talk').addEventListener('click', () => stopTalk());
$('#undoBtn').addEventListener('click', undo);
$('#pauseBtn').addEventListener('click', () => setPause(!paused));
$('#resumeBtn').addEventListener('click', () => setPause(false));
$('#setBtn').addEventListener('click', openSettings);
$('#setApply').addEventListener('click', applySettings);
$('#fsBtn').addEventListener('click', toggleFs);
$('#newBtn').addEventListener('click', () => show('#confirmOv'));
$('#confirmYes').addEventListener('click', newGame);
$('#endNew').addEventListener('click', newGame);
$$('.overlay').forEach(o => o.addEventListener('click', e => {
  if (o.id === 'pauseOv') return;
  if (e.target.closest('[data-close]') || (e.target === o && o.id === 'cardOv')) { o.classList.remove('show'); if (o.id === 'cardOv') cardToken++; }
}));
document.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'p') return setPause(!paused);
  const open = $$('.overlay.show').pop();
  if (open) { if (k === 'escape' && open.id !== 'pauseOv') open.classList.remove('show'); return; }
  if (k === 'enter') hit(null);
  else if ('1234'.includes(k) && k.length === 1) hit(ATK[+k - 1].id);
  else if (k === ' ') { e.preventDefault(); primary(); }
  else if (k === 'backspace' || (k === 'z' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); undo(); }
  else if (k === 'f') toggleFs();
});
addEventListener('resize', fit);

/* ---------- Grafiken (optional): assets/arena.jpg und assets/dragon.png ---------- */
const bgImg = new Image();
bgImg.onload = () => { $('#bg').style.setProperty('--bgimg', `url(${bgImg.src})`); $('#bg').classList.add('img'); };
bgImg.src = 'assets/arena.jpg';
loadPoses();
if (reduced) document.body.classList.add('reduced');

/* ---------- Start ---------- */
if (G.hits > S.hits) G.hits = S.hits;
if (S.limit && (G.clock == null)) G.clock = S.limit * 60;
fit(); render(); renderControls(); idleLoop(); smokeLoop();
