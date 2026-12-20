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
const DEF = { hits: 12, attack: 'random', limit: 0, mode: 'free', numMin: 1, numMax: 30, pool: VALUES.map(v => v.k), noRepeat: true, seqType: 'numbers', talk: 60,
  difficulty: 'adventure', loseOn: false };
// Kampfzustand: Klassenschutz (0–100), Angriffsenergie (Runden), Verteidigungs-/Wiederherstellungsrunde, Bonus – alles gemeinsam, nie personenbezogen
const COMBAT = () => ({ shield: 100, charge: 0, defense: false, restore: false, streak: 0, bonus: false, superNext: false, ward: false, lost: false, stats: { spells: 0, blocked: 0, bonus: 0 } });
const NEWGAME = () => Object.assign({ hits: 0, clock: S.limit ? S.limit * 60 : null, elapsed: 0, used: [], nused: [], card: null, num: null, seq: -1 }, COMBAT());
const KEY = { set: 'tafelarena-boss-settings', game: 'tafelarena-boss-game' };
const load = (k, d) => { try { return Object.assign(clone(d), JSON.parse(localStorage.getItem(k)) || {}); } catch (e) { return clone(d); } };
let S = load(KEY.set, DEF);
let G = load(KEY.game, NEWGAME());
// Runden bis zum Gegenangriff und Schaden am Klassenschutz je Phase [–, P1, P2, P3]
const NEED = { adventure: [0, 4, 3, 2], challenge: [0, 3, 2, 2] }, DMG = { adventure: [0, 20, 25, 30], challenge: [0, 30, 35, 45] };
const combat = () => S.difficulty !== 'relaxed';
const need = () => (NEED[S.difficulty] || NEED.adventure)[phase()] || 2;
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
const PHASE = ['✓ Besiegt', 'Phase 1', 'Phase 2', 'Phase 3 · Finale'];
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
  // Klassenschutz & Angriffsenergie
  world.classList.toggle('relaxed', !combat());
  world.classList.toggle('defense', combat() && G.defense && p > 0);
  world.classList.toggle('restore', combat() && G.restore && p > 0);
  $('#shieldFill').style.width = G.shield + '%';
  $('#shieldLbl').textContent = G.shield + ' %';
  $('#classHud').classList.toggle('low', G.shield <= 30);
  $('#wardTag').hidden = !G.ward;
  const n = need();
  $('#chargeLbl').textContent = G.defense ? 'Angriff!' : '';
  $('#pips').innerHTML = Array.from({ length: n }, (_, i) => `<i${i < G.charge || G.defense ? ' class="on"' : ''}></i>`).join('');
  $('#classHud').classList.toggle('alarm', !!(G.defense && p));
  // Serie bis zum Bonus nur als drei Edelsteine; Superzauber als kleines Symbol
  // Serie (3 Edelsteine) + kompakter Bonus-Indikator (antippbar) – keine eigenen Buttons
  $('#streak').innerHTML = combat() && p ? `${G.bonus ? '<i class="on all"></i>'.repeat(3) : Array.from({ length: 3 }, (_, i) => `<i${i < G.streak ? ' class="on"' : ''}></i>`).join('')}` +
    (G.bonus ? '<span class="bonus-chip" data-bonus-open title="Bonuszauber einsetzen">★ Bonus</span>' : '') + (G.superNext ? '<b title="Superzauber aktiv">✦×2</b>' : '') : '';
  $('#pfill').style.width = (G.hits / S.hits * 100) + '%';
  renderHitArea(); updateMain();
  renderClock();
}
// Genau eine Hauptaktion unten in der Mitte – sie wechselt mit der Kampfsituation
// Genau eine Hauptaktion in der Mitte: Verteidigen · Schutz erneuern · Aufruf (Karte/Nummer/Beratung) · sonst „Zauber wirken“ (zufälliger Zauber)
// Das kleine Symbol links daneben: im Normalfall „selbst wählen“, in Verteidigung/Wiederherstellung der Aufruf für die Frage
function updateMain() {
  const b = $('#callBtn'), pk = $('#pickBtn'), def = combat() && G.defense && phase(), res = combat() && G.restore && phase(), free = S.mode === 'free';
  b.textContent = def ? '🛡 Verteidigen' : res ? '✨ Schutz erneuern' : free ? '✦ Zauber wirken' : callLabel();
  b.classList.toggle('danger', false); b.classList.toggle('defend', !!def); b.classList.toggle('heal', !!res);
  const pickable = ['numbers', 'cards', 'sequence'].includes(S.mode), cardish = S.mode === 'cards' || (S.mode === 'sequence' && S.seqType === 'cards');
  if (def || res) { pk.hidden = free; pk.innerHTML = cardish ? '🂠' : S.mode === 'partner' || S.mode === 'class' ? '⏳' : '#'; pk.title = 'Frage aufrufen'; }
  else { pk.hidden = !pickable; pk.innerHTML = cardish ? '🂠' : '#'; pk.title = 'Selbst wählen'; }
}
// Fantasy-Kreuz für „Ohne Treffer“: zwei gekreuzte, an den Enden ausgestellte Klingenformen mit Goldrand
const CROSS = '<svg viewBox="0 0 48 48"><g stroke="#F6DC8C" stroke-width="2.5" stroke-linejoin="round" fill="#A8452A">' +
  '<path d="M10 6 L24 18.5 L38 6 L42 10 L29.5 24 L42 38 L38 42 L24 29.5 L10 42 L6 38 L18.5 24 L6 10 Z"/></g><circle cx="24" cy="24" r="3.4" fill="#F6DC8C"/></svg>';
