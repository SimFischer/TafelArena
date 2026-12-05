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
  cats: Object.keys(WORDS).filter(k => !k.includes('ab Kl.')), lists: []  // lists: eigene Begriffslisten [{ name, words: ['Begriff|Tabu|…'] }]
};
const KEY = 'tafelarena-erklaer';
let S = Object.assign(clone(DEF), JSON.parse(localStorage.getItem(KEY) || '{}'));
if (S.own && S.own.trim() && !S.lists.length) { S.lists = [{ name: 'Eigene Begriffe', words: parseLines(S.own) }]; if (S.useOwn) S.cats.push('Eigene Begriffe'); }
delete S.own; delete S.useOwn;
// Eine Zeile pro Begriff: „Begriff: Tabu, Tabu“ oder „Begriff; Tabu; Tabu“ (auch aus Excel kopiert, Tabulator) – max. 5 Tabu-Wörter
function parseLines(text) {
  return text.split(/\r?\n/).map(l => {
    l = l.trim(); if (!l) return null;
    const parts = l.includes(':') ? [l.slice(0, l.indexOf(':')), ...l.slice(l.indexOf(':') + 1).split(',')] : l.split(/[;\t]/);
    const p = parts.map(x => x.trim().replace(/^"|"$/g, '')).filter(Boolean);
    return p.length ? p.slice(0, 6).join('|') : null;
  }).filter(Boolean);
}
const toLines = words => words.map(w => { const [t, ...x] = w.split('|'); return x.length ? `${t}: ${x.join(', ')}` : t; }).join('\n');
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
const NEW = () => ({ scores: [0, 0, 0, 0], turn: 0, played: 0, used: [], log: [], cur: null, state: 'ready' });
let G = NEW(), H = [], D = null, tLeft = 0, tick = null, paused = false, SC = 1;
const stage = $('#stage');
const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const textOn = h => { const [r, g, b] = hexRgb(h); return (.299 * r + .587 * g + .114 * b) / 255 > .58 ? '#243457' : '#fff'; };
function fit() { SC = Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = `translate(-50%,-50%) scale(${SC})`; }

