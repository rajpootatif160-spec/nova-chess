import './style.css';
import { Chess } from 'chess.js';
import Peer from 'peerjs';
import { Engine, LEVELS } from './engine.js';
import { play, isMuted, setMuted } from './sound.js';
import { NAME, say, chance } from './persona.js';

const $app = document.getElementById('app');
const PIECE = (c, t) => `./pieces/${c}${t.toUpperCase()}.svg`;
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const TIMES = { None: 0, '5+0': 300, '10+0': 600 };
let G = null, engine = null, net = null, setup = { tab: 'solo', level: 'Medium', color: 'random', time: 'None' };
const themes = ['wood', 'slate', 'green']; let theme = localStorage.getItem('theme') || 'wood';
document.body.className = 't-' + theme;

const h = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
const $ = (s, r = document) => r.querySelector(s);
const toast = (m, ms = 2500) => { const t = h(`<div class="toast">${m}</div>`); document.body.append(t); setTimeout(() => t.remove(), ms); };
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const opp = (c) => (c === 'w' ? 'b' : 'w');
const cname = (c) => (c === 'w' ? 'White' : 'Black');

/* ---------- chrome ---------- */
function topbar() {
  const t = h(`<div class="top"><div class="logo" id="home"><img src="./pieces/wN.svg" alt=""><b>Nova Chess</b></div><div class="sp"></div>
  <button class="ib" id="theme" title="Board theme">🎨</button><button class="ib" id="snd" title="Sound">${isMuted() ? '🔇' : '🔊'}</button></div>`);
  $('#home', t).onclick = () => { if (!G || G.over || confirm('Leave this game?')) goHome(); };
  $('#theme', t).onclick = () => { theme = themes[(themes.indexOf(theme) + 1) % 3]; localStorage.setItem('theme', theme); document.body.className = 't-' + theme; };
  $('#snd', t).onclick = (e) => { setMuted(!isMuted()); e.currentTarget.textContent = isMuted() ? '🔇' : '🔊'; };
  return t;
}
function modal(html) { closeModal(); const m = h(`<div class="modal" id="modal"><div class="mbox">${html}</div></div>`); document.body.append(m); return m; }
function closeModal() { $('#modal')?.remove(); }
function chips(name, opts, cur) {
  return `<div class="chips" data-k="${name}">${opts.map((o) => `<button class="chip ${o === cur ? 'on' : ''}" data-v="${o}">${o}</button>`).join('')}</div>`;
}
function bindChips(root) {
  root.querySelectorAll('.chips').forEach((c) => c.onclick = (e) => {
    const b = e.target.closest('.chip'); if (!b) return; setup[c.dataset.k] = b.dataset.v;
    c.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === b));
  });
}

/* ---------- home ---------- */
function goHome() {
  teardownGame(); closeModal(); history.replaceState(null, '', location.pathname + location.search);
  $app.replaceChildren(topbar());
  const solo = setup.tab === 'solo';
  const home = h(`<div class="home"><div class="hero"><div style="font-size:54px">♞</div><h1>Play chess. Beat the AI or challenge a friend.</h1><p>No sign-up. Works on any device.</p></div>
  <div class="tabs"><button class="tab ${solo ? 'on' : ''}" data-t="solo">🤖 Play ${NAME} (AI)</button><button class="tab ${solo ? '' : 'on'}" data-t="friend">🔗 Play a friend</button></div>
  <div class="card">
  ${solo ? `<div class="persona"><div class="avatar">🤖</div><div><b>${NAME}</b><div class="net">Stockfish-powered opponent with opinions. Chats as you play.</div></div></div>
  <h3>Difficulty</h3>${chips('level', Object.keys(LEVELS), setup.level)}` : `<div class="persona"><div class="avatar">🔗</div><div><b>Live game with a friend</b><div class="net">Create a link, send it, play in real time. Peer-to-peer, no server.</div></div></div>`}
  <h3>${solo ? 'Play as' : 'You play'}</h3>${chips('color', ['white', 'black', 'random'], setup.color)}
  <h3>Clock</h3>${chips('time', Object.keys(TIMES), setup.time)}
  <button class="btn" id="go">${solo ? 'Start game' : 'Create share link'}</button></div></div>`);
  bindChips(home);
  home.querySelectorAll('.tab').forEach((b) => b.onclick = () => { setup.tab = b.dataset.t; goHome(); });
  $('#go', home).onclick = () => (solo ? startSolo() : hostRoom());
  $app.append(home);
}

