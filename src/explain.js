import { Chess } from 'chess.js';
const N = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const CENTER = ['d4', 'e4', 'd5', 'e5'];
const DIRS = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
DIRS.q = [...DIRS.b, ...DIRS.r];
const sq = (f, r) => (f < 0 || f > 7 || r < 0 || r > 7 ? null : 'abcdefgh'[f] + (r + 1));
export const fmtEval = (cp) => (Math.abs(cp) >= 2900 ? (cp > 0 ? '+M' : '-M') : (cp >= 0 ? '+' : '') + (cp / 100).toFixed(2));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const cl = (x) => Math.max(-1000, Math.min(1000, x));

function pins(pos, mv, me, en) {
  const out = []; if (!DIRS[mv.piece] || mv.piece === 'p') return out;
  const f0 = mv.to.charCodeAt(0) - 97, r0 = +mv.to[1] - 1;
  for (const [df, dr] of DIRS[mv.piece]) {
    let f = f0 + df, r = r0 + dr, first = null;
    while (sq(f, r)) {
      const p = pos.get(sq(f, r));
      if (p) {
        if (p.color === me) break;
        if (!first) first = { ...p, at: sq(f, r) };
        else { if (first.type !== 'k' && (p.type === 'k' || V[p.type] > V[first.type])) out.push(`pins the ${N[first.type]} on ${first.at} to the ${N[p.type]}`); break; }
      }
      f += df; r += dr;
    }
  }
  return out;
}