// Feuerstoß-Symbol für „Angriff trifft“ (ersetzt in der Verteidigungsrunde „Ohne Treffer“)
const BURST = '<svg viewBox="0 0 48 48"><path d="M24 4l4.5 11 11-5.5-5 11.5L46 26l-11.5 3.5 5 11L28 35l-4 10-4-10-11.5 5.5 5-11L2 26l11.5-5-5-11.5 11 5.5z" fill="#C8483C" stroke="#F6DC8C" stroke-width="2.2" stroke-linejoin="round"/><circle cx="24" cy="25" r="6" fill="#FFD27A"/></svg>';
function renderHitArea() {
  // Eine Aktionsgruppe aus fünf gleich großen Knöpfen: Feuer · Eis · Blitz · Magie · Ohne Treffer
  // In Verteidigung/Wiederherstellung sind die Zauber gesperrt; der fünfte Platz wird zu „Angriff trifft“.
  const def = combat() && G.defense && phase(), res = combat() && G.restore && phase(), off = def || res ? ' disabled' : '';
  const act = (a, emblem, lbl, dis = '') => `<button class="btn spell ${a}" data-act="${a}" type="button"${dis}><span class="emblem">${emblem}</span>${lbl}</button>`;
  const spells = ATK.map(a => `<button class="btn spell atk ${a.id}" data-atk="${a.id}" type="button"${off}><span class="emblem"><img src="assets/fx/icon-${a.id}.webp" alt="" onerror="this.remove()">${a.icon}</span>${a.name}</button>`).join('');
  const fifth = !combat() ? '' : def ? act('strike', BURST, 'Angriff trifft') : act('miss', CROSS, 'Ohne Treffer', res ? ' disabled' : '');
  const h = `<div class="group">${spells}${fifth}</div>`;
  const area = $('#hitArea'); if (area.dataset.h !== h) { area.innerHTML = h; area.dataset.h = h; }
}
function renderControls() {
  const m = S.mode, seqCards = S.seqType === 'cards';
  $('#modeLbl').textContent = MODES.find(x => x[0] === m)[1];
  const pickable = ['numbers', 'cards', 'sequence'].includes(m);
  stage.classList.toggle('no-pick', !pickable);
  $('#pickBtn').innerHTML = (m === 'cards' || (m === 'sequence' && seqCards)) ? '🂠<small>Karte wählen</small>' : '#<small>Nr. wählen</small>';
  updateMain();
  renderHitArea(); renderChip();
}
const callLabel = () => ({ free: 'Frage freigeben', numbers: 'Nummer ziehen', cards: 'Karte ziehen', sequence: S.seqType === 'cards' ? 'Nächste Karte' : 'Nächste Nummer',
  partner: 'Beratung starten', class: 'Beratung starten' }[S.mode]);