/* ---------- game setup ---------- */
function resolveColor(c) { return c === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : c[0]; }
function startSolo() {
  if (!engine) engine = new Engine();
  startGame({ mode: 'ai', color: resolveColor(setup.color), time: TIMES[setup.time], level: setup.level });
}
function startGame(o) {
  teardownGame(true); closeModal();
  const chess = new Chess();
  G = { ...o, gid: o.gid || rid(), chess, over: false, thinking: false, sel: null, legal: [], last: null, clocks: { w: o.time, b: o.time }, started: false, tick: Date.now(), prevEval: 0, rem: { me: false, opp: false }, drawOffered: false, flipped: o.color === 'b', peerState: o.peerState };
  for (const m of o.moves || []) { try { chess.move(m); } catch { } }
  if (o.clocks) G.clocks = o.clocks;
  G.started = chess.history().length > 0;
  buildGameUI();
  renderBoard([], true); refresh();
  if (!(o.moves || []).length) { play('start'); if (o.mode === 'ai') bubble(say('hello')); }
  G.timer = setInterval(tickClock, 100);
  maybeAI();
}
function teardownGame(keepNet) {
  if (G?.timer) clearInterval(G.timer);
  engine?.abort(); G = null;
  if (!keepNet && net) { try { net.peer.destroy(); } catch { } net = null; }
}

/* ---------- game UI ---------- */
function buildGameUI() {
  const me = G.color, op = opp(me), ai = G.mode === 'ai';
  const opName = ai ? `${NAME} <span class="net">(${G.level})</span>` : 'Friend';
  $app.replaceChildren(topbar());
  const g = h(`<div class="game"><div class="col">
    <div class="bar"><div class="avatar" style="width:36px;height:36px;font-size:18px">${ai ? '🤖' : '🧑'}</div><div><div class="nm">${opName}</div></div><div class="cap" id="capTop"></div><div class="clock ${G.time ? '' : 'hide'}" id="clkTop">--</div></div>
    <div class="boardwrap" id="board"><div class="squares" id="squares"></div><div class="pieces" id="pieces"></div></div>
    <div class="bar"><div class="avatar" style="width:36px;height:36px;font-size:18px">😎</div><div class="nm">You</div><div class="cap" id="capBot"></div><div class="clock ${G.time ? '' : 'hide'}" id="clkBot">--</div></div>
  </div>
  <div class="side">
    ${ai ? `<div class="bubble"><div class="avatar">🤖</div><div class="t"><div class="who">${NAME}</div><div id="say"></div></div></div>` : `<div class="card net" id="netbox"><span class="pulse wait" id="dot"></span><span id="netmsg">Connecting…</span></div>`}
    <div class="status" id="status"></div>
    <div id="offer"></div>
    <div class="moves" id="moves"></div>
    <div class="ctl">
      ${ai ? '<button class="btn sec sm" id="undo">↩ Undo</button>' : ''}
      <button class="btn sec sm" id="flip">⇅ Flip</button>
      <button class="btn sec sm" id="draw">½ Draw</button>
      <button class="btn sec sm" id="resign">⚑ Resign</button>
      ${ai ? '<button class="btn sec sm" id="new">New game</button>' : ''}
    </div></div></div>`);
  $app.append(g);
  const sq = $('#squares');
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const file = G.flipped ? 7 - c : c, rank = G.flipped ? r : 7 - r;
    const name = 'abcdefgh'[file] + (rank + 1);
    const d = h(`<div class="sq ${(file + rank) % 2 === 1 ? 'l' : ''}" data-sq="${name}">${c === 0 ? `<i class="r">${rank + 1}</i>` : ''}${r === 7 ? `<i class="f">${'abcdefgh'[file]}</i>` : ''}</div>`);
    sq.append(d);
  }
  const b = $('#board'); b.onpointerdown = onDown;
  window.onpointermove = onMove; window.onpointerup = onUp;
  $('#flip').onclick = () => { G.flipped = !G.flipped; buildGameUIBoardOnly(); };
  $('#resign').onclick = () => { if (G.over || !G.chess.history().length && G.mode === 'friend' && false) return; if (confirm('Resign this game?')) resign(G.color); };
  $('#draw').onclick = offerDraw;
  if (ai) { $('#undo').onclick = undo; $('#new').onclick = () => { if (G.over || confirm('Abandon this game?')) goHome(); }; }
}
function buildGameUIBoardOnly() {
  const sq = $('#squares'); sq.replaceChildren();
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const file = G.flipped ? 7 - c : c, rank = G.flipped ? r : 7 - r;
    sq.append(h(`<div class="sq ${(file + rank) % 2 === 1 ? 'l' : ''}" data-sq="${'abcdefgh'[file] + (rank + 1)}">${c === 0 ? `<i class="r">${rank + 1}</i>` : ''}${r === 7 ? `<i class="f">${'abcdefgh'[file]}</i>` : ''}</div>`));
  }
  renderBoard([], true); refresh();
}
const bubble = (t) => { const e = $('#say'); if (e) e.textContent = t; };

