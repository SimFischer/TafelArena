'use strict';
/* TafelArena – Wortraten: Galgenmännchen ohne Galgen. Pro Fehlversuch wächst ein Haus oder platzt ein Luftballon. Tonlos. */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KEY = 'tafelarena-wortraten';
const COLORS = ['#5E88D9', '#F46A8A', '#46C2B5', '#F2C14E', '#7B61FF', '#F59A3D', '#59B85C'];
const ROWS = ['QWERTZUIOPÜ', 'ASDFGHJKLÖÄ', 'YXCVBNMß'];
// Eigene Listen aus dem Erklär-Duell mitnutzen (gleicher Browser)
const ownLists = () => { try { return (JSON.parse(localStorage.getItem('tafelarena-erklaer') || '{}').lists || []).filter(l => l.words.length); } catch (e) { return []; } };
let S = Object.assign({ max: 8, motif: 'puzzle', pic: 'random', hint: true, cats: Object.keys(WORDS).filter(k => !k.includes('ab Kl.')) }, JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
let G = null, D = null, used = [], SC = 1;
const stage = $('#stage');
function fit() { SC = Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = `translate(-50%,-50%) scale(${SC})`; }

/* ---------- Wörter ---------- */
const up = c => c === 'ß' ? 'ß' : c.toUpperCase();
const isL = c => /[A-Za-zÄÖÜäöüß]/.test(c);
function pool() {
  const own = ownLists();
  return S.cats.flatMap(c => (WORDS[c] || (own.find(l => l.name === c) || {}).words || []).map(w => [w.split('|')[0], c]));
}
function newWord(word, hint) {
  if (!word) {
    let p = pool().filter(([w]) => !used.includes(w));
    if (!p.length) { used = []; p = pool(); }
    if (!p.length) return alert('Keine Wörter ausgewählt – bitte in den Einstellungen Kategorien wählen.');
    [word, hint] = p[Math.random() * p.length | 0]; used.push(word);
  }
  G = { word: word.trim(), hint: hint || '', hit: new Set(), wrong: [], state: 'play' };
  buildBalloons(); if (S.motif === 'puzzle') buildPuzzle(); render(true);
}
const letters = () => [...new Set([...G.word].filter(isL).map(up))];

/* ---------- Anzeige ---------- */
function render(fresh) {
  const err = G.wrong.length, left = S.max - err, over = G.state !== 'play';
  stage.className = (S.motif === 'balloons' ? 'm-balloons' : S.motif === 'puzzle' ? 'm-puzzle' : '') + (houseArt ? ' img' : '') + (over ? ' over' : '') + (left <= 2 && !over ? ' low' : '');
  $('#hint').textContent = S.hint && G.hint ? 'Hinweis: ' + G.hint : '';
  // Wort: Wörter bleiben zusammen, Kachelgröße passt sich der Länge an
  const words = G.word.split(/\s+/), longest = Math.max(...words.map(w => w.length)), total = G.word.length;
  const w = Math.max(50, Math.min(112, 1150 / (Math.max(longest, total / 2.2) * 1.2))); // großes, gut lesbares Wort
  $('#word').style.cssText = `--w:${w}px;--fs:${w * .9}px;--gap:${w * .2}px`; // deutliche Lücken: Buchstabenzahl gut erkennbar
  $('#word').innerHTML = words.map(wd => `<div class="wd">${[...wd].map(c => {
    if (!isL(c)) return `<span class="t sym">${esc(c)}</span>`;
    const show = G.hit.has(up(c)) || over, cls = G.hit.has(up(c)) ? (fresh === up(c) ? ' hit' : '') : over ? ' miss' : '';
    return `<span class="t${cls}">${show ? esc(up(c)) : ''}</span>`;
  }).join('')}</div>`).join('');
  $('#wrongList').innerHTML = G.wrong.map(c => `<span>${c}</span>`).join('');
  $('#wrong').style.visibility = G.wrong.length ? 'visible' : 'hidden';
  // Restversuche gut sichtbar
  $('#leftNum').textContent = over && G.state === 'lost' ? '0' : left;
  $('#leftTxt').textContent = left === 1 ? 'Fehlversuch übrig' : 'Fehlversuche übrig';
  $('#pips').innerHTML = Array.from({ length: S.max }, (_, i) => `<i${i < err ? ' class="used"' : ''}></i>`).join('');
  // Haus: Bauteile gleichmäßig auf die erlaubten Fehler verteilt – beim letzten Fehler ist es fertig
  const parts = stage.classList.contains('img') ? $$('#houseImg img') : $$('#house .p'), show = err ? Math.ceil(err * parts.length / S.max) : 0;
  parts.forEach((p, i) => p.classList.toggle('on', i < show));
  $$('#puzzle .pc').forEach((p, i) => p.classList.toggle('on', over || puzzleOrder.indexOf(i) < err)); // Puzzle: ein Teil je Fehler, am Ende alles
  $$('#balloons .bl').forEach((b, i) => { if (i >= left && !b.classList.contains('pop')) b.classList.add('pop'); if (i < left) b.classList.remove('pop'); });
  $('#balloons .gift')?.classList.toggle('landed', left <= 0);
  // Tastatur
  $$('.k').forEach(k => { const L = k.dataset.k; k.className = 'k' + (G.hit.has(L) ? ' ok' : G.wrong.includes(L) ? ' no' : ''); k.disabled = over || G.hit.has(L) || G.wrong.includes(L); });
  // Ergebnis
  const r = $('#result');
  if (over) {
    r.innerHTML = G.state === 'won'
      ? '<b>Gelöst! 🎉</b><p>Super gemacht!</p>'
      : `<b>${S.motif === 'balloons' ? 'Alle Ballons sind geplatzt!' : S.motif === 'puzzle' ? 'Das Bild ist vollständig!' : 'Das Haus ist fertig!'}</b><p>Gesucht war: <strong>${esc(G.word)}</strong></p>`;
    r.innerHTML += '<div class="res-btns"><button class="btn gold" type="button" data-next>Nächstes Wort ▶</button></div>';
    r.classList.add('show'); $('#solveRow').style.display = 'none';
  } else { r.classList.remove('show'); $('#solveRow').style.display = ''; }
}
function buildBalloons() {
  const n = S.max, box = $('#balloons'); let h = '';
  for (let i = 0; i < n; i++) { // im Bogen über dem Geschenk angeordnet
    const a = Math.PI * (0.15 + 0.7 * (n === 1 ? .5 : i / (n - 1))), row = i % 2;
    const x = 310 - Math.cos(a) * (200 + row * 30), y = 250 - Math.sin(a) * (150 + row * 70);
    const dx = 310 - x, dy = 470 - y, len = Math.hypot(dx, dy) - 46, rot = Math.atan2(-dx, dy) * 180 / Math.PI;
    h += `<i class="bl" style="left:${x}px;top:${y}px;--c:${COLORS[i % COLORS.length]};--len:${len}px;--rot:${rot}deg"></i>`;
  }
  box.innerHTML = h + '<div class="gift"></div>';
}

/* ---------- Raten ---------- */
function guess(L) {
  if (!G || G.state !== 'play' || G.hit.has(L) || G.wrong.includes(L)) return;
  if (letters().includes(L)) { G.hit.add(L); if (letters().every(x => G.hit.has(x))) win(); render(L); }
  else { G.wrong.push(L); if (G.wrong.length >= S.max) G.state = 'lost'; render(); }
}
function win() { G.state = 'won'; confetti(); }
function solve(ok) { if (!G || G.state !== 'play') return; letters().forEach(x => G.hit.add(x)); if (ok) win(); else G.state = 'lost'; render(); }
function confetti() {
  let h = ''; for (let i = 0; i < 160; i++) h += `<i style="left:${Math.random() * 1920 | 0}px;background:${COLORS[i % 7]};--dx:${(Math.random() * 400 - 200) | 0}px;--r:${(Math.random() * 1440 - 720) | 0}deg;--d:${(2.2 + Math.random() * 2).toFixed(2)}s;animation-delay:${(Math.random() * .5).toFixed(2)}s"></i>`;
  $('#confetti').innerHTML = h; setTimeout(() => $('#confetti').innerHTML = '', 5000);
}

/* ---------- Einstellungen ---------- */
const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button type="button" class="${D[k] === v ? 'sel' : ''}" data-k="${k}" data-v='${JSON.stringify(v)}'>${l}</button>`).join('')}</div>`;
function renderSettings() {
  const own = ownLists();
  $('#setBody').innerHTML = `
    <h3>Erlaubte Fehlversuche</h3>${seg('max', [4, 5, 6, 7, 8, 9, 10].map(n => [n, n]))}
    <h3>Motiv</h3>${seg('motif', [['puzzle', '🧩 Puzzle-Bild'], ['house', '🏠 Haus bauen'], ['balloons', '🎈 Luftballons']])}
    <p class="set-note">Puzzle: Jeder Fehler setzt ein Bildteil ein – ist das Bild vollständig, ist die Runde vorbei. Haus: wird Stück für Stück gebaut. Ballons: Jeder Fehler lässt einen platzen.</p>
    ${D.motif === 'puzzle' ? `<h3>Bild</h3><div class="seg">${[['random', '🎲 Zufällig'], ...pics().map(p => [p.id, (p.own ? '★ ' : '') + p.name])].map(([v, l]) =>
      `<button type="button" class="${D.pic === v ? 'sel' : ''}" data-k="pic" data-v='${JSON.stringify(v)}'>${esc(l)}</button>`).join('')}
      <button type="button" class="manage" data-upload>＋ Eigenes Bild hochladen</button>${String(D.pic).startsWith('o:') ? '<button type="button" class="manage" data-delpic>Bild löschen</button>' : ''}</div>
      <p class="set-note">Eigene Bilder (z. B. passend zum Unterrichtsthema) bleiben nur in diesem Browser gespeichert.</p>` : ''}
    <h3>Hinweis (Kategorie) anzeigen</h3>${seg('hint', [[true, 'An'], [false, 'Aus']])}
    <h3>Wörter aus</h3><div class="seg">${Object.keys(WORDS).concat(own.map(l => l.name)).map(c => `<button type="button" class="${D.cats.includes(c) ? 'sel' : ''}" data-cat="${esc(c)}">${WORDS[c] ? '' : '★ '}${esc(c)}</button>`).join('')}</div>
    <p class="set-note">★ = eigene Listen aus dem Erklär-Duell (dort unter Einstellungen › Eigene Listen anlegen oder aus Excel importieren).</p>`;
}
$('#setBody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.k) D[d.k] = JSON.parse(d.v); else if (d.cat) D.cats = D.cats.includes(d.cat) ? D.cats.filter(c => c !== d.cat) : D.cats.concat(d.cat);
  else if ('upload' in d) return $('#picFile').click();
  else if ('delpic' in d) { const i = +D.pic.slice(2), own = ownPics(); if (!confirm(`Bild „${own[i].name}“ löschen?`)) return; own.splice(i, 1); saveOwnPics(own); D.pic = 'random'; }
  else return;
  renderSettings();
});