function renderChip() { // nur eine kurze Zeile unter der Hauptaktion
  const m = S.mode, c = $('#chip');
  if (m === 'free') c.innerHTML = '';
  else if (m === 'partner' || m === 'class') c.innerHTML = (m === 'partner' ? 'Zu zweit' : 'Ganze Klasse') + (S.talk ? ` · ${S.talk} s` : '');
  else if (m === 'sequence') {
    const list = seqList(), cur = list[G.seq];
    c.innerHTML = cur ? `<span class="cv">${cur}</span> → ${list[(G.seq + 1) % list.length]}` : `ab ${list[0]}`;
  } else {
    const num = m === 'numbers', all = num ? numRange() : S.pool, used = num ? G.nused : G.used, cur = num ? G.num : G.card;
    const left = all.filter(k => !used.includes(k)).length;
    c.innerHTML = (cur ? `<span class="cv">${cur}</span>` : '') + (S.noRepeat ? `noch ${left}` : `${all.length} im Pool`);
  }
}
function mainAction() { // die eine Hauptaktion in der Mitte
  if (paused) return;
  if (combat() && G.defense && phase()) return defend();         // richtige Antwort in der Verteidigungsrunde
  if (combat() && G.restore && phase()) return restoreShield();  // richtige Antwort in der Wiederherstellungsrunde
  if (S.mode === 'free') return hit(null);                       // zufälliger Zauber = richtige Antwort
  primary();                                                     // Karte/Nummer/Beratung aufrufen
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
// Austauschbare Effektgrafiken (boss/assets/fx/). Fehlen sie, zeichnen CSS-Verläufe die Effekte.
const FX = { fire: 'proj-fire.webp', ice: 'proj-ice.webp', bolt: 'proj-bolt.webp', magic: 'proj-magic.webp',
  hitFire: 'impact-fire.webp', hitIce: 'impact-ice.webp', hitBolt: 'impact-bolt.webp', hitMagic: 'impact-magic.webp', dragonFire: 'dragon-fire.webp', classShield: 'class-shield.webp' };
const ART = {};
for (const [k, f] of Object.entries(FX)) { const im = new Image(); im.onload = () => { ART[k] = im.src; if (k === 'classShield') $('#cshield').classList.add('art'), $('#cshield').style.backgroundImage = `url(${im.src})`; }; im.src = 'assets/fx/' + f; }
const skin = (el, key) => { if (ART[key]) { el.style.background = `url(${ART[key]}) center/contain no-repeat`; el.classList.add('art'); } return el; };
function impact(key, color, k) {
  const e = skin(part('impact', T.x, T.y), key); e.style.setProperty('--c', color);
  e.animate([{ transform: 'translate(-50%,-50%) scale(.25)', opacity: 1 }, { transform: `translate(-50%,-50%) scale(${1.5 * k})`, opacity: 0 }], { duration: 700, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
}
// Jeder Zauber liefert die Zeit bis zum Einschlag (ms). k = Verstärkung im Finale bzw. beim Superzauber.
const SPELLS = {
  fire(k) { // glühender Feuerball mit Feuerspur, magische Explosion
    travel(skin(part('fireball', O.x, O.y), 'fire'), O, T, 620);
    for (let i = 1; i < 14; i++) setTimeout(() => { const p = lerp(O, T, i / 14), e = part('ember', p.x + rnd(-16, 16), p.y);
      e.animate([{ opacity: 1 }, { opacity: 0, transform: `translateY(${rnd(20, 60)}px) scale(.3)` }], { duration: 650, fill: 'forwards' }); }, i * 42);
    setTimeout(() => { impact('hitFire', '#F59A3D', k); burst('ember', T.x, T.y, 22 * k, 200 * k, 800); ring(T.x, T.y, '#F59A3D', 7 * k); }, 620);
    return 620;
  },
  ice(k) { // Eisgeschosse, Kristallsplitter, kurzer Frost
    for (let i = 0; i < 5; i++) setTimeout(() => { const f = { x: O.x + (i - 2) * 190, y: O.y }; travel(skin(part('crystal', f.x, f.y), 'ice'), f, T, 520, null, rnd(-30, 30)); }, i * 60);
    setTimeout(() => {
      impact('hitIce', '#AFCBFF', k); burst('flake', T.x, T.y, 14 * k, 220 * k, 950, '✻'); burst('shard', T.x, T.y, 8 * k, 160 * k, 700);
      const d = $('#dragon'); d.classList.add('frost'); setTimeout(() => d.classList.remove('frost'), 1000);
    }, 650);
    return 650;
  },
  bolt(k) { // magische Aufladung bei der Klasse, Entladung zum Drachen, Funken
    const c = skin(part('orb boltcharge', O.x, O.y - 70), 'bolt');
    c.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: .7 }, { transform: 'scale(.6)', opacity: 0 }], { duration: 420, fill: 'forwards' });
    const s0 = { x: O.x, y: O.y - 70 }; let pts = `${s0.x},${s0.y}`;
    for (let i = 1; i < 7; i++) { const p = lerp(s0, T, i / 7); pts += ` ${(p.x + rnd(-50, 50)) | 0},${p.y | 0}`; }
    pts += ` ${T.x},${T.y}`;
    setTimeout(() => {
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'bolt'); s.setAttribute('viewBox', '0 0 1864 748');
      s.innerHTML = `<polyline points="${pts}" fill="none" stroke="#FFE27A" stroke-width="${22 * k}" stroke-linejoin="round" opacity=".5"/><polyline points="${pts}" fill="none" stroke="#fff" stroke-width="${7 * k}" stroke-linejoin="round"/>`;
      fx.appendChild(s); setTimeout(() => s.remove(), 650);
      s.animate([{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: .6, offset: .4 }, { opacity: 1, offset: .55 }, { opacity: 0 }], { duration: 600, fill: 'forwards' });
    }, 380);
    setTimeout(() => { impact('hitBolt', '#F2C14E', k); burst('spark gold', T.x, T.y, 18 * k, 190 * k, 750, '✦'); }, 520);
    return 520;
  },
  magic(k) { // violette Energiekugel, Lichtpartikel, Druckwelle
    travel(skin(part('orb', O.x, O.y), 'magic'), O, T, 720, { x: O.x - 420, y: 470 });
    for (let i = 1; i < 10; i++) setTimeout(() => { const e = part('spark', O.x - 420 * Math.sin(i / 10 * Math.PI) + rnd(-20, 20), O.y + (T.y - O.y) * i / 10, '✦');
      e.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.2)' }], { duration: 700, fill: 'forwards' }); }, i * 70);
    setTimeout(() => { impact('hitMagic', '#7B61FF', k); burst('spark', T.x, T.y, 22 * k, 240 * k, 900, '✦'); ring(T.x, T.y, '#7B61FF', 7 * k); setTimeout(() => ring(T.x, T.y, '#C7B8FF', 10 * k), 140); }, 720);
    return 720;
  }
};
const CHEERS = ['TREFFER!', 'VOLLTREFFER!', 'STARK!', 'SUPER!', 'WEITER SO!'];
/* ---------- Drache: Posen, Atmen, Idle-Verhalten, Rauch ---------- */
// Optionale Posen in boss/assets/. Fehlt eine Datei, bleibt die Grundhaltung (bzw. der Platzhalter) sichtbar.
const POSES = { base: 'dragon.webp', up: 'dragon-wings-up.webp', down: 'dragon-wings-down.webp', roar: 'dragon-roar.webp', hit: 'dragon-hit.webp', defeated: 'dragon-defeated.webp' };
const have = {}, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let curPose = 'base', poseTok = 0;
const NOSE = { x: 932, y: 10 + 680 * .165 }; // Nüstern in Weltkoordinaten (ca. 16,5 % von oben in dragon.webp)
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
const RIG = { wl: ['dragon-wing-left.webp', '41.25% 39.3%'], wr: ['dragon-wing-right.webp', '59.64% 38.57%'], body: ['dragon-body.webp'],
  head: ['dragon-head.webp', '50.54% 33.2%'], jaw: ['dragon-jaw.webp'] }; // Kopf dreht um den Halsansatz (566 | 372 px)
