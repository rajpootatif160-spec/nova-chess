import './style.css';
import { Chess } from 'chess.js';
import Peer from 'peerjs';
import { Engine, LEVELS } from './engine.js';
import { play, isMuted, setMuted } from './sound.js';
import { NAME, say, chance } from './persona.js';
import { BOARDS, SETS, cur, applyBoard, setPieces, pieceUrl } from './themes.js';
import * as rank from './rank.js';
import { explain, fmtEval } from './explain.js';
import { findOpening } from './openings.js';

const $app = document.getElementById('app');
const PIECE = pieceUrl;
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const TIMES = { None: 0, '5+0': 300, '10+0': 600 };
const BOTS = { w: 'Atlas', b: 'Blaze' };
let G = null, engine = null, net = null, setup = { tab: 'solo', level: 'Medium', color: 'random', time: 'None', botW: 'Hard', botB: 'Medium' };
let chatOpen = innerWidth > 900;

const h = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const toast = (m, ms = 2500) => { const t = h(`<div class="toast">${esc(m)}</div>`); document.body.append(t); setTimeout(() => t.remove(), ms); };
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const opp = (c) => (c === 'w' ? 'b' : 'w');
const cname = (c) => (c === 'w' ? 'White' : 'Black');
const D = () => G.disp || G.chess;
const myName = () => rank.getProfile().name;

