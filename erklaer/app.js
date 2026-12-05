'use strict';
/* TafelArena – Erklär-Duell (Hot-Seat-Variante von „Begriffe erklären“). Tonlos, ohne Schülerdaten. */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const clone = o => JSON.parse(JSON.stringify(o));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SW = ['#5E88D9', '#F46A8A', '#46C2B5', '#F2C14E', '#7B61FF', '#F59A3D', '#59B85C', '#243457'];
const DEF = {
  teams: [{ name: 'Team Blau', color: '#5E88D9' }, { name: 'Team Rosa', color: '#F46A8A' }, { name: 'Team Türkis', color: '#46C2B5' }, { name: 'Team Gold', color: '#F2C14E' }],
  teamCount: 2, time: 60, rounds: 3, showTabu: true, tabuMinus: false, skipMinus: false,
  cats: Object.keys(WORDS).filter(k => !k.includes('ab Kl.')), own: '', useOwn: false
};
const KEY = 'tafelarena-erklaer';
let S = Object.assign(clone(DEF), JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
const NEW = () => ({ scores: [0, 0, 0, 0], turn: 0, played: 0, used: [], log: [], cur: null, state: 'ready' });
let G = NEW(), H = [], D = null, tLeft = 0, tick = null, paused = false, SC = 1;
const stage = $('#stage');
const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const textOn = h => { const [r, g, b] = hexRgb(h); return (.299 * r + .587 * g + .114 * b) / 255 > .58 ? '#243457' : '#fff'; };
function fit() { SC = Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = `translate(-50%,-50%) scale(${SC})`; }

/* ---------- Begriffe ---------- */
function pool() {
  const list = S.cats.flatMap(c => WORDS[c] || []);
  if (S.useOwn) S.own.split('\n').forEach(l => { // Format: Begriff: Tabu, Tabu, Tabu
    const [w, t] = l.split(':'); if (w && w.trim()) list.push([w.trim(), ...(t || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 4)].join('|'));
  });
  return list;
}
function nextWord() {
  let p = pool().filter(w => !G.used.includes(w));
  if (!p.length) { G.used = []; p = pool(); }
  if (!p.length) return null;
  const w = p[Math.random() * p.length | 0]; G.used.push(w); return w;
}

/* ---------- Anzeige ---------- */
const team = () => S.teams[G.turn];
function render() {
  stage.className = 's-' + G.state + (S.showTabu ? '' : ' no-tabu');
  const t = team(); stage.style.setProperty('--tc', t.color); stage.style.setProperty('--tt', textOn(t.color));
  $('#readyTeam').textContent = `${t.name} ist dran`;
  $('#roundLbl').textContent = S.rounds ? `Runde ${Math.min(S.rounds, Math.floor(G.played / S.teamCount) + 1)} von ${S.rounds}` : '';
  if (G.cur) {
    const [w, ...tabu] = G.cur.split('|');
    const term = $('#term'); if (term.textContent !== w) { term.textContent = w; term.style.animation = 'none'; void term.offsetWidth; term.style.animation = ''; }
    term.style.fontSize = Math.max(70, Math.min(150, 1500 / Math.max(6, w.length))) + 'px';
    $('#tabuWords').innerHTML = tabu.map(x => `<span>${esc(x)}</span>`).join('');
  }
  const ok = G.log.filter(l => l.ok).length;
  $('#roundCount').textContent = `✓ ${ok} erraten`;
  $('#teams').innerHTML = S.teams.slice(0, S.teamCount).map((t, i) =>
    `<div class="team${i === G.turn ? ' active' : ''}" style="--c:${t.color};--t:${textOn(t.color)};--rgb:${hexRgb(t.color).join(',')}"><div class="ic">${i + 1}</div><div class="tn">${esc(t.name)}</div><div class="ts">${G.scores[i]}</div></div>`).join('');
}
function drawTimer() {
  $('#tBar').style.width = (tLeft / S.time * 100) + '%';
  $('#tNum').textContent = Math.ceil(tLeft) + ' s';
  $('.timer').classList.toggle('low', tLeft <= 10);
}

/* ---------- Ablauf ---------- */
function start() {
  if (G.state !== 'ready') return;
  G.cur = nextWord(); if (!G.cur) return alert('Keine Begriffe ausgewählt – bitte in den Einstellungen Kategorien wählen.');
  G.state = 'play'; G.log = []; H = []; tLeft = S.time; render(); drawTimer();
  let last = performance.now();
  clearInterval(tick);
  tick = setInterval(() => { const n = performance.now(); if (!paused) tLeft -= (n - last) / 1000; last = n; if (tLeft <= 0) { tLeft = 0; endRound(); } drawTimer(); }, 100);
}
function answer(kind) { // ok · skip · tabu
  if (G.state !== 'play' || paused) return;
  H.push(clone({ scores: G.scores, log: G.log, cur: G.cur, used: G.used }));
  const i = G.turn;
  if (kind === 'ok') G.scores[i]++;
  if (kind === 'tabu' && S.tabuMinus) G.scores[i]--;
  if (kind === 'skip' && S.skipMinus) G.scores[i]--;
  G.log.push({ w: G.cur.split('|')[0], ok: kind === 'ok' });
  G.cur = nextWord(); render();
  if (kind === 'ok') { const el = $$('.team')[i]; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
}
function undo() {
  if (G.state !== 'play' || !H.length) return;
  const s = H.pop(); Object.assign(G, s); render();
}
function endRound() {
  clearInterval(tick); G.state = 'end'; G.played++;
  const ok = G.log.filter(l => l.ok).length, t = team();
  $('#endHead').textContent = 'Zeit um!';
  $('#endPts').textContent = ok === 1 ? `+1 Punkt für ${t.name}` : `+${ok} Punkte für ${t.name}`;
  $('#endList').innerHTML = G.log.map(l => `<li class="${l.ok ? 'ok' : 'no'}">${esc(l.w)}</li>`).join('');
  const last = S.rounds && G.played >= S.rounds * S.teamCount;
  $('#nextBtn').textContent = last ? 'Zur Siegerehrung 🏆' : `${S.teams[(G.turn + 1) % S.teamCount].name} ist dran ▶`;
  render();
}
function next() {
  if (S.rounds && G.played >= S.rounds * S.teamCount) return gameOver();
  G.turn = (G.turn + 1) % S.teamCount; G.state = 'ready'; G.cur = null; render();
}
function gameOver() {
  clearInterval(tick);
  const list = S.teams.slice(0, S.teamCount).map((t, i) => Object.assign({ s: G.scores[i] }, t)).sort((a, b) => b.s - a.s);
  const top = list.filter(t => t.s === list[0].s);
  $('#overTitle').textContent = top.length > 1 ? 'Unentschieden!' : 'Sieg!';
  $('#overSub').textContent = top.length > 1 ? top.map(t => t.name).join(' & ') : `${list[0].name} gewinnt!`;
  $('#overRank').innerHTML = list.map((t, n) => `<div style="--c:${t.color}">${n + 1}. ${esc(t.name)}<b>${t.s}</b></div>`).join('');
  $('#overOv').classList.add('show'); confetti();
}
function newGame() { clearInterval(tick); G = NEW(); H = []; $$('.overlay').forEach(o => o.classList.remove('show')); render(); }
function confetti() {
  let h = ''; for (let i = 0; i < 180; i++) h += `<i style="left:${Math.random() * 1920 | 0}px;background:${SW[i % 7]};--dx:${(Math.random() * 400 - 200) | 0}px;--r:${(Math.random() * 1440 - 720) | 0}deg;--d:${(2.2 + Math.random() * 2).toFixed(2)}s;animation-delay:${(Math.random() * .5).toFixed(2)}s"></i>`;
  $('#confetti').innerHTML = h; setTimeout(() => $('#confetti').innerHTML = '', 5000);
}
function setPause(on) { paused = on; $('#pauseBtn').classList.toggle('on', on); $('#pauseOv').classList.toggle('show', on); }

/* ---------- Einstellungen ---------- */
const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button type="button" class="${D[k] === v ? 'sel' : ''}" data-k="${k}" data-v='${JSON.stringify(v)}'>${l}</button>`).join('')}</div>`;
function renderSettings() {
  $('#setBody').innerHTML = `
    <h3>Teams</h3>${seg('teamCount', [[2, '2'], [3, '3'], [4, '4']])}
    <div class="set-teams" style="margin:12px 0 16px">${D.teams.map((t, i) => `<div class="set-team${i >= D.teamCount ? ' off' : ''}" style="--c:${t.color}">
      <input type="text" maxlength="18" data-tname="${i}" value="${esc(t.name)}"><div class="sw-row">${SW.map(c => `<button type="button" class="sw${t.color === c ? ' sel' : ''}" style="background:${c}" data-tc="${i}" data-c="${c}"></button>`).join('')}</div></div>`).join('')}</div>
    <div class="set-grid">
      <div class="set-row"><h3>Zeit pro Runde</h3>${seg('time', [[30, '30 s'], [45, '45 s'], [60, '60 s'], [90, '90 s'], [120, '2 min']])}</div>
      <div class="set-row"><h3>Runden je Team</h3>${seg('rounds', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [0, 'offen']])}</div>
      <div class="set-row"><h3>Tabu-Wörter anzeigen</h3>${seg('showTabu', [[true, 'An'], [false, 'Aus']])}</div>
      <div class="set-row"><h3>Minuspunkt bei</h3>${seg('tabuMinus', [[false, 'Tabu: 0'], [true, 'Tabu: −1']])}<div style="height:8px"></div>${seg('skipMinus', [[false, 'Überspringen: 0'], [true, 'Überspringen: −1']])}</div>
      <div class="set-row full"><h3>Kategorien</h3><div class="seg">${Object.keys(WORDS).map(c => `<button type="button" class="${D.cats.includes(c) ? 'sel' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>
      <div class="set-row full"><h3>Eigene Begriffe</h3>${seg('useOwn', [[false, 'Nicht verwenden'], [true, 'Mitverwenden']])}
        <textarea id="ownWords" spellcheck="false" placeholder="Eine Zeile pro Begriff, z. B.&#10;Photosynthese: Pflanze, Licht, Sauerstoff">${esc(D.own)}</textarea>
        <p class="set-note">Format: <b>Begriff: Tabu-Wort, Tabu-Wort, Tabu-Wort</b> – die Tabu-Wörter sind optional.</p></div>
    </div>`;
}
$('#setBody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.k) D[d.k] = JSON.parse(d.v);
  else if (d.tc) D.teams[d.tc].color = d.c;
  else if (d.cat) D.cats = D.cats.includes(d.cat) ? D.cats.filter(c => c !== d.cat) : D.cats.concat(d.cat);
  else return;
  D.own = $('#ownWords').value; renderSettings();
});
$('#setBody').addEventListener('input', e => { const d = e.target.dataset; if (d.tname) D.teams[d.tname].name = e.target.value; if (e.target.id === 'ownWords') D.own = e.target.value; });
$('#setBtn').addEventListener('click', () => { D = clone(S); renderSettings(); $('#setOv').classList.add('show'); });
$('#setApply').addEventListener('click', () => { D.teams.forEach((t, i) => t.name = t.name.trim() || 'Team ' + (i + 1)); S = D; save(); newGame(); });

/* ---------- Ereignisse ---------- */
$('#startBtn').addEventListener('click', start);
$('#okBtn').addEventListener('click', () => answer('ok'));
$('#skipBtn').addEventListener('click', () => answer('skip'));
$('#tabuBtn').addEventListener('click', () => answer('tabu'));
$('#nextBtn').addEventListener('click', next);
$('#undoBtn').addEventListener('click', undo);
$('#pauseBtn').addEventListener('click', () => G.state === 'play' && setPause(!paused));
$('#resumeBtn').addEventListener('click', () => setPause(false));
$('#endBtn').addEventListener('click', () => { if (G.state === 'play') endRound(); gameOver(); });
$('#againBtn').addEventListener('click', newGame);
$('#fsBtn').addEventListener('click', () => { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else d.documentElement.requestFullscreen?.().catch(() => { }); });
$$('.overlay').forEach(o => o.addEventListener('click', e => { if (e.target.closest('[data-close]')) o.classList.remove('show'); }));
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea')) return;
  if ($('.overlay.show')) { if (e.key === 'Escape') $$('.overlay').forEach(o => o.id !== 'pauseOv' && o.classList.remove('show')); return; }
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') { e.preventDefault(); G.state === 'ready' ? start() : G.state === 'end' ? next() : answer('ok'); }
  else if (k === 's' || k === 'arrowright') answer('skip');
  else if (k === 't') answer('tabu');
  else if (k === 'p') G.state === 'play' && setPause(!paused);
  else if (k === 'backspace') { e.preventDefault(); undo(); }
});
addEventListener('resize', fit);
fit(); render();