/* ---------- Begriffe ---------- */
function pool() { // eingebaute Kategorien + ausgewählte eigene Listen
  return S.cats.flatMap(c => WORDS[c] || (S.lists.find(l => l.name === c) || {}).words || []);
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
    const term = $('#term'), card = $('#tcard');
    if (term.textContent !== w) { term.textContent = w; card.classList.remove('flip'); void card.offsetWidth; card.classList.add('flip'); } // neue Karte dreht sich ein
    term.style.fontSize = Math.max(54, Math.min(96, 1000 / Math.max(7, w.length))) + 'px';
    $('#tabuWords').innerHTML = tabu.map(x => `<span>${esc(x)}</span>`).join('');
    card.classList.toggle('many', tabu.length > 3); // 4–5 Tabu-Wörter: kompaktere Zeilen
  }
  const ok = G.log.filter(l => l.ok).length, okEl = $('#okNum');
  if (okEl.textContent !== String(ok)) { okEl.textContent = ok; const t = $('.tally'); t.classList.remove('bump'); void t.offsetWidth; t.classList.add('bump'); }
  $('#recent').innerHTML = G.log.slice(-4).reverse().map(l => `<li class="${l.ok ? '' : 'no'}">${l.ok ? '✓' : '↷'} ${esc(l.w)}</li>`).join('');
  $('#teams').innerHTML = S.teams.slice(0, S.teamCount).map((t, i) =>
    `<div class="team${i === G.turn ? ' active' : ''}" style="--c:${t.color};--t:${textOn(t.color)};--rgb:${hexRgb(t.color).join(',')}"><div class="ic">${i + 1}</div><div class="tn">${esc(t.name)}</div><div class="ts">${G.scores[i]}</div></div>`).join('');
}
function drawTimer() {
  $('#ringFg').style.strokeDashoffset = 540.4 * (1 - tLeft / S.time); // Ring läuft leer
  $('#tNum').textContent = Math.ceil(tLeft);
  $('.ring').classList.toggle('low', tLeft <= 10);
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
      <div class="set-row full"><h3>Eingebaute Kategorien</h3><div class="seg">${Object.keys(WORDS).map(c => `<button type="button" class="${D.cats.includes(c) ? 'sel' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>
      <div class="set-row full"><h3>Eigene Listen (aus dem Unterricht)</h3><div class="seg">${D.lists.map(l => `<button type="button" class="${D.cats.includes(l.name) ? 'sel' : ''}" data-cat="${esc(l.name)}">★ ${esc(l.name)} <small>(${l.words.length})</small></button>`).join('')}
        <button type="button" class="manage" data-manage>✎ Eigene Listen verwalten …</button></div>
        <p class="set-note">Eigene Listen anlegen, aus Excel importieren oder per KI-Prompt erstellen lassen – bis zu 5 Tabu-Wörter je Begriff.</p></div>
    </div>`;
}
$('#setBody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.k) D[d.k] = JSON.parse(d.v);
  else if (d.tc) D.teams[d.tc].color = d.c;
  else if (d.cat) D.cats = D.cats.includes(d.cat) ? D.cats.filter(c => c !== d.cat) : D.cats.concat(d.cat);
  else if ('manage' in d) return openLists();
  else return;
  renderSettings();
});
$('#setBody').addEventListener('input', e => { const d = e.target.dataset; if (d.tname) D.teams[d.tname].name = e.target.value; });

/* ---------- Eigene Listen: bearbeiten, Excel (CSV) importieren/exportieren, KI-Prompt ---------- */
let cur = 0;
function openLists() { if (!D.lists.length) D.lists.push({ name: 'Neue Liste', words: [] }); cur = Math.min(cur, D.lists.length - 1); renderLists(); $('#listOv').classList.add('show'); }
function renderLists(msg) {
  const l = D.lists[cur];
  $('#listNav').innerHTML = D.lists.map((x, i) => `<button type="button" class="${i === cur ? 'sel' : ''}" data-li="${i}">★ ${esc(x.name)}<small>${x.words.length} Begriffe</small></button>`).join('') + '<button type="button" class="add" data-new>+ Neue Liste</button>';
  $('#listName').value = l ? l.name : ''; $('#listText').value = l ? toLines(l.words) : '';
  $('#listMsg').innerHTML = msg || '';
}
function commitList() { // Editor → aktuelle Liste (Name eindeutig halten, Auswahl in den Kategorien mitführen)
  const l = D.lists[cur]; if (!l) return;
  const old = l.name; let name = $('#listName').value.trim() || 'Ohne Namen';
  if (D.lists.some((x, i) => i !== cur && x.name === name) || WORDS[name]) name += ' (2)';
  l.name = name; l.words = parseLines($('#listText').value);
  D.cats = D.cats.map(c => c === old ? name : c);
}
const csvCell = v => /[;"\n\r]/.test(v = String(v == null ? '' : v)) ? '"' + v.replace(/"/g, '""') + '"' : v;
function saveFile(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
function exportCsv(lists, file) {
  const rows = [['Liste', 'Begriff', 'Tabu 1', 'Tabu 2', 'Tabu 3', 'Tabu 4', 'Tabu 5']];
  lists.forEach(l => l.words.forEach(w => rows.push([l.name, ...w.split('|')])));
  saveFile(file, '﻿' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'));
}
function parseCsv(t) { // Semikolon/Komma/Tab, Anführungszeichen wie in Excel
  t = t.replace(/^﻿/, '');
  const first = t.split(/\r?\n/).find(l => l.trim()) || '', sep = ['\t', ';', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map(r => r.map(c => c.trim())).filter(r => r.some(Boolean));
}
function importCsv(text) {
  const rows = parseCsv(text); if (!rows.length) return renderLists('<span class="err">Die Datei ist leer.</span>');
  const head = rows[0].map(c => c.toLowerCase()), hasList = head[0] === 'liste';
  const body = /begriff|liste/.test(head.join(' ')) ? rows.slice(1) : rows;
  let n = 0, made = new Set();
  body.forEach(r => {
    const [ln, ...rest] = hasList ? r : ['Import', ...r];
    const parts = rest.filter(Boolean); if (!parts.length) return;
    let l = D.lists.find(x => x.name === (ln || 'Import')); if (!l) { l = { name: ln || 'Import', words: [] }; D.lists.push(l); }
    const w = parts.slice(0, 6).join('|'); if (!l.words.includes(w)) { l.words.push(w); n++; } made.add(l.name);
  });
  made.forEach(m => { if (!D.cats.includes(m)) D.cats.push(m); });
  cur = D.lists.findIndex(x => made.has(x.name)); if (cur < 0) cur = 0;
  renderLists(n ? `<span class="ok">${n} Begriffe importiert (${[...made].join(', ')}) und für das Spiel ausgewählt.</span>` : '<span class="err">Keine Begriffe gefunden. Spalten: Liste; Begriff; Tabu 1 …</span>');
}
function buildPrompt() {
  const v = id => $('#' + id).value.trim();
  const n = v('pN') || '20', t = v('pT') || '4';
  return `Erstelle Begriffe für das Unterrichtsspiel „Erklär-Duell“ (wie Tabu): Ein Kind rät, das Team erklärt den Begriff, ohne die Tabu-Wörter zu verwenden.

Fach: ${v('pF') || '[Fach]'}
Klassenstufe: ${v('pK') || '[Klassenstufe]'}
Unterrichtsthema: ${v('pThema') || '[Thema]'}
${v('pX') ? 'Zusätzliche Vorgaben: ' + v('pX') + '\n' : ''}
Anforderungen:
- Genau ${n} Fachbegriffe zum Thema, fachlich korrekt und altersgerecht, von leicht bis anspruchsvoll gemischt.
- Zu jedem Begriff genau ${t} Tabu-Wörter: die naheliegendsten Wörter, mit denen man den Begriff sonst erklären würde (keine Wortteile des Begriffs selbst).
- Keine doppelten Begriffe.

Ausgabe: ausschließlich eine Tabelle im CSV-Format mit Semikolon als Trennzeichen, ohne Einleitung und ohne Erklärungen, mit genau dieser Kopfzeile:
Liste;Begriff;${Array.from({ length: +t }, (_, i) => 'Tabu ' + (i + 1)).join(';')}
In der Spalte „Liste“ steht bei jeder Zeile derselbe kurze Listenname (das Thema).`;
}
$('#listOv').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.li) { commitList(); cur = +d.li; renderLists(); }
  else if ('new' in d) { commitList(); D.lists.push({ name: 'Neue Liste ' + (D.lists.length + 1), words: [] }); cur = D.lists.length - 1; renderLists(); $('#listName').select(); }
  else if (d.act === 'del') { if (!confirm(`Liste „${D.lists[cur].name}“ löschen?`)) return; D.cats = D.cats.filter(c => c !== D.lists[cur].name); D.lists.splice(cur, 1); cur = 0; if (!D.lists.length) D.lists.push({ name: 'Neue Liste', words: [] }); renderLists(); }
  else if (d.act === 'exp') { commitList(); exportCsv([D.lists[cur]], D.lists[cur].name.replace(/[^\wäöüÄÖÜß-]+/g, '_') + '.csv'); }
  else if (d.act === 'tpl') exportCsv([{ name: 'Mein Thema', words: ['Photosynthese|Pflanze|Licht|Sauerstoff|grün', 'Zellkern|Zelle|DNA|Mitte|Erbgut', '||||'] }], 'Erklär-Duell-Vorlage.csv');
  else if (d.act === 'file') $('#listFile').click();
  else if (d.act === 'prompt') { $('#promptBox').classList.toggle('show'); $('#pOut').value = buildPrompt(); }
  else if (d.act === 'copy') { const o = $('#pOut'); o.select(); (navigator.clipboard ? navigator.clipboard.writeText(o.value) : Promise.reject()).catch(() => document.execCommand('copy')); b.textContent = '✓ Kopiert'; setTimeout(() => b.textContent = 'Prompt kopieren', 1500); }
  else if (d.act === 'done') { commitList(); D.lists = D.lists.filter(l => l.words.length || D.lists.length === 1); $('#listOv').classList.remove('show'); renderSettings(); }
});
$('#listOv').addEventListener('input', e => { if (e.target.closest('#promptBox')) $('#pOut').value = buildPrompt(); });
$('#listFile').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return; e.target.value = '';
  if (/\.xlsx?$/i.test(f.name)) return renderLists('<span class="err">Bitte die Tabelle in Excel über „Speichern unter“ als „CSV UTF-8“ speichern und diese Datei wählen.</span>');
  commitList(); const r = new FileReader(); r.onload = () => importCsv(String(r.result)); r.readAsText(f, 'utf-8');
});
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