/* ---------- board rendering ---------- */
function posOf(sq) {
  const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1;
  return { col: G.flipped ? 7 - f : f, row: G.flipped ? r : 7 - r };
}
function place(el, sq) { const p = posOf(sq); el.style.transform = `translate(${p.col * 100}%,${p.row * 100}%)`; el.dataset.sq = sq; }
function renderBoard(moves, instant) {
  const layer = $('#pieces'); layer.classList.toggle('na', !!instant);
  const old = {}; layer.querySelectorAll('.pc').forEach((e) => { old[e.dataset.sq] = e; });
  if (instant && moves.length === 0) { layer.replaceChildren(); for (const k in old) delete old[k]; }
  const carried = {};
  for (const m of moves) { const e = old[m.from]; if (e) { delete old[m.from]; carried[m.to] = e; } }
  G.chess.board().flat().forEach((p) => {
    if (!p) return; const sq = p.square, code = p.color + p.type; let el;
    if (carried[sq]) { el = carried[sq]; delete carried[sq]; }
    else if (old[sq] && old[sq].dataset.p === code) { el = old[sq]; delete old[sq]; }
    else { el = document.createElement('div'); el.className = 'pc'; layer.append(el); }
    if (el.dataset.p !== code) { el.dataset.p = code; el.style.backgroundImage = `url(${PIECE(p.color, p.type)})`; }
    place(el, sq);
  });
  for (const k in old) old[k].remove();
  for (const k in carried) carried[k].remove();
  if (instant) requestAnimationFrame(() => layer.classList.remove('na'));
}
function refresh() {
  const c = G.chess, hist = c.history({ verbose: true });
  document.querySelectorAll('.sq').forEach((s) => s.classList.remove('last', 'sel', 'leg', 'cp', 'chk'));
  const q = (s) => $(`.sq[data-sq="${s}"]`);
  const lm = hist[hist.length - 1];
  if (lm) { q(lm.from)?.classList.add('last'); q(lm.to)?.classList.add('last'); }
  if (c.inCheck()) { const k = c.board().flat().find((p) => p && p.type === 'k' && p.color === c.turn()); if (k) q(k.square).classList.add('chk'); }
  if (G.sel) { q(G.sel)?.classList.add('sel'); G.legal.forEach((m) => q(m.to)?.classList.add(m.captured || m.flags.includes('e') ? 'cp' : 'leg')); }
  // captured
  const capBy = { w: [], b: [] };
  hist.forEach((m) => { if (m.captured) capBy[m.color].push(m.captured); });
  const score = (a) => a.reduce((s, t) => s + VAL[t], 0), diff = score(capBy.w) - score(capBy.b);
  const capHtml = (col) => { const arr = capBy[col].slice().sort((a, b) => VAL[b] - VAL[a]); const d = col === 'w' ? diff : -diff; return arr.map((t) => `<img src="${PIECE(opp(col), t)}">`).join('') + (d > 0 ? `<span class="adv">+${d}</span>` : ''); };
  $('#capBot').innerHTML = capHtml(G.color); $('#capTop').innerHTML = capHtml(opp(G.color));
  // moves
  const mv = $('#moves'); let out = '';
  for (let i = 0; i < hist.length; i += 2) out += `<div class="mv"><span>${i / 2 + 1}.</span><span class="${i === hist.length - 1 ? 'cur' : ''}">${hist[i].san}</span><span class="${i + 1 === hist.length - 1 ? 'cur' : ''}">${hist[i + 1]?.san || ''}</span></div>`;
  mv.innerHTML = out; mv.scrollTop = mv.scrollHeight;
  // status
  let st;
  if (G.over) st = G.over.title;
  else if (G.mode === 'ai') st = G.thinking ? `${NAME} is thinking…` : (c.inCheck() ? 'Check! Your move' : 'Your move');
  else st = c.turn() === G.color ? (c.inCheck() ? 'Check! Your move' : 'Your move') : "Friend's move" + (c.inCheck() ? ' (in check)' : '');
  $('#status').textContent = st;
  if ($('#undo')) $('#undo').disabled = G.thinking || G.over || hist.length < (G.color === 'w' ? 1 : 2);
  if ($('#draw')) $('#draw').disabled = !!G.over || hist.length < 2;
  if ($('#resign')) $('#resign').disabled = !!G.over;
  drawClocks();
}

