'use strict';
/* TafelArena – Glücksrad. Faire Zufallsauswahl über crypto.getRandomValues, tonlos. Namen bleiben lokal im Browser. */
const $ = s => document.querySelector(s);
const KEY = 'tafelarena-rad';
const COLORS = ['#5E88D9', '#F46A8A', '#46C2B5', '#F2C14E', '#7B61FF', '#F59A3D', '#59B85C']; // Markenfarben
const DARK_TEXT = new Set(['#F2C14E']);                                                // auf Honig dunkle Schrift
let st = { text: '', removed: [], remove: false, num: 30, hist: [] };
try { Object.assign(st, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { } };

const stage = $('#stage'), cv = $('#wheel'), ctx = cv.getContext('2d'), R = cv.width / 2;
let rot = 0, spinning = false, pick = null, SC = 1;
function fit() { SC = Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = `translate(-50%,-50%) scale(${SC})`; }

/* ---------- Namen ---------- */
const allNames = () => st.text.split('\n').map(s => s.trim()).filter(Boolean);
function active() { // alle Namen minus bereits gezogene (je Eintrag in removed wird ein Vorkommen entfernt)
  const rem = st.removed.slice();
  return allNames().filter(n => { const i = rem.indexOf(n); if (i >= 0) { rem.splice(i, 1); return false; } return true; });
}
let list = [];

/* ---------- Zeichnen ---------- */
function draw() {
  list = active();
  const n = list.length, seg = Math.PI * 2 / Math.max(n, 1);
  ctx.clearRect(0, 0, cv.width, cv.height);
  $('#count').textContent = allNames().length ? `${n} von ${allNames().length} auf dem Rad` : '';
  $('#empty').hidden = n > 0; $('#spinBtn').disabled = n === 0;
  if (!n) { ctx.fillStyle = '#EFE5D2'; ctx.beginPath(); ctx.arc(R, R, R - 4, 0, 7); ctx.fill(); return; }
  for (let i = 0; i < n; i++) {
    let col = COLORS[i % COLORS.length];
    if (i === n - 1 && n > 1 && col === COLORS[0]) col = COLORS[3]; // erstes und letztes Feld nie gleichfarbig
    const a0 = -Math.PI / 2 + i * seg, a1 = a0 + seg; // Feld 0 beginnt oben (Zeiger) und läuft im Uhrzeigersinn
    ctx.beginPath(); ctx.moveTo(R, R); ctx.arc(R, R, R - 4, a0, a1); ctx.closePath();
    const g = ctx.createRadialGradient(R, R, R * .15, R, R, R);
    g.addColorStop(0, shade(col, .28)); g.addColorStop(1, col);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(255,253,248,.9)'; ctx.lineWidth = n > 40 ? 2 : 5; ctx.stroke();
    // Name entlang der Feldmitte, nach außen ausgerichtet
    ctx.save(); ctx.translate(R, R); ctx.rotate(a0 + seg / 2);
    const name = list[i], maxW = R * .68, arcH = Math.min(2 * R * .62 * Math.sin(seg / 2), 150);
    let fs = Math.min(84, arcH * .62); ctx.font = `800 ${fs}px Nunito, "Segoe UI", sans-serif`;
    while (ctx.measureText(name).width > maxW && fs > 18) { fs -= 2; ctx.font = `800 ${fs}px Nunito, "Segoe UI", sans-serif`; }
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillStyle = DARK_TEXT.has(col) ? '#243457' : '#ffffff';
    ctx.shadowColor = 'rgba(36,52,87,.25)'; ctx.shadowBlur = 6;
    ctx.fillText(name, R * .9, 0); ctx.restore();
  }
  // Mitte und Rand
  ctx.beginPath(); ctx.arc(R, R, R - 4, 0, 7); ctx.lineWidth = 10; ctx.strokeStyle = '#FFFDF8'; ctx.stroke();
}
function shade(hex, f) { const n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v + (255 - v) * f)); return `rgb(${c})`; }

/* ---------- Fairer Zufall ---------- */
function randInt(n) { // gleichverteilte ganze Zahl 0…n-1 (ohne Modulo-Verzerrung)
  const a = new Uint32Array(1), lim = Math.floor(0x100000000 / n) * n;
  do crypto.getRandomValues(a); while (a[0] >= lim);
  return a[0] % n;
}
const rand01 = () => randInt(1e6) / 1e6;