/* ---------- chrome ---------- */
function topbar() {
  const t = h(`<div class="top"><div class="logo" id="home"><img src="./pieces/cburnett/wN.svg" alt=""><b>Nova Chess</b></div><div class="sp"></div>
  <button class="ib" id="rk" title="Rankings">🏆</button><button class="ib" id="theme" title="Board and pieces">🎨</button><button class="ib" id="snd" title="Sound">${isMuted() ? '🔇' : '🔊'}</button></div>`);
  $('#home', t).onclick = () => { if (!G || G.over || G.mode === 'bvb' || confirm('Leave this game?')) goHome(); };
  $('#theme', t).onclick = showStyle; $('#rk', t).onclick = showRankings;
  $('#snd', t).onclick = (e) => { setMuted(!isMuted()); e.currentTarget.textContent = isMuted() ? '🔇' : '🔊'; if (!isMuted()) play('move'); };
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
function showStyle() {
  const { board, set } = cur();
  const m = modal(`<h2 style="font-size:22px">Board &amp; pieces</h2><h3 class="mh">Board theme</h3><div class="themes" id="bgrid">${Object.entries(BOARDS).map(([k, v]) => `<button class="th ${k === board ? 'on' : ''}" data-b="${k}" title="${v.name}"><span class="sw" style="background:conic-gradient(${v.l} 25%,${v.d} 0 50%,${v.l} 0 75%,${v.d} 0)"></span>${v.name}</button>`).join('')}</div>
  <h3 class="mh">Piece set</h3><div class="themes" id="pgrid">${Object.entries(SETS).map(([k, v]) => `<button class="th ${k === set ? 'on' : ''}" data-p="${k}" title="${v.credit}"><img src="./pieces/${k}/wN.svg"><img src="./pieces/${k}/bQ.svg">${v.name}</button>`).join('')}</div>
  <p class="net" style="margin:10px 0 14px" id="credit">${SETS[set].credit}</p><button class="btn" id="done">Done</button>`);
  m.onclick = (e) => {
    const b = e.target.closest('[data-b]'), p = e.target.closest('[data-p]');
    if (b) { applyBoard(b.dataset.b); $('#bgrid').querySelectorAll('.th').forEach((x) => x.classList.toggle('on', x === b)); }
    if (p) {
      setPieces(p.dataset.p); $('#pgrid').querySelectorAll('.th').forEach((x) => x.classList.toggle('on', x === p)); $('#credit').textContent = SETS[p.dataset.p].credit;
      document.querySelectorAll('.pc').forEach((el) => { el.style.backgroundImage = `url(${PIECE(el.dataset.p[0], el.dataset.p[1])})`; }); if (G) refresh();
    }
    if (e.target.id === 'done' || e.target === m) closeModal();
  };
}
async function showRankings() {
  let tab = rank.remote ? 'global' : 'local';
  let globalRows = null, globalErr = null;
  const loadGlobal = async () => {
    if (!rank.remote) { globalErr = 'not-configured'; globalRows = null; return; }
    try { globalRows = await rank.remote.top(50); globalErr = null; }
    catch { globalRows = null; globalErr = 'offline'; }
  };
  const render = () => {
    if (tab === 'global' && globalErr === 'offline') tab = 'local';
    const p = rank.getProfile(), local = rank.leaderboard();
    const showGlobal = tab === 'global' && globalErr !== 'offline';
    const rows = showGlobal ? (globalRows || []) : local;
    const empty = showGlobal && globalRows === null ? '<tr><td colspan="4" class="net">Loading the global board…</td></tr>' : (!rows.length ? '<tr><td colspan="4" class="net">No rated games yet.</td></tr>' : '');
    const note = !rank.remote ? 'Ratings are saved on this device. Global rankings are not configured in this build.'
      : globalErr === 'offline' ? 'Could not reach the global board. Showing this device until you are back online.'
      : showGlobal ? 'Global board — top 50 by rating. Synced after every rated game.'
      : 'Profiles stored on this device only.';
    const m = modal(`<h2 style="font-size:22px">🏆 Rankings</h2>
    <div class="persona" style="text-align:left"><div class="avatar">😎</div><div style="flex:1"><div class="nm" id="pname">${esc(p.name)}</div><div class="net">Rating <b id="prating">${p.rating}</b> · peak ${p.peak} · ${p.wins}W ${p.losses}L ${p.draws}D (${p.games} games)</div></div></div>
    <div class="link" style="margin:0 0 8px"><input id="nm" maxlength="24" placeholder="Player name (1–24 chars)" value="${esc(p.name)}"><button class="btn sm" id="sw">Use name</button></div>
    <div class="net" id="nameerr" style="min-height:18px;margin:0 0 8px;color:var(--bad)"></div>
    <div class="tabs rktabs"><button class="tab ${showGlobal ? 'on' : ''}" data-tab="global" ${rank.remote ? '' : 'disabled'}>🌍 Global</button><button class="tab ${showGlobal ? '' : 'on'}" data-tab="local">💻 This device</button></div>
    <h3 class="mh">${showGlobal ? 'Global leaderboard' : 'This device'}</h3>
    <table class="lb" id="lbtbl"><tr><th>#</th><th>Player</th><th>Rating</th><th>W-L-D</th></tr>${rows.map((r, i) => `<tr class="${r.name === p.name ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.name)}</td><td>${r.rating}</td><td>${r.wins}-${r.losses}-${r.draws}</td></tr>`).join('')}${empty}</table>
    <h3 class="mh">Recent games (this device)</h3><div class="recent">${p.history.slice(0, 6).map((g) => `<div>${g.score === 1 ? '✅ Win' : g.score === 0 ? '❌ Loss' : '🤝 Draw'} vs ${esc(g.vs)} <b style="color:${g.delta >= 0 ? 'var(--good)' : 'var(--bad)'}">${g.delta >= 0 ? '+' : ''}${g.delta}</b></div>`).join('') || '<div class="net">No rated games yet. Play the AI or a friend!</div>'}</div>
    <p class="net" style="margin:10px 0" id="rknote">${note}</p><button class="btn" id="done">Close</button>`);
    m.querySelectorAll('.rktabs .tab').forEach((b) => b.onclick = () => {
      if (b.disabled) return;
      tab = b.dataset.tab;
      if (tab === 'global' && rank.remote) loadGlobal().then(render);
      else render();
    });
    $('#sw', m).onclick = async () => {
      const wanted = rank.cleanName($('#nm', m).value);
      const err = $('#nameerr', m);
      if (!wanted) { err.textContent = 'Enter a name between 1 and 24 characters.'; return; }
      if (rank.remote) {
        const res = await rank.remote.takeName(wanted);
        if (!res.ok && res.reason === 'taken') {
          const e = res.existing;
          err.textContent = `"${e.name}" is already on the global board (rating ${e.rating}, ${e.games} games). Pick a unique name, or use a name this device has already used.`;
          return;
        }
        if (res.offline) err.style.color = 'var(--mut)', err.textContent = 'Saved on this device. It will sync when you are back online.';
        else err.textContent = '';
      } else { rank.switchProfile(wanted); err.textContent = ''; }
      if (tab === 'global') await loadGlobal();
      render();
    };
    m.onclick = (e) => { if (e.target.id === 'done' || e.target === m) closeModal(); };
  };
  if (rank.remote) await loadGlobal();
  if (globalErr === 'offline') tab = 'local';
  render();
}

/* ---------- home ---------- */
function goHome() {
  teardownGame(); closeModal(); history.replaceState(null, '', location.pathname + location.search);
  $app.replaceChildren(topbar());
  const t = setup.tab, lv = Object.keys(LEVELS);
  const body = t === 'solo' ? `<div class="persona"><div class="avatar">🤖</div><div><b>${NAME}</b><div class="net">Stockfish-powered opponent with opinions. Chats as you play.</div></div></div>
  <h3>Difficulty</h3>${chips('level', lv, setup.level)}<h3>Play as</h3>${chips('color', ['white', 'black', 'random'], setup.color)}<h3>Clock</h3>${chips('time', Object.keys(TIMES), setup.time)}`
    : t === 'friend' ? `<div class="persona"><div class="avatar">🔗</div><div><b>Live game with a friend</b><div class="net">Create a link, send it, play in real time. Chat included. Peer-to-peer, no server.</div></div></div>
  <h3>You play</h3>${chips('color', ['white', 'black', 'random'], setup.color)}<h3>Clock</h3>${chips('time', Object.keys(TIMES), setup.time)}`
      : `<div class="persona"><div class="avatar">🎭</div><div><b>Bot vs Bot</b><div class="net">Watch ${BOTS.w} and ${BOTS.b} play. Every move is explained in plain English.</div></div></div>
  <h3>${BOTS.w} (White) strength</h3>${chips('botW', lv, setup.botW)}<h3>${BOTS.b} (Black) strength</h3>${chips('botB', lv, setup.botB)}`;
  const home = h(`<div class="home"><div class="hero"><div style="font-size:54px">♞</div><h1>Play chess. Beat the AI or challenge a friend.</h1><p>No sign-up. Works on any device.</p></div>
  <div class="tabs"><button class="tab ${t === 'solo' ? 'on' : ''}" data-t="solo">🤖 vs ${NAME}</button><button class="tab ${t === 'friend' ? 'on' : ''}" data-t="friend">🔗 Friend</button><button class="tab ${t === 'bvb' ? 'on' : ''}" data-t="bvb">🎭 Bot vs Bot</button></div>
  <div class="card">${body}<button class="btn" id="go">${t === 'solo' ? 'Start game' : t === 'friend' ? 'Create share link' : 'Watch the bots'}</button></div></div>`);
  bindChips(home);
  home.querySelectorAll('.tab').forEach((b) => b.onclick = () => { setup.tab = b.dataset.t; goHome(); });
  $('#go', home).onclick = () => (t === 'solo' ? startSolo() : t === 'friend' ? hostRoom() : startBvb());
  $app.append(home);
}

/* ---------- game setup ---------- */
function resolveColor(c) { return c === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : c[0]; }
function startSolo() {
  if (!engine) engine = new Engine();
  startGame({ mode: 'ai', color: resolveColor(setup.color), time: TIMES[setup.time], level: setup.level });
}
function startBvb() {
  if (!engine) engine = new Engine(); engine.newGame();
  startGame({ mode: 'bvb', color: 'w', time: 0, bots: { w: { name: BOTS.w, level: setup.botW }, b: { name: BOTS.b, level: setup.botB } } });
}
function startGame(o) {
  teardownGame(true); closeModal();
  const chess = new Chess();
  G = { ...o, gid: o.gid || rid(), chess, over: false, thinking: false, sel: null, legal: [], last: null, clocks: { w: o.time, b: o.time }, lowPlayed: { w: false, b: false }, lastLowBeat: -1, started: false, tick: Date.now(), prevEval: 0, rem: { me: false, opp: false }, drawOffered: false, tbPending: false, flipped: o.color === 'b', opp: net?.opp };
  if (o.mode === 'bvb') G.bvb = { plies: [], view: 0, playing: true, busy: false, speed: 'Normal', A: null };
  for (const m of o.moves || []) { try { chess.move(m); } catch { } }
  if (o.clocks) G.clocks = o.clocks;
  G.started = chess.history().length > 0;
  buildGameUI();
  renderBoard([], true); refresh();
  if (o.mode === 'friend') { renderChat(); }
  if (!(o.moves || []).length) { play('start'); if (o.mode === 'ai') bubble(say('hello')); }
  G.timer = setInterval(tickClock, 100);
  if (o.mode === 'bvb') bvbTick(); else maybeAI();
}
function teardownGame(keepNet) {
  if (G?.timer) clearInterval(G.timer);
  if (G?.bvb) clearTimeout(G.bvb.bt);
  engine?.abort(); G = null;
  if (!keepNet && net) { try { net.peer.destroy(); } catch { } net = null; }
}

/* ---------- game UI ---------- */
function bar(id, name, avatar, clk) {
  return `<div class="bar"><div class="avatar" style="width:36px;height:36px;font-size:18px">${avatar}</div><div class="nm" id="${id}">${name}</div><div class="cap" id="cap${id === 'nmTop' ? 'Top' : 'Bot'}"></div><div class="clock ${clk ? '' : 'hide'}" id="clk${id === 'nmTop' ? 'Top' : 'Bot'}">--</div></div>`;
}
function buildGameUI() {
  const ai = G.mode === 'ai', fr = G.mode === 'friend', bv = G.mode === 'bvb';
  const bn = (c) => `${G.bots[c].name} <span class="net">(${cname(c)} · ${G.bots[c].level})</span>`;
  const top = bv ? bn('b') : ai ? `${NAME} <span class="net">(${G.level})</span>` : esc(G.opp?.name || 'Friend');
  const bot = bv ? bn('w') : `${esc(myName())} <span class="net">(you)</span>`;
  $app.replaceChildren(topbar());
  const side = bv ? `<div class="side">
      <div class="card opening" id="opening">Opening: <b>Starting position</b></div>
      <div class="status" id="status"></div>
      <div class="comm" id="comm"></div>
      <div class="ctl"><button class="btn sec sm" id="stepb" title="Step back one move">⏪ Back</button><button class="btn sm" id="pp">⏸ Pause</button><button class="btn sec sm" id="stepf" title="Step forward one move">Next ⏩</button>
      <select class="sel" id="speed" title="Speed"><option>Slow</option><option selected>Normal</option><option>Fast</option></select><button class="btn sec sm" id="flip">⇅ Flip</button><button class="btn sec sm" id="new">New</button></div></div>`
    : `<div class="side">
    ${ai ? `<div class="bubble"><div class="avatar">🤖</div><div class="t"><div class="who">${NAME}</div><div id="say"></div></div></div>` : `<div class="card net" id="netbox"><span class="pulse wait" id="dot"></span><span id="netmsg">Connecting…</span></div>`}
    <div class="status" id="status"></div><div id="offer"></div>
    <div class="moves" id="moves"></div>
    <div class="ctl"><button class="btn sec sm" id="undo">↩ ${ai ? 'Undo' : 'Takeback'}</button>
      <button class="btn sec sm" id="flip">⇅ Flip</button><button class="btn sec sm" id="draw">½ Draw</button><button class="btn sec sm" id="resign">⚑ Resign</button>
      ${ai ? '<button class="btn sec sm" id="new">New game</button>' : ''}</div>
    ${fr ? `<div class="chat ${chatOpen ? '' : 'closed'}" id="chat"><div class="chead" id="chead"><span>💬 Chat</span><span class="badge hide" id="badge">0</span></div>
      <div class="cbody"><div class="clist" id="clist"></div><div class="emo">${['👍', '😂', '😮', '🔥', '👏', '🤝'].map((e) => `<button data-e="${e}">${e}</button>`).join('')}</div>
      <form class="cform" id="cform"><input id="cin" maxlength="300" placeholder="Say something nice…" autocomplete="off"><button class="btn sm" type="submit">Send</button></form></div></div>` : ''}</div>`;
  const g = h(`<div class="game ${bv ? 'bvb' : ''}"><div class="col">
    ${bar('nmTop', top, bv ? '🤖' : ai ? '🤖' : '🧑', G.time)}
    <div class="boardwrap" id="board"><div class="squares" id="squares"></div><div class="pieces" id="pieces"></div></div>
    ${bar('nmBot', bot, bv ? '🤖' : '😎', G.time)}
    ${bv ? '<div class="evalbar" id="evalbar"><div class="ew" id="ew"></div><span id="evtxt">0.00</span></div>' : ''}
  </div>${side}</div>`);
  $app.append(g);
  buildSquares();
  $('#board').onpointerdown = onDown; window.onpointermove = onMove; window.onpointerup = onUp;
  $('#flip').onclick = () => { G.flipped = !G.flipped; buildSquares(); renderBoard([], true); refresh(); };
  if (bv) {
    $('#pp').onclick = bvbToggle; $('#stepb').onclick = bvbBack; $('#stepf').onclick = () => { bvbTick(true); };
    $('#new').onclick = goHome; $('#speed').onchange = (e) => { G.bvb.speed = e.target.value; };
    return;
  }
  $('#resign').onclick = () => { if (!G.over && confirm('Resign this game?')) resign(G.color); };
  $('#draw').onclick = offerDraw; $('#undo').onclick = ai ? undo : takeback;
  if (ai) $('#new').onclick = () => { if (G.over || confirm('Abandon this game?')) goHome(); };
  if (fr) {
    $('#chead').onclick = () => { chatOpen = !chatOpen; $('#chat').classList.toggle('closed', !chatOpen); if (chatOpen) { net.unread = 0; updBadge(); } };
    $('#cform').onsubmit = (e) => { e.preventDefault(); const v = $('#cin').value.trim(); if (v) { sendChat(v); $('#cin').value = ''; } };
    $('.emo').onclick = (e) => { const b = e.target.closest('button'); if (b) sendChat(b.dataset.e, true); };
  }
}
function buildSquares() {
  const sq = $('#squares'); sq.replaceChildren();
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const file = G.flipped ? 7 - c : c, rank_ = G.flipped ? r : 7 - r;
    sq.append(h(`<div class="sq ${(file + rank_) % 2 === 1 ? 'l' : ''}" data-sq="${'abcdefgh'[file] + (rank_ + 1)}">${c === 0 ? `<i class="r">${rank_ + 1}</i>` : ''}${r === 7 ? `<i class="f">${'abcdefgh'[file]}</i>` : ''}</div>`));
  }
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
  D().board().flat().forEach((p) => {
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
function undoInfo() {
  const hist = G.chess.history({ verbose: true });
  if (G.over) return { ok: false, why: 'The game is over' };
  if (G.mode === 'ai') {
    if (G.thinking) return { ok: false, why: `Wait for ${NAME} to move` };
    if (hist.length < (G.color === 'w' ? 1 : 2)) return { ok: false, why: 'No moves to undo yet' };
    return { ok: true, why: 'Undo your last move' };
  }
  if (!hist.some((m) => m.color === G.color)) return { ok: false, why: 'You have not made a move yet' };
  if (G.tbPending) return { ok: false, why: 'Waiting for your friend to answer' };
  if (!net?.conn?.open) return { ok: false, why: 'Your friend is disconnected' };
  return { ok: true, why: 'Ask your friend to take back your last move' };
}
function refresh() {
  const c = D(), hist = c.history({ verbose: true });
  document.querySelectorAll('.sq').forEach((s) => s.classList.remove('last', 'sel', 'leg', 'cp', 'cpx', 'chk'));
  const q = (s) => $(`.sq[data-sq="${s}"]`);
  const lm = hist[hist.length - 1];
  if (lm) { q(lm.from)?.classList.add('last'); q(lm.to)?.classList.add('last'); }
  if (c.inCheck()) { const k = c.board().flat().find((p) => p && p.type === 'k' && p.color === c.turn()); if (k) q(k.square).classList.add('chk'); }
  if (G.sel) {
    q(G.sel)?.classList.add('sel');
    G.legal.forEach((m) => {
      const ep = m.flags.includes('e');
      if (m.captured || ep) { q(m.to)?.classList.add('cp'); if (ep) q(m.to[0] + m.from[1])?.classList.add('cpx'); }
      else q(m.to)?.classList.add('leg');
    });
  }
  const capBy = { w: [], b: [] };
  hist.forEach((m) => { if (m.captured) capBy[m.color].push(m.captured); });
  const score = (a) => a.reduce((s, t) => s + VAL[t], 0), diff = score(capBy.w) - score(capBy.b);
  const capHtml = (col) => { const arr = capBy[col].slice().sort((a, b) => VAL[b] - VAL[a]); const d = col === 'w' ? diff : -diff; return arr.map((t) => `<img src="${PIECE(opp(col), t)}">`).join('') + (d > 0 ? `<span class="adv">+${d}</span>` : ''); };
  $('#capBot').innerHTML = capHtml(G.color); $('#capTop').innerHTML = capHtml(opp(G.color));
  const mv = $('#moves');
  if (mv) {
    let out = '';
    for (let i = 0; i < hist.length; i += 2) out += `<div class="mv"><span>${i / 2 + 1}.</span><span class="${i === hist.length - 1 ? 'cur' : ''}">${hist[i].san}</span><span class="${i + 1 === hist.length - 1 ? 'cur' : ''}">${hist[i + 1]?.san || ''}</span></div>`;
    mv.innerHTML = out; mv.scrollTop = mv.scrollHeight;
  }
  let st;
  if (G.mode === 'bvb') {
    const B = G.bvb; st = G.over ? G.over.title : B.busy ? `${G.bots[G.chess.turn()].name} is thinking…` : (B.playing ? 'Playing…' : 'Paused') + ` · move ${B.view} of ${B.plies.length}`;
  } else if (G.over) st = G.over.title;
  else if (G.mode === 'ai') st = G.thinking ? `${NAME} is thinking…` : (c.inCheck() ? 'Check! Your move' : 'Your move');
  else st = c.turn() === G.color ? (c.inCheck() ? 'Check! Your move' : 'Your move') : "Friend's move" + (c.inCheck() ? ' (in check)' : '');
  $('#status').textContent = st;
  if ($('#undo')) { const u = undoInfo(); $('#undo').disabled = !u.ok; $('#undo').title = u.why; }
  if ($('#draw')) $('#draw').disabled = !!G.over || hist.length < 2;
  if ($('#resign')) $('#resign').disabled = !!G.over;
  drawClocks();
}

/* ---------- input ---------- */
function sqAt(x, y) {
  const r = $('#board').getBoundingClientRect(); const c = Math.floor((x - r.left) / r.width * 8), rw = Math.floor((y - r.top) / r.height * 8);
  if (c < 0 || c > 7 || rw < 0 || rw > 7) return null;
  const file = G.flipped ? 7 - c : c, rank_ = G.flipped ? rw : 7 - rw; return 'abcdefgh'[file] + (rank_ + 1);
}
const canMove = () => G && G.mode !== 'bvb' && !G.over && !G.thinking && !G.tbPending && G.chess.turn() === G.color && !$('#modal');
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
function movesOf(res) {
  const moves = [{ from: res.from, to: res.to }];
  if (res.flags.includes('k')) moves.push({ from: 'h' + res.from[1], to: 'f' + res.from[1] });
  if (res.flags.includes('q')) moves.push({ from: 'a' + res.from[1], to: 'd' + res.from[1] });
  return moves;
}
function soundOf(res, over) {
  if (over) return 'end';
  if (G.chess.inCheck()) return 'check';
  if (res.flags.includes('p')) return 'promote';
  if (res.flags.includes('k') || res.flags.includes('q')) return 'castle';
  if (res.captured) return 'capture';
  return 'move';
}
function commit(mv, local, noAnim) {
  let res; try { res = G.chess.move(mv); } catch { return false; }
  G.sel = null; G.legal = [];
  renderBoard(movesOf(res), noAnim);
  if (!G.started) { G.started = true; } G.tick = Date.now(); G.drawOffered = false; $('#offer').replaceChildren();
  const over = G.chess.isGameOver();
  play(soundOf(res, over));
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
  if (G.chess.history().length >= 2) {
    const o = G.mode === 'ai' ? { vs: `${NAME} (${G.level})`, oppRating: rank.AI_RATING[G.level] } : { vs: G.opp?.name || 'Friend', oppRating: G.opp?.rating || 1200 };
    G.over.rating = rank.record({ ...o, mode: G.mode, score: !winner ? 0.5 : winner === me ? 1 : 0 });
  }
  if (reason !== 'Checkmate') play('end');
  refresh();
  if (G.mode === 'ai') bubble(say(!winner ? 'draw' : winner === me ? 'lose' : reason === 'Checkmate' ? 'win' : reason === 'Resignation' ? 'resign' : 'win'));
  setTimeout(() => showOver(icon), 700);
}
function showOver(icon) {
  if (!G?.over) return;
  const o = G.over, ai = G.mode === 'ai', r = o.rating;
  const sub = o.winner ? `${o.reason} · ${cname(o.winner)} wins` : o.reason;
  const m = modal(`<div class="big">${icon || '🏁'}</div><h2>${o.title}</h2><p style="margin-bottom:${r ? 8 : 18}px">${sub}</p>
    ${r ? `<p class="rt">Rating ${r.before} → <b>${r.after}</b> <span style="color:${r.delta >= 0 ? 'var(--good)' : 'var(--bad)'}">(${r.delta >= 0 ? '+' : ''}${r.delta})</span></p>` : ''}<div class="row">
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
  if (!undoInfo().ok) return; const c = G.chess;
  c.undo(); if (c.turn() !== G.color && c.history().length) c.undo();
  G.sel = null; G.legal = []; renderBoard([], true); refresh(); bubble(say('undo')); maybeAI();
}
/* takeback (friend mode) */
function takeback() {
  if (!undoInfo().ok) return;
  const hist = G.chess.history({ verbose: true }); let i = hist.length - 1; while (i >= 0 && hist[i].color !== G.color) i--;
  const plies = hist.length - i; G.tbPending = true; send({ t: 'tb', plies, len: hist.length }); toast('Takeback request sent'); refresh();
}
function undoPlies(n) { for (let i = 0; i < n; i++) G.chess.undo(); G.sel = null; G.legal = []; G.over = false; renderBoard([], true); refresh(); }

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

/* ---------- bot vs bot ---------- */
const SPEED = { Slow: 3500, Normal: 1800, Fast: 300 };
const viewChess = (k) => { const c = new Chess(); G.chess.history().slice(0, k).forEach((s) => c.move(s)); return c; };
function bvbShow(k, animate) {
  const B = G.bvb, prev = B.view; B.view = k; G.disp = k === B.plies.length ? null : viewChess(k);
  const mvs = animate && k === prev + 1 ? B.plies[k - 1].mvs : [];
  renderBoard(mvs, !mvs.length); refresh(); renderComm();
  const e = k ? B.plies[k - 1] : null, w = e ? e.comm.evalW : 0;
  const pct = 50 + 50 * (2 / (1 + Math.exp(-w / 220)) - 1);
  $('#ew').style.width = pct + '%'; $('#evtxt').textContent = fmtEval(w);
  const op = [...B.plies.slice(0, k)].reverse().find((p) => p.opening)?.opening;
  $('#opening').innerHTML = `Opening: <b>${op ? `${op.name} (${op.eco})` : k ? 'Out of book' : 'Starting position'}</b>`;
  if (e) play(e.sound);
}
function renderComm() {
  const B = G.bvb, box = $('#comm');
  box.innerHTML = B.plies.slice(0, B.view).map((p, i) => `<div class="ce ${p.comm.cls} ${i === B.view - 1 ? 'cur' : ''}"><div class="ch"><span>${Math.floor(i / 2) + 1}${i % 2 ? '…' : '.'} <b>${esc(G.bots[p.mover].name)}</b> plays <b>${esc(p.san)}</b></span><span class="tag ${p.comm.cls}">${p.comm.title}</span></div>
    ${p.comm.op ? `<div class="op">📖 ${esc(p.comm.op)}</div>` : ''}<div class="cw">${esc(p.comm.what)}</div><div class="cy">${esc(p.comm.why)}</div><div class="cv">${p.comm.evalText}${p.bestSan !== p.san ? ` · engine's choice: ${esc(p.bestSan)} (${fmtEval(p.bestEvalW)})` : ''}</div></div>`).join('') || `<div class="net" style="padding:10px">Pick a speed and watch! After each move you'll see what it does, whether it was good, and the opening name.</div>`;
  box.scrollTop = box.scrollHeight;
}
function bvbToggle() {
  const B = G.bvb; B.playing = !B.playing; $('#pp').textContent = B.playing ? '⏸ Pause' : '▶ Play';
  clearTimeout(B.bt); if (B.playing) bvbTick(); refresh();
}
function bvbBack() {
  const B = G.bvb; if (B.view === 0) return; clearTimeout(B.bt); B.playing = false; $('#pp').textContent = '▶ Play'; bvbShow(B.view - 1, false);
}
function bvbSchedule() { const B = G.bvb; clearTimeout(B.bt); if (B.playing && !G.over) B.bt = setTimeout(() => bvbTick(), SPEED[B.speed]); }
async function bvbTick(manual) {
  const B = G.bvb; if (!B || B.busy) return;
  if (B.view < B.plies.length) { bvbShow(B.view + 1, true); if (!manual || B.playing) bvbSchedule(); return; }
  if (G.over) return;
  const gid = G.gid, c = G.chess, fenB = c.fen(), side = c.turn(), bot = G.bots[side];
  B.busy = true; refresh();
  if (!B.A) { B.A = await engine.analyse(fenB); if (!G || G.gid !== gid) return; }
  const r = await engine.best(fenB, bot.level); if (!G || G.gid !== gid) return;
  let mv; try { mv = c.move({ from: r.move.slice(0, 2), to: r.move.slice(2, 4), promotion: r.move[4] }); } catch { B.busy = false; return; }
  const over = c.isGameOver(); let A2;
  if (over) A2 = { cp: c.isCheckmate() ? -3000 : 0, mate: c.isCheckmate() ? 0 : null };
  else { A2 = await engine.analyse(c.fen()); if (!G || G.gid !== gid) return; }
  let bestSan = mv.san;
  try { const t = new Chess(fenB), bm = B.A.move; bestSan = t.move({ from: bm.slice(0, 2), to: bm.slice(2, 4), promotion: bm[4] }).san; } catch { }
  const sans = c.history(), opening = findOpening(sans), prevOpening = findOpening(sans.slice(0, -1));
  const sgn = side === 'w' ? 1 : -1;
  const comm = explain(mv, { ply: sans.length, evalBefore: B.A.cp, evalAfter: -A2.cp, bestSan, mateThreat: A2.mate !== null && A2.mate < 0 && !over, opening, prevOpening });
  B.plies.push({ san: mv.san, from: mv.from, to: mv.to, mover: side, mvs: movesOf(mv), comm, bestSan, bestEvalW: B.A.cp * sgn, opening, sound: soundOf(mv, over) });
  B.A = A2; B.busy = false;
  if (B.view === B.plies.length - 1) bvbShow(B.plies.length, true); else { refresh(); }
  if (over) {
    const w = c.isCheckmate() ? opp(c.turn()) : null;
    G.over = { title: w ? `${G.bots[w].name} wins!` : 'Draw', reason: c.isCheckmate() ? 'Checkmate' : 'Draw', winner: w }; refresh();
    $('#comm').insertAdjacentHTML('beforeend', `<div class="ce best"><div class="ch"><b>🏁 ${esc(G.over.title)}</b></div><div class="cw">${w ? `${esc(G.bots[w].name)} delivers checkmate.` : 'The game ends in a draw.'} Press New to watch another one.</div></div>`);
    return;
  }
  bvbSchedule();
}

/* ---------- clocks ---------- */
const fmt = (s) => { if (s < 10) return s.toFixed(1); s = Math.ceil(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function tickClock() {
  if (!G || G.over || !G.time || !G.started) { G && (G.tick = Date.now()); return; }
  const now = Date.now(), t = G.chess.turn(); G.clocks[t] = Math.max(0, G.clocks[t] - (now - G.tick) / 1000); G.tick = now;
  drawClocks();
  if (G.clocks[t] < 20 && G.lowPlayed && !G.lowPlayed[t]) { G.lowPlayed[t] = true; play('low'); }
  const sec = Math.ceil(G.clocks[t]);
  if (G.clocks[t] > 0 && G.clocks[t] < 10 && sec !== G.lastLowBeat) { G.lastLowBeat = sec; play('low'); }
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
  if (G?.mode === 'friend') refresh();
}
const me = () => { const p = rank.getProfile(); return { name: p.name, rating: p.rating }; };
function setOpp(o) { if (!o?.name) return; net.opp = { name: String(o.name).slice(0, 20), rating: +o.rating || 1200 }; if (G) { G.opp = net.opp; const e = $('#nmTop'); if (e) e.textContent = G.opp.name; } }
function hostRoom() {
  teardownGame(); const id = 'novachess-' + rid(); const color = resolveColor(setup.color);
  net = { role: 'host', id, color, time: TIMES[setup.time], chat: [], unread: 0 };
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
  teardownGame(); net = { role: 'guest', id, tries: 0, chat: [], unread: 0 };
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
    if (net.role === 'guest') { c.send({ t: 'hello', ...me() }); setNet('ok', 'Connected'); }
    else setNet('ok', 'Friend connected');
  });
  c.on('data', onMsg);
  const lost = () => {
    if (net?.conn !== c) return;
    setNet('off', net.role === 'guest' ? 'Disconnected — trying to reconnect…' : 'Friend disconnected — waiting for them to reconnect…');
    if (G) { toast('Opponent disconnected'); G.tbPending = false; }
    if (net.role === 'guest') setTimeout(connectGuest, 1500);
  };
  c.on('close', lost); c.on('error', lost);
}
function onMsg(m) {
  if (m.t === 'hello' && net.role === 'host') {
    setOpp(m);
    if (!G) startGame({ mode: 'friend', color: net.color, time: net.time });
    setOpp(m);
    setNet('ok', 'Friend connected');
    send({ t: 'sync', gid: G.gid, hostColor: G.color, time: G.time, host: me(), moves: G.chess.history({ verbose: true }).map((x) => ({ from: x.from, to: x.to, promotion: x.promotion })), clocks: G.clocks, over: G.over });
    toast('Friend joined!');
  } else if (m.t === 'sync' && net.role === 'guest') {
    setOpp(m.host);
    if (G && G.gid === m.gid && G.chess.history().length === m.moves.length) { setNet('ok', 'Reconnected'); toast('Reconnected'); return; }
    startGame({ mode: 'friend', color: opp(m.hostColor), time: m.time, gid: m.gid, moves: m.moves, clocks: m.clocks });
    setNet('ok', 'Connected'); toast('Connected — game on!');
  } else if (m.t === 'chat') { addChat({ name: m.name || net.opp?.name || 'Friend', text: String(m.text).slice(0, 300), emoji: !!m.emoji, mine: false }); }
  else if (!G) return;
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
  else if (m.t === 'tb') {
    if (G.over || G.chess.history().length !== m.len) return send({ t: 'tbdec' });
    const md = modal(`<div class="big">↩️</div><h2 style="font-size:22px">Takeback request</h2><p>${esc(G.opp?.name || 'Your friend')} wants to take back their last move.</p><div class="row"><button class="btn" id="tba">Accept</button><button class="btn sec" id="tbd">Decline</button></div>`);
    $('#tba', md).onclick = () => { closeModal(); if (G.chess.history().length === m.len) { undoPlies(m.plies); send({ t: 'tbacc', plies: m.plies, len: m.len }); toast('Takeback accepted'); } else send({ t: 'tbdec' }); };
    $('#tbd', md).onclick = () => { closeModal(); send({ t: 'tbdec' }); };
  } else if (m.t === 'tbacc') {
    G.tbPending = false;
    if (G.chess.history().length === m.len) { undoPlies(m.plies); toast('Takeback accepted'); } else refresh();
  } else if (m.t === 'tbdec') { G.tbPending = false; toast('Takeback declined'); refresh(); }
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
/* chat */
function sendChat(text, emoji) { const name = myName(); send({ t: 'chat', name, text, emoji }); addChat({ name, text, emoji, mine: true }); }
function addChat(msg) {
  net.chat.push(msg);
  if (!msg.mine && (!chatOpen || document.hidden)) { net.unread++; updBadge(); }
  renderChat(); if (!msg.mine) play('move');
}
function updBadge() { const b = $('#badge'); if (!b) return; b.textContent = net.unread; b.classList.toggle('hide', !net.unread); }
function renderChat() {
  const l = $('#clist'); if (!l || !net) return;
  l.innerHTML = net.chat.map((m) => `<div class="cm ${m.mine ? 'mine' : ''}"><span class="cn">${esc(m.name)}</span><span class="${m.emoji ? 'ce2' : 'ct'}">${esc(m.text)}</span></div>`).join('') || '<div class="net">Say hi to your friend 👋</div>';
  l.scrollTop = l.scrollHeight; updBadge();
}

/* ---------- boot ---------- */
const mm = location.hash.match(/room=([\w-]+)/);
if (mm) joinRoom(mm[1]); else goHome();
window.addEventListener('hashchange', () => { const x = location.hash.match(/room=([\w-]+)/); if (x) joinRoom(x[1]); });
window.__chess = () => G;