/* ---------- input ---------- */
function sqAt(x, y) {
  const r = $('#board').getBoundingClientRect(); const c = Math.floor((x - r.left) / r.width * 8), rw = Math.floor((y - r.top) / r.height * 8);
  if (c < 0 || c > 7 || rw < 0 || rw > 7) return null;
  const file = G.flipped ? 7 - c : c, rank = G.flipped ? rw : 7 - rw; return 'abcdefgh'[file] + (rank + 1);
}
const canMove = () => G && !G.over && !G.thinking && G.chess.turn() === G.color && !$('#modal');
let drag = null;
function onDown(e) {
  if (!canMove()) return; const sq = sqAt(e.clientX, e.clientY); if (!sq) return;
  if (G.sel && G.legal.some((m) => m.to === sq)) { tryMove(G.sel, sq); return; }
  const p = G.chess.get(sq);
  if (p && p.color === G.color) {
    select(sq); const el = $(`#pieces .pc[data-sq="${sq}"]`);
    if (el) { drag = { el, from: sq, sx: e.clientX, sy: e.clientY, moved: false }; try { $('#board').setPointerCapture(e.pointerId); } catch { } }
  } else { G.sel = null; G.legal = []; refresh(); }
}
function select(sq) { G.sel = sq; G.legal = G.chess.moves({ square: sq, verbose: true }); refresh(); }
function onMove(e) {
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return;
  drag.moved = true; drag.el.classList.add('drag');
  const r = $('#board').getBoundingClientRect(), s = r.width / 8;
  drag.el.style.transform = `translate(${e.clientX - r.left - s * 0.575}px,${e.clientY - r.top - s * 0.575}px)`;
}
function onUp(e) {
  if (!drag) return; const d = drag; drag = null; d.el.classList.remove('drag');
  if (!d.moved) return;
  const to = sqAt(e.clientX, e.clientY);
  if (to && to !== d.from && G.legal.some((m) => m.to === to)) { place(d.el, d.from); tryMove(d.from, to, true); }
  else { place(d.el, d.from); if (to !== d.from) { G.sel = null; G.legal = []; refresh(); } }
}
function tryMove(from, to, noAnim) {
  const p = G.chess.get(from), isPromo = p?.type === 'p' && (to[1] === '8' || to[1] === '1');
  if (!isPromo) return commit({ from, to }, true, noAnim);
  const m = modal(`<h2>Promote to</h2><div class="promo">${['q', 'r', 'b', 'n'].map((t) => `<button data-t="${t}"><img src="${PIECE(G.color, t)}"></button>`).join('')}</div>`);
  m.onclick = (e) => { const b = e.target.closest('button'); if (b) { closeModal(); commit({ from, to, promotion: b.dataset.t }, true, noAnim); } else if (e.target === m) closeModal(); };
}