// ctx: {ply, evalBefore (mover view, cp), evalAfter (mover view, cp), bestSan, bestEval, mateThreat, opening, prevOpening}
export function explain(mv, ctx) {
  const bef = new Chess(mv.before), aft = new Chess(mv.after);
  const me = mv.color, en = me === 'w' ? 'b' : 'w', pn = N[mv.piece], what = [];
  const back = me === 'w' ? '1' : '8';
  if (mv.flags.includes('k') || mv.flags.includes('q')) what.push(`Castles ${mv.flags.includes('k') ? 'kingside' : 'queenside'}: the king hides behind its pawns and the rook joins the game.`);
  else if (mv.promotion) what.push(`Promotes the pawn to a ${N[mv.promotion]}! A pawn that reaches the far side becomes a stronger piece.`);
  else if (mv.captured) {
    if (mv.flags.includes('e')) what.push('Captures a pawn "en passant", a special pawn capture that is only allowed right after the enemy pawn jumps two squares.');
    else {
      const recap = aft.attackers(mv.to, en).length > 0, vc = V[mv.captured], vp = V[mv.piece];
      let t = `Takes the ${N[mv.captured]} on ${mv.to} with the ${pn}.`;
      if (!recap) t += ' Nothing can take back, so this is free material.';
      else if (vc === vp) t += ' The opponent can recapture, so it is an even trade.';
      else if (vc > vp) t += ' Even if it is recaptured, this wins material.';
      else t += ' The opponent can recapture and it costs a more valuable piece, which is risky.';
      what.push(t);
    }
  } else if ('nb'.includes(mv.piece) && mv.from[1] === back && ctx.ply <= 24) {
    const e = CENTER.filter((c) => aft.attackers(c, me).includes(mv.to));
    what.push(`Develops the ${pn} to ${mv.to}, getting a piece into the game${e.length ? ' where it eyes the center' : ''}.`);
  } else if (mv.piece === 'p') {
    if (CENTER.includes(mv.to)) what.push(`Pushes a pawn to ${mv.to}, claiming space in the center. Controlling the center gives your pieces more room.`);
    else if (['c4', 'c5', 'f4', 'f5'].includes(mv.to) || (mv.piece === 'p' && ctx.ply <= 10)) what.push(`Moves a pawn to ${mv.to}, gaining space and opening lines for the pieces behind it.`);
    else what.push(`Advances the pawn to ${mv.to}, gaining space.`);
  } else if (mv.piece === 'q' && ctx.ply <= 10) what.push('Brings the queen out very early. It is powerful but can get chased around by lesser pieces.');
  else if (mv.piece === 'r') {
    const file = mv.to[0]; let pawns = 0; for (let r = 1; r <= 8; r++) { const p = aft.get(file + r); if (p && p.type === 'p') pawns++; }
    what.push(pawns === 0 ? `Places the rook on the open ${file}-file, where nothing blocks it.` : `Moves the rook to ${mv.to}.`);
  } else if (mv.piece === 'k') what.push(`Moves the king to ${mv.to}.`);
  else {
    const e = CENTER.filter((c) => aft.attackers(c, me).includes(mv.to));
    what.push(`Repositions the ${pn} to ${mv.to}${e.length ? ' to influence the center' : ''}.`);
  }
  if (mv.san.includes('#')) what.push('Checkmate! The king is attacked and has no escape.');
  else if (mv.san.includes('+')) what.push('That is check, so the opponent must deal with it immediately.');
  // threats / forks
  const targets = [];
  for (const row of aft.board()) for (const p of row) {
    if (!p || p.color !== en || p.type === 'k') continue;
    if (aft.attackers(p.square, me).includes(mv.to) && mv.piece !== 'k') {
      const loose = aft.attackers(p.square, en).length === 0;
      if (loose || V[p.type] > V[mv.piece]) targets.push({ ...p, loose });
    }
  }
  const checkN = mv.san.includes('+') ? 1 : 0;
  if (!mv.san.includes('#')) {
    if (targets.length + checkN >= 2) what.push(`It is a fork: the ${pn} attacks ${[checkN ? 'the king' : null, ...targets.map((t) => `the ${N[t.type]} on ${t.square}`)].filter(Boolean).join(' and ')} at once.`);
    else if (targets.length === 1) what.push(`It now attacks the ${N[targets[0].type]} on ${targets[0].square}${targets[0].loose ? ', which is not defended' : ', which is worth more than the attacker'}.`);
  }
  for (const s of pins(aft, mv, me, en)) what.push(`It ${s}, so that piece is stuck.`);
  // defending
  const was = (p, b) => b.attackers(p.square, en).length > 0 && b.attackers(p.square, me).length === 0;
  for (const row of bef.board()) for (const p of row) {
    if (!p || p.color !== me || p.type === 'k' || p.square === mv.from) continue;
    if (was(p, bef) && aft.attackers(p.square, me).length > 0 && !mv.captured) { what.push(`It also defends the ${N[p.type]} on ${p.square}, which was under attack.`); break; }
  }
  if (ctx.mateThreat && !mv.san.includes('#')) what.push('It threatens checkmate on the next move!');
  // verdict from engine
  const loss = Math.round(cl(ctx.evalBefore) - cl(ctx.evalAfter));
  const bestPlayed = ctx.bestSan === mv.san;
  let title, cls;
  if (mv.san.includes('#')) { title = 'Checkmate'; cls = 'best'; }
  else if (bestPlayed) { title = 'Best move'; cls = 'best'; }
  else if (loss <= 15) { title = 'Excellent'; cls = 'best'; }
  else if (loss <= 50) { title = 'Good'; cls = 'good'; }
  else if (loss <= 100) { title = 'Inaccuracy'; cls = 'inacc'; }
  else if (loss <= 250) { title = 'Mistake'; cls = 'mistake'; }
  else { title = 'Blunder'; cls = 'blunder'; }
  if (ctx.opening && ctx.ply <= 16 && loss <= 50 && !bestPlayed) { title = 'Book move'; cls = 'best'; }
  const sgn = me === 'w' ? 1 : -1;
  const evW0 = ctx.evalBefore * sgn, evW1 = ctx.evalAfter * sgn;
  let why;
  if (title === 'Checkmate') why = 'Game over, the best result possible.';
  else if (bestPlayed) why = 'This is also the engine\'s top choice. Nicely played.';
  else if (cls === 'best' || cls === 'good') why = `Solid. The engine slightly prefers ${ctx.bestSan}, but this keeps the position healthy.`;
  else {
    why = `${title}, better was ${ctx.bestSan}. The position got ${Math.abs(loss) / 100 > 1 ? 'much ' : ''}worse for ${me === 'w' ? 'White' : 'Black'} (about ${(loss / 100).toFixed(1)} pawns).`;
    if (!mv.captured && aft.attackers(mv.to, en).length > 0 && (aft.attackers(mv.to, me).length === 0)) why += ` The ${pn} on ${mv.to} can now simply be captured.`;
  }
  const op = ctx.opening && (!ctx.prevOpening || ctx.prevOpening.name !== ctx.opening.name) ? `Opening: ${ctx.opening.name} (${ctx.opening.eco})` : '';
  return { title, cls, what: what.map(cap).join(' '), why, evalText: `Eval ${fmtEval(evW0)} → ${fmtEval(evW1)}`, evalW: evW1, op, loss };
}