/* ---------- Puzzle-Bilder: Sammlung + eigene Uploads ---------- */
// Motiv-Sammlung (assets/motiv-NN.webp)
const MOTIVES = [
  { file: 'assets/motiv-01.webp', name: 'Baumhaus' },
  { file: 'assets/motiv-02.webp', name: 'Leuchtturm' },
  { file: 'assets/motiv-03.webp', name: 'Märchenschloss' },
  { file: 'assets/motiv-04.webp', name: 'Rakete' },
  { file: 'assets/motiv-05.webp', name: 'Korallenriff' },
  { file: 'assets/motiv-06.webp', name: 'Piratenschiff' },
  { file: 'assets/motiv-07.webp', name: 'Hütte am See' }
];
const PICKEY = 'tafelarena-wortraten-bilder';
const ownPics = () => { try { return JSON.parse(localStorage.getItem(PICKEY) || '[]'); } catch (e) { return []; } };
function saveOwnPics(a) { try { localStorage.setItem(PICKEY, JSON.stringify(a)); return true; } catch (e) { alert('Der Speicher im Browser ist voll – bitte ein eigenes Bild löschen.'); return false; } }
const pics = () => MOTIVES.map((m, i) => ({ id: 'm:' + i, name: m.name, src: m.file })).concat(ownPics().map((p, i) => ({ id: 'o:' + i, name: p.name, src: p.data, own: true })));
$('#picFile').addEventListener('change', e => { // Bild verkleinern (max. 1200 × 1040) und lokal speichern
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const url = URL.createObjectURL(f), im = new Image();
  im.onload = () => {
    const sc = Math.min(1, 1200 / im.width, 1040 / im.height), c = document.createElement('canvas');
    c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    const own = ownPics(); own.push({ name: f.name.replace(/\.[^.]+$/, '').slice(0, 24), data: c.toDataURL('image/jpeg', .82) });
    if (saveOwnPics(own)) { D.pic = 'o:' + (own.length - 1); renderSettings(); }
    URL.revokeObjectURL(url);
  };
  im.onerror = () => alert('Diese Datei konnte nicht als Bild gelesen werden.');
  im.src = url;
});
let puzzleOrder = [];
function buildPuzzle() { // Bild in so viele Teile zerlegen, wie Fehlversuche erlaubt sind
  const all = pics(); if (!all.length) return;
  const p = S.pic && S.pic !== 'random' ? all.find(x => x.id === S.pic) || all[0] : all[Math.random() * all.length | 0];
  G.pic = p.name;
  const n = S.max, rows = n <= 3 ? 1 : n <= 8 ? 2 : 3, W = 580, H = 500, base = Math.floor(n / rows), extra = n % rows;
  puzzleOrder = [...Array(n).keys()].sort(() => Math.random() - .5); // zufällige Reihenfolge der Teile
  // leere Plätze sofort zeigen (gestrichelte Umrisse), Bild wird nachgeladen
  const cells = [];
  for (let r = 0; r < rows; r++) { const cnt = base + (r < extra ? 1 : 0); for (let c = 0; c < cnt; c++) cells.push({ x: c * W / cnt, y: r * H / rows, w: W / cnt, h: H / rows }); }
  const draw = (bw, bh, ox, oy) => {
    $('#puzzle').innerHTML = cells.map(q => `<i class="pc" style="left:${q.x}px;top:${q.y}px;width:${q.w}px;height:${q.h}px;${bw ? `background-image:url('${p.src}');background-size:${bw}px ${bh}px;background-position:${ox - q.x}px ${oy - q.y}px;` : ''}--fx:${(Math.random() * 600 - 300) | 0}px;--fy:${(Math.random() * -300 - 150) | 0}px;--fr:${(Math.random() * 60 - 30) | 0}deg"></i>`).join('');
    render();
  };
  draw();
  const im = new Image();
  im.onload = () => { const s = Math.max(W / im.width, H / im.height), bw = im.width * s, bh = im.height * s; draw(bw, bh, (W - bw) / 2, (H - bh) / 2); }; // wie „cover“
  im.src = p.src;
}
$('#setBtn').addEventListener('click', () => { D = JSON.parse(JSON.stringify(S)); renderSettings(); $('#setOv').classList.add('show'); });
$('#setApply').addEventListener('click', () => { S = D; save(); $('#setOv').classList.remove('show'); newWord(); });