/* ---------- moves ---------- */
function commit(mv, local, noAnim) {
  let res; try { res = G.chess.move(mv); } catch { return false; }
  G.sel = null; G.legal = [];
  const moves = [{ from: res.from, to: res.to }];
  if (res.flags.includes('k')) moves.push({ from: 'h' + res.from[1], to: 'f' + res.from[1] });
  if (res.flags.includes('q')) moves.push({ from: 'a' + res.from[1], to: 'd' + res.from[1] });
  renderBoard(moves, noAnim);
  if (!G.started) { G.started = true; } G.tick = Date.now(); G.drawOffered = false; $('#offer').replaceChildren();
  const over = G.chess.isGameOver();
  play(over ? 'end' : G.chess.inCheck() ? 'check' : res.captured ? 'capture' : 'move');
  refresh();
  if (local && G.mode === 'friend') send({ t: 'move', m: mv, clocks: G.clocks });
  checkEnd();
  if (local) { G.lastPlayerMove = res; maybeAI(); }
  return res;
}
function checkEnd() {
  const c = G.chess; if (!c.isGameOver()) return;
  if (c.isCheckmate()) { const w = opp(c.turn()); return end(w, 'Checkmate'); }
  if (c.isStalemate()) return end(null, 'Stalemate');
  if (c.isThreefoldRepetition()) return end(null, 'Threefold repetition');
  if (c.isInsufficientMaterial()) return end(null, 'Insufficient material');
  if (c.isDrawByFiftyMoves?.()) return end(null, '50-move rule');
  end(null, 'Draw');
}
function end(winner, reason) {
  if (G.over) return;
  const me = G.color; let title, icon;
  if (!winner) { title = 'Draw'; icon = '🤝'; }
  else if (winner === me) { title = G.mode === 'ai' ? 'You win!' : 'You won!'; icon = '🏆'; }
  else { title = G.mode === 'ai' ? 'You lose' : 'You lost'; icon = '💔'; }
  G.over = { title, reason, winner }; G.thinking = false; engine?.abort();
  if (reason !== 'Checkmate') play('end');
  refresh();
  if (G.mode === 'ai') bubble(say(!winner ? 'draw' : winner === me ? 'lose' : reason === 'Checkmate' ? 'win' : reason === 'Resignation' ? 'resign' : 'win'));
  setTimeout(() => showOver(icon), 700);
}
function showOver(icon) {
  if (!G?.over) return;
  const o = G.over, ai = G.mode === 'ai';
  const sub = o.winner ? `${o.reason} · ${cname(o.winner)} wins` : o.reason;
  const m = modal(`<div class="big">${icon || '🏁'}</div><h2>${o.title}</h2><p>${sub}</p><div class="row">
    <button class="btn" id="rem">${ai ? 'Play again' : 'Rematch'}</button><button class="btn sec" id="view">View board</button><button class="btn sec" id="menu">Main menu</button></div>`);
  $('#rem', m).onclick = () => {
    if (ai) return startGame({ mode: 'ai', color: setup.color === 'random' ? resolveColor('random') : G.color, time: G.time, level: G.level });
    G.rem.me = true; send({ t: 'rematch' }); $('#rem', m).textContent = 'Waiting for friend…'; $('#rem', m).disabled = true; maybeRematch();
  };
  $('#view', m).onclick = closeModal; $('#menu', m).onclick = goHome;
  if (!ai && G.rem.opp) $('#rem', m).textContent = 'Friend wants a rematch!';
}
function resign(color) {
  if (G.over) return;
  if (G.mode === 'friend' && color === G.color) send({ t: 'resign' });
  end(opp(color), 'Resignation');
}
function undo() {
  if (G.thinking || G.over) return; const c = G.chess;
  if (c.history().length < 1) return; c.undo(); if (c.turn() !== G.color && c.history().length) c.undo();
  G.sel = null; G.legal = []; renderBoard([], true); refresh(); bubble(say('undo')); maybeAI();
}