const LIDS = { lid: 'dragon-eyelids.webp', lidh: 'dragon-eyelids-half.webp' }; // optional: Blinzeln
let rig = null, rigAnims = [];
function loadRig() {
  const parts = Object.entries(RIG), loaded = {}, lids = {};
  const addLids = () => { const h = rigLayer('head'); if (!h) return;
    for (const [k, src] of Object.entries(lids)) if (!h.querySelector('.f-' + k)) h.insertAdjacentHTML('beforeend', `<img class="f-${k}" src="${src}" alt="" style="opacity:0">`); };
  for (const [k, f] of Object.entries(LIDS)) { const im = new Image(); im.onload = () => { lids[k] = im.src; addLids(); }; im.src = 'assets/' + f; }
  parts.forEach(([k, [f]]) => {
    const im = new Image();
    im.onload = () => {
      loaded[k] = im.src;
      if (Object.keys(loaded).length < parts.length) return;
      rig = document.createElement('div'); rig.className = 'pose rig'; rig.dataset.pose = 'base';
      // Verschachtelt, damit sich Bewegungen überlagern statt sich zu überschreiben:
      // .r-all (Gewichtsverlagerung) › Flügel (Atem › Flügelschlag) + .r-core (Atmen) › Körper + .r-head (Kopf/Hals) › Kopf, Kiefer (Atem › Maul), Lider
      const lay = (n, o, inner) => `<div class="r-${n}"${o ? ` style="transform-origin:${o}"` : ''}>${inner || `<img class="f-${n}" src="${loaded[n]}" alt=""${o ? ` style="transform-origin:${o}"` : ''}>`}</div>`;
      rig.innerHTML = `<div class="r-all">${lay('wl', RIG.wl[1])}${lay('wr', RIG.wr[1])}<div class="r-core"><img class="f-body" src="${loaded.body}" alt="">` +
        `<div class="r-head" style="transform-origin:${RIG.head[1]}"><img class="f-head" src="${loaded.head}" alt="">${lay('jaw')}</div></div></div>`;
      setTimeout(addLids);
      const flat = $('#dragonBody .pose[data-pose="base"]'); if (flat) flat.dataset.pose = 'base-flat';
      $('#dragonBody').appendChild(rig); $('#dragon').classList.add('has-rig'); // Filter nur auf Einzelebenen, nie auf dem Ebenen-Container (sonst verschwinden bewegte Ebenen, v. a. Safari/iPad)
      const ph = $('#dragonPh'); if (ph) ph.remove();
      have.base = true; setPose(curPose);
    };
    im.src = 'assets/' + f;
  });
}
const rigPart = n => rig && rig.querySelector('.f-' + n);  // Einzelbewegung (Flügelschlag, Maul)
const rigLayer = n => rig && rig.querySelector('.r-' + n); // Grundbewegung (Atmen, Wiegen)
function rigAnim(n, frames, ms) { // weiche Bewegung eines Körperteils (Web Animations API, kein Dauerloop)
  const el = rigPart(n); if (!el) return;
  const a = el.animate(frames, { duration: ms, easing: 'ease-in-out' }); rigAnims.push(a);
  a.onfinish = a.oncancel = () => { rigAnims = rigAnims.filter(x => x !== a); };
}
const stopRig = () => rigAnims.slice().forEach(a => a.cancel());
const still = () => paused || document.hidden;
const canIdle = () => !busy && !still() && phase() > 0 && !G.defense && !$('.overlay.show');
function poseSeq(steps) { // [[pose, ms], …] – wird abgebrochen, sobald eine neue Reaktion beginnt
  const tok = ++poseTok; let t = 0;
  steps.forEach(([p, ms]) => { setTimeout(() => { if (tok === poseTok) setPose(p); }, t); t += ms; });
  return tok;
}
// Flügel: ganzer Schlag oder nur kurzes Anheben, Haltezeiten leicht zufällig – kein mechanischer Takt
// Flügel: mit Ebenen flüssig gedreht (Amplitude/Tempo leicht zufällig), sonst Wechsel der Flügel-Posen
function wings(full) {
  if (rig && curPose === 'base') {
    if (rigPart('wl').getAnimations().length) return; // kein Überlagern zweier Flügelbewegungen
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
    if (jawBusy || rigPart('wl').getAnimations().length) return;
    jawBusy = true; setTimeout(() => { jawBusy = false; }, 2200);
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
      // Mit Ebenen-Drache übernehmen die Lebens-Takte Flügel, Maul und Rauch – hier nur noch gelegentliche große Drohgebärden
      const p = phase(), pool = (rig ? [['roar', p === 3 ? 3 : 1.5], ['rest', 3]] : [['wings', 4], ['lift', 3], ['roar', p === 3 ? 3 : 1.5], ['smoke', p >= 2 ? 2 : 0], ['rest', 2]]).filter(a => a[0] !== lastIdle && a[1]);
      let r = Math.random() * pool.reduce((s, a) => s + a[1], 0), act = pool[0][0];
      for (const [a, w] of pool) { if ((r -= w) <= 0) { act = a; break; } }
      lastIdle = act;
      if (act === 'wings') wings(true); else if (act === 'lift') wings(false); else if (act === 'roar') roar(); else if (act === 'smoke') smoke(2);
    }
    idleLoop();
  }, [0, rnd(5500, 13000), rnd(4500, 10000), rnd(3500, 8000)][phase()] || 8000); // ab Phase 2 lebhafter
}
function smokeLoop() { setTimeout(() => { if (canIdle() && phase() >= 2 && !rig) smoke(Math.random() < .5 ? 1 : 2); smokeLoop(); }, rnd(3000, 5500)); }