/* ---------- Ereignisse ---------- */
$('#keys').innerHTML = ROWS.map(r => `<div class="krow">${[...r].map(c => `<button class="k" type="button" data-k="${c}">${c}</button>`).join('')}</div>`).join('');
$('#board').insertAdjacentHTML('beforeend', '<div id="solveRow"><button class="btn ghost" type="button" data-solve="1">✓ Ganzes Wort erraten</button><button class="btn ghost" type="button" data-solve="0">Auflösen</button></div>');
$('#keys').addEventListener('click', e => { const k = e.target.closest('.k'); if (k) guess(k.dataset.k); });
$('#board').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('next' in b.dataset) newWord(); if (b.dataset.solve) solve(b.dataset.solve === '1'); });
$('#newBtn').addEventListener('click', () => newWord());
$('#ownBtn').addEventListener('click', () => { $('#ownWord').value = ''; $('#ownHint').value = ''; $('#ownOv').classList.add('show'); setTimeout(() => $('#ownWord').focus(), 50); });
$('#showPw').addEventListener('change', e => $('#ownWord').type = e.target.checked ? 'text' : 'password');
$('#ownGo').addEventListener('click', () => { const w = $('#ownWord').value.trim(); if (!w || ![...w].some(isL)) return $('#ownWord').focus(); $('#ownOv').classList.remove('show'); newWord(w, $('#ownHint').value.trim()); });
$('#ownWord').addEventListener('keydown', e => { if (e.key === 'Enter') $('#ownGo').click(); });
$('#fsBtn').addEventListener('click', () => { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else d.documentElement.requestFullscreen?.().catch(() => { }); });
$$('.overlay').forEach(o => o.addEventListener('click', e => { if (e.target.closest('[data-close]')) o.classList.remove('show'); }));
addEventListener('keydown', e => { // echte Tastatur: Buchstaben raten
  if (e.target.matches('input') || $('.overlay.show')) return;
  const c = e.key.length === 1 ? up(e.key) : '';
  if (ROWS.join('').includes(c) && c) guess(c);
  else if (e.key === 'Enter' && G && G.state !== 'play') newWord();
});
addEventListener('resize', fit);
// Gemalte Haus-Ebenen (optional): assets/haus-01.png … haus-10.png, deckungsgleich – sonst die gezeichnete Variante
let houseArt = false;
(function loadHouse() {
  const n = 10, srcs = Array.from({ length: n }, (_, i) => `assets/haus-${String(i + 1).padStart(2, '0')}.png`); let ok = 0;
  srcs.forEach(s => { const im = new Image(); im.onload = () => { if (++ok === n) { $('#houseImg').innerHTML = srcs.map(x => `<img src="${x}" alt="">`).join(''); houseArt = true; if (G) render(); } }; im.src = s; });
})();
fit(); newWord();