/* ---------- Drehen ---------- */
function spin() {
  if (spinning || !list.length) return;
  spinning = true; $('#spinBtn').disabled = true; stage.classList.add('stage-focus'); // Liste weg, Rad in die Mitte
  const n = list.length, seg = 360 / n;
  pick = randInt(n);                                   // zuerst fair ziehen …
  const center = (pick + .5) * seg + (rand01() - .5) * seg * .7; // … dann genau dorthin drehen (zufällige Stelle im Feld)
  const target = ((-center % 360) + 360) % 360;
  const delta = ((target - (rot % 360)) + 360) % 360 + 360 * (5 + randInt(3));
  const from = rot, dur = 5200 + randInt(1400), t0 = performance.now();
  let lastSeg = Math.floor(from / seg);
  const step = now => {
    const t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 4); // sanft auslaufend
    rot = from + delta * e;
    cv.style.transform = `rotate(${rot}deg)`;
    const s = Math.floor(rot / seg); if (s !== lastSeg) { lastSeg = s; const p = $('#pointer'); p.classList.remove('tick'); void p.offsetWidth; p.classList.add('tick'); }
    if (t < 1) requestAnimationFrame(step); else setTimeout(reveal, 250);
  };
  requestAnimationFrame(step);
}
const underPointer = () => { const n = list.length, seg = 360 / n; return Math.floor(((360 - (rot % 360)) % 360) / seg) % n; }; // zur Kontrolle

function reveal() {
  const name = list[pick];
  const w = $('#winName'); w.textContent = name;
  w.style.fontSize = Math.max(70, Math.min(170, 1700 / Math.max(5, name.length))) + 'px';
  $('#winRemove').hidden = st.remove;
  st.hist.unshift(name); st.hist = st.hist.slice(0, 8); save(); renderHist();
  $('#win').classList.add('show'); confetti(160);
}
function closeWin(removeIt) {
  $('#win').classList.remove('show');
  if ((st.remove || removeIt) && pick !== null) { st.removed.push(list[pick]); save(); draw(); }
  pick = null; spinning = false; $('#spinBtn').disabled = !list.length;
  stage.classList.toggle('stage-focus', st.focus); // Liste kommt zurück, außer „Nur Rad“ ist aktiv
}
function confetti(n) {
  let h = '';
  for (let i = 0; i < n; i++) h += `<i style="left:${Math.random() * 1920 | 0}px;background:${COLORS[i % COLORS.length]};--dx:${(Math.random() * 400 - 200) | 0}px;--r:${(Math.random() * 1440 - 720) | 0}deg;--d:${(2.2 + Math.random() * 2).toFixed(2)}s;animation-delay:${(Math.random() * .5).toFixed(2)}s"></i>`;
  $('#confetti').innerHTML = h; clearTimeout(confetti.t); confetti.t = setTimeout(() => $('#confetti').innerHTML = '', 5000);
}
function renderHist() { $('#history').innerHTML = st.hist.map(n => `<li>${n.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</li>`).join(''); }

/* ---------- Bedienung ---------- */
const ta = $('#names');
ta.value = st.text; $('#removeOpt').checked = st.remove; $('#numMax').textContent = st.num;
let inT;
ta.addEventListener('input', () => { clearTimeout(inT); inT = setTimeout(() => {
  st.text = ta.value; const names = allNames(); st.removed = st.removed.filter(r => names.includes(r)); save(); if (!spinning) draw(); }, 250); });
$('#removeOpt').addEventListener('change', e => { st.remove = e.target.checked; save(); });
$('#numBtn').addEventListener('click', () => {
  if (ta.value.trim() && !/^[\d\s]+$/.test(ta.value) && !confirm('Die Namensliste durch Nummern ersetzen?')) return;
  ta.value = Array.from({ length: st.num }, (_, i) => i + 1).join('\n'); st.text = ta.value; st.removed = []; save(); draw();
});
const setNum = d => { st.num = Math.max(2, Math.min(99, st.num + d)); $('#numMax').textContent = st.num; save(); };
$('#numMinus').addEventListener('click', () => setNum(-1));
$('#numPlus').addEventListener('click', () => setNum(1));
$('#restoreBtn').addEventListener('click', () => { st.removed = []; save(); draw(); });
$('#clearBtn').addEventListener('click', () => { if (!ta.value.trim() || confirm('Alle Namen löschen?')) { ta.value = ''; st.text = ''; st.removed = []; st.hist = []; save(); renderHist(); draw(); } });
$('#spinBtn').addEventListener('click', spin);
$('#focusBtn').addEventListener('click', () => { st.focus = !st.focus; save(); $('#focusBtn').classList.toggle('on', st.focus); if (!spinning) stage.classList.toggle('stage-focus', st.focus); });
$('#winOk').addEventListener('click', () => closeWin(false));
$('#winRemove').addEventListener('click', () => closeWin(true));
$('#fsBtn').addEventListener('click', () => { const d = document, el = d.documentElement; if (d.fullscreenElement) d.exitFullscreen(); else el.requestFullscreen && el.requestFullscreen().catch(() => { }); });
addEventListener('keydown', e => {
  if (e.target === ta) return;
  if ($('#win').classList.contains('show')) { if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') { e.preventDefault(); closeWin(false); } return; }
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); spin(); }
});
addEventListener('resize', fit);
fit(); draw(); renderHist();
$('#focusBtn').classList.toggle('on', !!st.focus); stage.classList.toggle('stage-focus', !!st.focus);