/* ---------- Lebendige Grundanimation des Ebenen-Drachen ----------
   Mehrere unabhängige Takte mit leicht zufälliger Dauer/Stärke laufen gleichzeitig und überlappen:
   Atmen (permanent), Gewichtsverlagerung, Flügel, Maul, Rauch. Ab Phase 2/3 etwas kräftiger und häufiger. */
const amp = () => [1, 1, 1.2, 1.4][phase()] || 1;
const alive = () => rig && !reduced && phase() > 0;
const ease = 'cubic-bezier(.45,0,.55,1)';
function lifeAnim(el, frames, ms) { if (el) el.animate(frames, { duration: ms, easing: ease }); }
function breatheLoop() { // permanent: Brustkorb hebt sich minimal (nur Körper, Füße fix), Flügel und Kiefer schwingen mit
  const ms = rnd(3400, 4600) / (phase() === 3 ? 1.2 : 1);
  if (alive() && !still()) {
    const k = amp() * rnd(.85, 1.15), wing = rnd(1.2, 1.8) * k;
    lifeAnim(rigLayer('core'), [{ transform: 'none' }, { transform: `scaleY(${1 + .007 * k})`, offset: .42 }, { transform: 'none' }], ms);
    lifeAnim(rigLayer('wl'), [{ transform: 'none' }, { transform: `rotate(${wing}deg)`, offset: .42 }, { transform: 'none' }], ms);
    lifeAnim(rigLayer('wr'), [{ transform: 'none' }, { transform: `rotate(${-wing}deg)`, offset: .45 }, { transform: 'none' }], ms * rnd(.98, 1.02));
    lifeAnim(rigLayer('jaw'), [{ transform: 'none' }, { transform: `translateY(${.18 * k}%)`, offset: .5 }, { transform: 'none' }], ms);
  }
  setTimeout(breatheLoop, ms); // nahtlos: der nächste Atemzug beginnt, wenn der vorige endet
}
function swayLoop() { // langsame Gewichtsverlagerung um die Fußlinie (wirkt wie leichte Kopf-/Halsbewegung)
  const ms = rnd(6500, 9500);
  if (alive() && !still()) { const a = rnd(.35, .6) * amp() * (Math.random() < .5 ? -1 : 1);
    lifeAnim(rigLayer('all'), [{ transform: 'none' }, { transform: `rotate(${a}deg)`, offset: .3 }, { transform: `rotate(${-a * .6}deg)`, offset: .72 }, { transform: 'none' }], ms); }
  setTimeout(swayLoop, ms * rnd(.85, 1)); // nächste Bewegung beginnt teils schon vor dem Ende der vorigen
}
let jawBusy = false;
function jawMove() { // Maul gelegentlich öffnen und schließen, oft mit Rauch
  if (jawBusy || !rigPart('jaw')) return;
  jawBusy = true;
  const ms = rnd(1200, 2000), open = rnd(.6, 1.2) * amp();
  rigPart('jaw').animate([{ transform: 'none' }, { transform: `translateY(${open}%)`, offset: .3 }, { transform: `translateY(${open * .8}%)`, offset: .7 }, { transform: 'none' }], { duration: ms, easing: ease })
    .onfinish = () => { jawBusy = false; };
  if (Math.random() < .6) setTimeout(() => smoke(2), ms * .3);
}
function lifeLoop(fn, min, max) { // eigener, leicht variierender Takt je Bewegung
  const run = () => { if (alive() && !still() && curPose === 'base' && !busy) fn(); setTimeout(run, rnd(min, max) / (phase() === 3 ? 1.3 : phase() === 2 ? 1.12 : 1)); };
  setTimeout(run, rnd(800, 2500));
}
function headLoop() { // Kopf und Hals neigen/wenden sich langsam, mit kurzen Haltepunkten – wachsam, nie hektisch
  const ms = rnd(2600, 4800);
  if (alive() && !still() && curPose === 'base') {
    const k = amp(), a = rnd(-3.2, 3.2) * k, b = rnd(-1.6, 1.6) * k;
    lifeAnim(rigLayer('head'), [{ transform: 'none' }, { transform: `rotate(${a}deg)`, offset: .35 }, { transform: `rotate(${a * .8}deg)`, offset: .6 }, { transform: `rotate(${b}deg)`, offset: .85 }, { transform: 'none' }], ms);
  }
  setTimeout(headLoop, ms + rnd(150, 1600)); // nie zwei Kopfbewegungen übereinander
}
function blink() { // halb → ganz → halb geschlossen, gelegentlich doppelt
  const full = rigPart('lid'), half = rigPart('lidh'); if (!full) return;
  const once = delay => {
    if (half) half.animate([{ opacity: 0 }, { opacity: 1, offset: .28 }, { opacity: 0, offset: .29 }, { opacity: 0, offset: .71 }, { opacity: 1, offset: .72 }, { opacity: 0 }], { duration: 240, delay });
    full.animate([{ opacity: 0 }, { opacity: 0, offset: half ? .29 : 0 }, { opacity: 1, offset: half ? .3 : .2 }, { opacity: 1, offset: half ? .7 : .8 }, { opacity: 0, offset: half ? .71 : 1 }, { opacity: 0 }], { duration: 240, delay });
  };
  once(0); if (Math.random() < .2) once(360);
}
function startLife() {
  breatheLoop(); swayLoop(); headLoop();
  lifeLoop(blink, 2500, 7000);                               // Blinzeln
  lifeLoop(() => wings(Math.random() < .55), 3800, 8000);   // Flügel regelmäßig, mal ganzer Schlag, mal Anheben
  lifeLoop(jawMove, 5500, 11000);                            // Maul
  lifeLoop(() => smoke(Math.random() < .5 ? 1 : 2), 2600, 6000); // Rauch aus den Nüstern
}
// Pause / verdeckter Tab: laufende Animationen in der Spielwelt anhalten und danach fortsetzen
let frozen = [];
function freeze(on) {
  if (on) { frozen = document.getAnimations().filter(a => a.playState === 'running' && a.effect && world.contains(a.effect.target)); frozen.forEach(a => a.pause()); }
  else { frozen.forEach(a => a.playState === 'paused' && a.play()); frozen = []; }
}
document.addEventListener('visibilitychange', () => { world.classList.toggle('still', still()); freeze(still()); });