/* ---------- AI ---------- */
function maybeAI() {
  if (!G || G.mode !== 'ai' || G.over || G.chess.turn() === G.color || G.thinking) return;
  G.thinking = true; refresh(); const gid = G.gid, t0 = Date.now(), before = G.prevEval, last = G.lastPlayerMove;
  engine.best(G.chess.fen(), G.level).then(({ move, cp }) => {
    if (!G || G.gid !== gid || !move || move === '(none)') return;
    setTimeout(() => {
      if (!G || G.gid !== gid) return;
      G.thinking = false;
      const res = commit({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] }, false);
      G.prevEval = cp; if (!res) return;
      let k = null; const delta = cp - before;
      if (G.chess.isCheckmate()) k = 'win';
      else if (G.chess.history().length > 2 && delta >= 250 && G.level !== 'Easy') k = 'blunder';
      else if (G.chess.history().length > 2 && delta <= -250) k = 'great';
      else if (res.san.includes('+')) k = 'aiCheck';
      else if (res.captured) k = 'aiCapture';
      else if (res.flags.includes('p')) k = 'promo';
      else if (res.flags.match(/[kq]/)) k = 'castle';
      else if (last?.captured && chance(0.5)) k = 'playerCapture';
      else if (chance(0.3)) k = 'idle';
      if (k && !G.over) bubble(say(k));
      refresh();
    }, Math.max(0, 550 - (Date.now() - t0)));
  });
}