function shatter() {
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * Math.PI * 2, x = 932 + Math.cos(a) * 370, y = 350 + Math.sin(a) * 370, e = part('shard', x, y);
    e.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * rnd(120, 260)}px,${Math.sin(a) * rnd(120, 260) + 80}px) rotate(${rnd(-300, 300)}deg) scale(.5)`, opacity: 0 }],
      { duration: rnd(800, 1200), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
  }
  burst('flake', 932, 350, 22, 420, 1000, '✻');
}
function banner(title, sub) { $('#bannerTitle').textContent = title; $('#bannerSub').textContent = sub; restart($('#banner'), 'show'); }

/* ---------- Rundenbasiertes Kampfsystem ---------- */
// Jede Aktion legt vorher einen vollständigen Schnappschuss des Kampfzustands ab → „Zurück“ stellt alles exakt wieder her
const SNAP = ['hits', 'shield', 'charge', 'defense', 'restore', 'streak', 'bonus', 'superNext', 'ward', 'lost', 'stats'];
function snap() { const s = {}; SNAP.forEach(k => s[k] = clone(G[k])); H.push(s); if (H.length > 300) H.shift(); }
const lock = ms => { busy = true; stage.classList.add('busy'); setTimeout(() => { busy = false; stage.classList.remove('busy'); render(); }, ms); };
const blocked = () => busy || paused || phase() === 0 || $('.overlay.show');
function popText(txt, x = T.x, y = T.y - 170) {
  const p = part('pop', x + rnd(-120, 120), y, txt);
  p.animate([{ opacity: 0, transform: 'translate(-50%,-30%) scale(.6)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1.05)', offset: .25 }, { opacity: 0, transform: 'translate(-50%,-110%) scale(1)' }],
    { duration: 1400, easing: 'ease-out', fill: 'forwards' });
}
// Eine normale Fragerunde endet genau einmal: mit Treffer oder mit „Runde ohne Treffer“. Neue Aufrufe innerhalb der Runde zählen nicht.
function endRound(success) {
  if (!combat() || phase() === 0) return 0;
  if (success) { if (!G.bonus && ++G.streak >= 3) { G.bonus = true; G.streak = 0; setTimeout(() => banner('BONUSZAUBER!', 'Drei Runden in Folge'), 300); } }
  else G.streak = 0;
  G.charge++;
  if (G.charge >= need()) { G.defense = true; return 1; }
  return 0;
}
function noHit() { // Runde beendet, niemand wird bestraft – nur die Angriffsenergie des Drachen steigt
  if (blocked() || !combat() || G.defense || G.restore) return;
  snap(); startClock();
  const att = endRound(false); save(); render();
  if (att) announce(); else popText('Nächste Runde', T.x, 560);
}
function announce() { // Drache kündigt den Gegenangriff an: Energie sammelt sich am Maul
  lock(1600);
  setTimeout(() => roar('roar', 1500), 100);
  banner('DRACHENANGRIFF!', 'Verteidigungsfrage');
  render();
}
function defend() { // richtige Antwort in der Verteidigungsrunde
  if (blocked() || !G.defense) return;
  snap(); G.defense = false; G.charge = 0; G.stats.blocked++; save();
  lock(2300); breath(true, () => { popText('ABGEWEHRT!', T.x, 520); render(); });
}
function strike() { // Lehrkraft löst den Angriff aus
  if (blocked() || !G.defense) return;
  snap(); G.defense = false; G.charge = 0;
  const ward = G.ward;
  if (ward) { G.ward = false; G.stats.blocked++; }
  else G.shield = Math.max(0, G.shield - (DMG[S.difficulty] || DMG.adventure)[phase()]);
  save(); lock(2400);
  breath(ward, () => {
    if (ward) popText('ABGEWEHRT!', T.x, 520);
    else { restart($('#classHud'), 'hurt'); popText('KLASSENSCHUTZ GETROFFEN!', T.x, 520); if (G.shield === 0) shieldBroken(); }
    render();
  });
}
function shieldBroken() {
  if (S.difficulty === 'challenge' && S.loseOn) { G.lost = true; save(); return setTimeout(lostScreen, 700); }
  G.restore = true; save();
  banner('SCHUTZ ERSCHÖPFT!', 'Gemeinsam erneuern');
}
function restoreShield() {
  if (blocked() || !G.restore) return;
  snap(); G.restore = false; G.shield = 50; save(); lock(1400);
  healFx(); popText('SCHUTZ ERNEUERT!', T.x, 560); render();
}
function useBonus(kind) {
  if (!G.bonus || busy) return;
  snap(); G.bonus = false; G.stats.bonus++;
  if (kind === 'super') { G.superNext = true; callFx('SUPER-<br>ZAUBER!'); }
  else if (kind === 'heal') { G.shield = Math.min(100, G.shield + 30); healFx(); callFx('HEIL-<br>ZAUBER!'); }
  else { G.ward = true; callFx('MAGISCHER<br>SCHUTZ!'); }
  save(); hide('#bonusOv'); render();
}
function healFx() {
  const r = toStage($('#classHud'));
  burst('spark heal', r.x + r.w / 2, r.y + r.h / 2, 18, 160, 900, '✚');
  restart($('#classHud'), 'healed');
}
const toStage = el => { const a = el.getBoundingClientRect(), w = world.getBoundingClientRect(); return { x: (a.left - w.left) / SC, y: (a.top - w.top) / SC, w: a.width / SC, h: a.height / SC }; };
// Feueratem: Energie am Maul → Maul öffnet sich → Flammen kommen perspektivisch auf die Klasse zu → abgewehrt (Schild) oder Treffer (warme Hitzewelle)
function breath(block, done) {
  const p = phase(), k = [0, .8, 1, 1.25][p] || 1;
  stopRig(); poseSeq([['roar', 1500], ['base', 0]]);
  const orb = $('#chargeOrb'); restart(orb, 'flare');
  setTimeout(() => {
    const f = part('breath', NOSE.x, noseY() + 20);
    if (ART.dragonFire) f.style.background = `url(${ART.dragonFire}) center/contain no-repeat`;
    const end = block ? { y: 520, s: 3.2 * k } : { y: 700, s: 8 * k };
    f.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: .2 }, { opacity: 1, offset: .25 }, { transform: `translate(-50%,calc(-50% + ${end.y - NOSE.y}px)) scale(${end.s})`, opacity: block ? .95 : .85 }],
      { duration: block ? 520 : 650, easing: 'cubic-bezier(.4,0,.8,.6)', fill: 'forwards' });
    for (let i = 0; i < 12 * k; i++) setTimeout(() => { const e = part('ember', NOSE.x + rnd(-60, 60) * i / 6, noseY() + 40 + i * 30);
      e.animate([{ opacity: 1 }, { opacity: 0, transform: `translate(${rnd(-80, 80)}px,${rnd(60, 160)}px) scale(.4)` }], { duration: 700, fill: 'forwards' }); }, i * 35);
    if (block) setTimeout(() => {
      const sh = $('#cshield'); restart(sh, 'up');
      f.animate([{ opacity: .95 }, { opacity: 0, transform: `translate(-50%,calc(-50% + ${end.y - NOSE.y - 40}px)) scale(${end.s * 1.25},${end.s * .55})` }], { duration: 450, fill: 'forwards' });
      [-1, 1].forEach(s => { for (let i = 0; i < 10; i++) { const e = part('ember', 932, 520);
        e.animate([{ opacity: 1 }, { opacity: 0, transform: `translate(${s * rnd(200, 520)}px,${rnd(-160, 40)}px) scale(.4)` }], { duration: rnd(600, 900), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }); } });
      ring(932, 520, '#5FD3A8', 9);
    }, 480);
    else setTimeout(() => { restart($('#heat'), 'on'); restart(world, 'shake'); }, 520);
  }, 650);
  setTimeout(done, block ? 1900 : 2000);
}

/* ---------- Treffer ---------- */
function hit(type) {
  if (blocked() || (combat() && (G.defense || G.restore))) return;
  if (!type) { const ids = ATK.map(a => a.id).filter(a => a !== lastAtk); type = ids[Math.random() * ids.length | 0]; }
  lastAtk = type; busy = true; stage.classList.add('busy'); startClock();
  const before = phase(); snap();
  const dmg = G.superNext ? 2 : 1; G.superNext = false;
  G.hits = Math.min(S.hits, G.hits + dmg); G.stats.spells++;
  const attack = phase() > 0 && endRound(true); save();
  const k = (before === 3 ? 1.6 : 1) * (dmg > 1 ? 1.5 : 1), delay = SPELLS[type](k);
  if (dmg > 1) setTimeout(() => popText('Superzauber!', T.x, T.y - 230), delay);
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
      setTimeout(() => after === 2 ? banner('PHASE 2', 'Der Schild ist gebrochen') : banner('PHASE 3', 'Das große Finale'), 450);
      wait = 2600;
    }
    setTimeout(() => {
      busy = false; stage.classList.remove('busy'); render();
      if (attack && phase()) announce();
      if (S.limit && G.clock <= 0 && phase()) timeUp();
    }, wait);
  }, delay);
}
function victory() { // respektvoll: Kopf gesenkt, Flügel angelegt, Aura löst sich, goldene Partikel füllen die Arena
  stopClock();
  for (let i = 0; i < 60; i++) setTimeout(() => {
    const e = part('spark gold', rnd(60, 1800), rnd(380, 740), '✦');
    e.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, offset: .3 }, { opacity: 0, transform: `translate(${rnd(-40, 40)}px,-${rnd(160, 320)}px) scale(1.1)` }], { duration: 2400, easing: 'ease-out', fill: 'forwards' });
  }, i * 35);
  setTimeout(() => {
    const s = G.stats;
    $('#endOv .end-box').classList.add('fantasy');
    $('#endOv .trophy').style.display = '';
    $('#endTitle').textContent = 'GEMEINSAM GESCHAFFT!';
    $('#endSub').textContent = 'Ihr habt die Prüfung des Drachen bestanden.';
    $('#endStats').innerHTML = `<span><b>${s.spells}</b> erfolgreiche Zauber</span>` + (combat() ? `<span><b>${s.blocked}</b> abgewehrte Angriffe</span>${s.bonus ? `<span><b>${s.bonus}</b> Bonuszauber</span>` : ''}` : '');
    $('#endClose').textContent = 'Schließen';
    show('#endOv'); confetti(200);
  }, 1700);
}
function lostScreen() { // ohne Verliereranimation: freundlich, mit Fortsetzung
  $('#endOv .end-box').classList.add('fantasy');
  $('#endOv .trophy').style.display = 'none';
  $('#endTitle').textContent = 'Der Drache war diesmal stärker';
  $('#endSub').textContent = 'Ihr habt tapfer gekämpft. Kämpft weiter oder stellt euch einer neuen Herausforderung!';
  $('#endStats').innerHTML = `<span><b>${G.stats.spells}</b> erfolgreiche Zauber</span><span><b>${G.stats.blocked}</b> abgewehrte Angriffe</span>`;
  $('#endClose').textContent = 'Weiterkämpfen';
  show('#endOv');
}
function continueFight() { if (!G.lost) return; snap(); G.lost = false; G.shield = 50; save(); healFx(); render(); }
function undo() {
  if (busy) return;
  if (!H.length) return toast('Nichts zum Rückgängigmachen');
  Object.assign(G, H.pop()); save();
  poseTok++; stopRig(); setPose('base'); $('#heat').classList.remove('on');
  render(); hide('#endOv'); hide('#bonusOv');
  if (S.limit && G.clock > 0 && !running && G.elapsed > 0) startClock();
  toast('Letzte Aktion zurückgenommen');
}
function newGame() {
  stopClock(); G = NEWGAME(); H = []; busy = false; stage.classList.remove('busy'); fx.innerHTML = ''; stopTalk(true);
  $$('.overlay').forEach(o => o.classList.remove('show'));
  save(); render(); renderChip();
  banner('DER DRACHE ERSCHEINT!', 'Jede richtige Antwort zählt');
}
function setPause(on) {
  paused = on; $('#pauseBtn').classList.toggle('on', on); world.classList.toggle('still', still()); freeze(still());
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
  if (m === 'free') return; // Freie Klassenrunde: Fragen werden mündlich gestellt, keine Freigabe nötig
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
    <div class="set-row full"><h3>Schwierigkeit</h3>${seg('difficulty', [['relaxed', 'Entspannt'], ['adventure', 'Abenteuer'], ['challenge', 'Herausforderung']])}
      ${D.difficulty === 'challenge' ? seg('loseOn', [[false, 'Ohne Spielverlust'], [true, 'Spielverlust möglich']]) : ''}
      <p class="set-note">${{ relaxed: 'Keine Drachenangriffe – nur richtige Antworten und Zauber.',
        adventure: 'Der Drache greift nach einigen Runden an (Phase 1: 4, Phase 2: 3, Phase 3: 2). Verteidigungsfragen, Klassenschutz, Bonuszauber. Kein Spielverlust.',
        challenge: 'Häufigere und stärkere Angriffe (3 / 2 / 2 Runden). Optional endet das Spiel, wenn der Klassenschutz aufgebraucht ist.' }[D.difficulty]}</p></div>
    <div class="set-row"><h3>Zeitlimit</h3>${seg('limit', [[0, 'Aus'], [5, '5 min'], [10, '10'], [15, '15'], [20, '20'], [30, '30'], [45, '45']])}</div>
    <div class="set-row full"><h3>Antwortmodus</h3>${seg('mode', MODES)}</div>
    ${specific}</div>`;
}
function openSettings() { D = clone(S); renderSettings(); show('#setOv'); }
function applySettings() {
  D.pool = VALUES.map(v => v.k).filter(k => D.pool.includes(k));
  const limitChanged = D.limit !== S.limit;
  if (D.hits !== S.hits) { G.hits = Math.min(G.hits, D.hits); H = []; }
  if (D.difficulty !== S.difficulty) { Object.assign(G, COMBAT(), { stats: G.stats }); H = []; } // Kampfwerte frisch, Erfolge bleiben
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
$('#hitArea').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('atk' in b.dataset) return hit(b.dataset.atk || null);
  ({ miss: noHit, defend, strike, restore: restoreShield, bonus: () => !busy && show('#bonusOv') })[b.dataset.act]?.();
});
$('#bonusOv').addEventListener('click', e => { const b = e.target.closest('[data-bonus]'); if (b) useBonus(b.dataset.bonus); });
$('#endClose').addEventListener('click', continueFight);
$('#callBtn').addEventListener('click', mainAction);
$('#pickBtn').addEventListener('click', () => (combat() && (G.defense || G.restore) && phase()) ? primary() : openPicker());
$('#streak').addEventListener('click', e => { if (e.target.closest('[data-bonus-open]') && !busy) show('#bonusOv'); });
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
  if (k === 'enter') G.restore ? restoreShield() : G.defense ? defend() : hit(null);
  else if ('1234'.includes(k) && k.length === 1) hit(ATK[+k - 1].id);
  else if (k === ' ') { e.preventDefault(); primary(); }
  else if (k === 'backspace' || (k === 'z' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); undo(); }
  else if (k === 'f') toggleFs();
});
addEventListener('resize', fit);

/* ---------- Grafiken (optional): assets/arena.webp und assets/dragon.webp ---------- */
const bgImg = new Image();
bgImg.onload = () => { $('#bg').style.setProperty('--bgimg', `url(${bgImg.src})`); $('#bg').classList.add('img'); };
bgImg.src = 'assets/arena.webp';
loadPoses();
if (reduced) document.body.classList.add('reduced');

/* ---------- Start ---------- */
if (G.hits > S.hits) G.hits = S.hits;
if (S.limit && (G.clock == null)) G.clock = S.limit * 60;
fit(); render(); renderControls(); idleLoop(); smokeLoop(); startLife();