/* ---------- clocks ---------- */
const fmt = (s) => { if (s < 10) return s.toFixed(1); s = Math.ceil(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function tickClock() {
  if (!G || G.over || !G.time || !G.started) { G && (G.tick = Date.now()); return; }
  const now = Date.now(), t = G.chess.turn(); G.clocks[t] = Math.max(0, G.clocks[t] - (now - G.tick) / 1000); G.tick = now;
  drawClocks();
  if (G.clocks[t] <= 0) { const w = opp(t); const mat = G.chess.board().flat().filter((p) => p && p.color === w && p.type !== 'k').length; end(mat ? w : null, 'Time out'); }
}
function drawClocks() {
  if (!G.time) return; const t = G.chess.turn();
  for (const [id, col] of [['clkBot', G.color], ['clkTop', opp(G.color)]]) {
    const e = $('#' + id); if (!e) continue; e.textContent = fmt(G.clocks[col]);
    e.classList.toggle('act', !G.over && G.started && t === col); e.classList.toggle('low', G.clocks[col] < 20);
  }
}

/* ---------- friend mode (PeerJS) ---------- */
const send = (o) => { if (net?.conn?.open) net.conn.send(o); };
const link = (id) => location.href.split('#')[0] + '#room=' + id;
function setNet(state, msg) {
  const d = $('#dot'), m = $('#netmsg'); if (m) m.textContent = msg; if (d) d.className = 'pulse ' + (state === 'ok' ? '' : state === 'off' ? 'off' : 'wait');
  const l = $('#lobbyState'); if (l) l.textContent = msg;
}
function hostRoom() {
  teardownGame(); const id = 'novachess-' + rid(); const color = resolveColor(setup.color);
  net = { role: 'host', id, color, time: TIMES[setup.time] };
  $app.replaceChildren(topbar());
  const lobby = h(`<div class="home"><div class="card" style="text-align:center"><div class="big" style="font-size:44px">🔗</div><h2 style="margin:6px 0">Invite a friend</h2>
   <p class="net">Send this link. When they open it, the game starts. You'll play ${color === 'w' ? 'White' : 'Black'}${net.time ? ` · ${setup.time}` : ''}.</p>
   <div class="link"><input id="lnk" readonly value="Creating link…"><button class="btn sm" id="copy" disabled>Copy</button></div>
   <button class="btn sec" id="share" style="margin-bottom:12px">Share…</button>
   <div class="net"><span class="pulse wait" id="ld"></span><span id="lobbyState">Contacting server…</span></div>
   <button class="btn sec" id="cancel" style="margin-top:14px">Cancel</button></div></div>`);
  $app.append(lobby);
  $('#cancel').onclick = goHome;
  const peer = new Peer(id, { debug: 0 }); net.peer = peer;
  peer.on('open', () => {
    const L = link(id); $('#lnk').value = L; $('#copy').disabled = false; $('#lobbyState').textContent = 'Waiting for your friend to join…';
    $('#copy').onclick = async () => { try { await navigator.clipboard.writeText(L); toast('Link copied!'); } catch { $('#lnk').select(); document.execCommand('copy'); toast('Link copied!'); } };
    $('#share').onclick = () => navigator.share ? navigator.share({ title: 'Play chess with me', url: L }).catch(() => { }) : $('#copy').click();
  });
  peer.on('connection', (c) => {
    if (net.conn?.open) { try { net.conn.close(); } catch { } }
    net.conn = c; wire(c);
  });
  peer.on('disconnected', () => { try { peer.reconnect(); } catch { } });
  peer.on('error', (e) => { if (e.type === 'unavailable-id') { toast('Room id clash, retrying…'); hostRoom(); } else if (e.type !== 'peer-unavailable') { setNet('off', 'Connection problem: ' + e.type); } });
}
function joinRoom(id) {
  teardownGame(); net = { role: 'guest', id, tries: 0 };
  $app.replaceChildren(topbar());
  $app.append(h(`<div class="home"><div class="card" style="text-align:center"><div style="font-size:44px">♟️</div><h2>Joining game…</h2><div class="net"><span class="pulse wait"></span><span id="lobbyState">Connecting to your friend…</span></div><button class="btn sec" id="cancel" style="margin-top:14px">Cancel</button></div></div>`));
  $('#cancel').onclick = goHome;
  const peer = new Peer({ debug: 0 }); net.peer = peer;
  peer.on('open', () => connectGuest());
  peer.on('disconnected', () => { try { peer.reconnect(); } catch { } });
  peer.on('error', (e) => {
    if (e.type === 'peer-unavailable') { net.tries++; if (net.tries > 12) { setNet('off', 'Could not find this game. The host may have closed it.'); } else { setNet('wait', G ? 'Friend disconnected — trying to reconnect…' : 'Looking for the game…'); setTimeout(connectGuest, 2500); } }
    else setNet('off', 'Connection problem: ' + e.type);
  });
}
function connectGuest() {
  if (!net || net.role !== 'guest') return; if (net.conn?.open) return;
  const c = net.peer.connect(net.id, { reliable: true }); net.conn = c; wire(c);
}
function wire(c) {
  c.on('open', () => {
    net.tries = 0;
    if (net.role === 'guest') { c.send({ t: 'hello' }); setNet('ok', 'Connected'); }
    else setNet('ok', 'Friend connected');
  });
  c.on('data', onMsg);
  const lost = () => {
    if (net?.conn !== c) return;
    setNet('off', net.role === 'guest' ? 'Disconnected — trying to reconnect…' : 'Friend disconnected — waiting for them to reconnect…');
    if (G) toast('Opponent disconnected');
    if (net.role === 'guest') setTimeout(connectGuest, 1500);
  };
  c.on('close', lost); c.on('error', lost);
}
function onMsg(m) {
  if (m.t === 'hello' && net.role === 'host') {
    if (!G) startGame({ mode: 'friend', color: net.color, time: net.time });
    setNet('ok', 'Friend connected');
    send({ t: 'sync', gid: G.gid, hostColor: G.color, time: G.time, moves: G.chess.history({ verbose: true }).map((x) => ({ from: x.from, to: x.to, promotion: x.promotion })), clocks: G.clocks, over: G.over });
    toast('Friend joined!');
  } else if (m.t === 'sync' && net.role === 'guest') {
    if (G && G.gid === m.gid && G.chess.history().length === m.moves.length) { setNet('ok', 'Reconnected'); toast('Reconnected'); return; }
    startGame({ mode: 'friend', color: opp(m.hostColor), time: m.time, gid: m.gid, moves: m.moves, clocks: m.clocks });
    setNet('ok', 'Connected'); toast('Connected — game on!');
  } else if (!G) return;
  else if (m.t === 'move') {
    if (G.over || G.chess.turn() === G.color) return;
    if (m.clocks) G.clocks = m.clocks; commit(m.m, false);
  } else if (m.t === 'resign') end(G.color, 'Resignation');
  else if (m.t === 'draw') {
    G.drawOffered = true;
    const o = h(`<div class="offer"><span>Friend offers a draw</span><span><button class="btn sm" id="acc">Accept</button> <button class="btn sec sm" id="dec">Decline</button></span></div>`);
    $('#offer').replaceChildren(o);
    $('#acc').onclick = () => { send({ t: 'drawaccept' }); $('#offer').replaceChildren(); end(null, 'Draw agreed'); };
    $('#dec').onclick = () => { send({ t: 'drawdecline' }); $('#offer').replaceChildren(); };
  } else if (m.t === 'drawaccept') { $('#offer').replaceChildren(); end(null, 'Draw agreed'); }
  else if (m.t === 'drawdecline') toast('Draw declined');
  else if (m.t === 'rematch') { G.rem.opp = true; const b = $('#rem'); if (b && !b.disabled) b.textContent = 'Friend wants a rematch!'; maybeRematch(); }
  else if (m.t === 'newgame') startGame({ mode: 'friend', color: opp(m.hostColor), time: m.time, gid: m.gid });
}
function maybeRematch() {
  if (net.role !== 'host' || !G.rem.me || !G.rem.opp) return;
  const gid = rid(), color = opp(G.color), time = G.time;
  send({ t: 'newgame', hostColor: color, time, gid });
  net.color = color; startGame({ mode: 'friend', color, time, gid });
}
function offerDraw() {
  if (G.over) return;
  if (G.mode === 'friend') { send({ t: 'draw' }); toast('Draw offer sent'); return; }
  setTimeout(() => {
    if (!G || G.over) return;
    if (G.prevEval <= 30 && G.chess.history().length >= 20) { bubble('Fine, a draw it is.'); end(null, 'Draw agreed'); }
    else bubble("No draw, I think I'm doing fine. 😏");
  }, 600);
}

/* ---------- boot ---------- */
const mm = location.hash.match(/room=([\w-]+)/);
if (mm) joinRoom(mm[1]); else goHome();
window.addEventListener('hashchange', () => { const x = location.hash.match(/room=([\w-]+)/); if (x) joinRoom(x[1]); });
window.__chess = () => G;
