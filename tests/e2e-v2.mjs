import { chromium } from 'playwright';
const URL = process.env.URL || 'http://localhost:4173/';
const SH = '/workspace/ai-chess-shots/';
const log = (...a) => console.log('[v2]', ...a);
const b = await chromium.launch(); const errs = [];
const mk = async (o = {}) => { const c = await b.newContext({ viewport: { width: 1280, height: 860 }, ...o }); const p = await c.newPage(); p.on('pageerror', (e) => errs.push(String(e))); return [c, p]; };
const sqc = async (p, sq) => { const r = await p.locator(`.sq[data-sq="${sq}"]`).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
const click = async (p, sq) => { const c = await sqc(p, sq); await p.mouse.click(c.x, c.y); };
const mv = async (p, a, z) => { await click(p, a); await click(p, z); };
const hist = (p) => p.evaluate(() => window.__chess()?.chess.history());
const waitLen = (p, n, t = 20000) => p.waitForFunction((n) => (window.__chess()?.chess.history().length || 0) === n, n, { timeout: t });
// ---------- themes + rankings + AI undo
{
  const [c, p] = await mk(); await p.goto(URL);
  await p.click('#theme'); await p.waitForSelector('#bgrid');
  log('board themes offered:', await p.locator('#bgrid .th').count(), '| piece sets:', await p.locator('#pgrid .th').count());
  await p.click('[data-b="neon"]'); await p.click('[data-p="merida"]');
  log('after picking neon+merida: --light =', await p.evaluate(() => document.body.style.getPropertyValue('--light')), '| localStorage', await p.evaluate(() => localStorage.getItem('board') + '/' + localStorage.getItem('pieceset')));
  await p.screenshot({ path: SH + 'v2-theme-picker.png' }); await p.click('#done');
  await p.reload(); await p.click('.chip[data-v="Easy"]'); await p.click('.chip[data-v="white"]'); await p.click('#go'); await p.waitForSelector('.pc');
  log('persisted after reload: pieces img uses', (await p.locator('.pc').first().evaluate((e) => e.style.backgroundImage)).slice(0, 40), '| body board', await p.evaluate(() => document.body.dataset.board));
  const u0 = await p.evaluate(() => [document.querySelector('#undo').disabled, document.querySelector('#undo').title]); log('Undo before any move: disabled=%s title="%s"', ...u0);
  const r0 = await p.evaluate(() => JSON.parse(localStorage.getItem('novachess.profiles.v1')).profiles); const name = Object.keys(r0)[0]; log('rating before:', r0[name].rating, 'games', r0[name].games);
  await mv(p, 'e2', 'e4'); await waitLen(p, 2);
  const u1 = await p.evaluate(() => [document.querySelector('#undo').disabled, document.querySelector('#undo').title]); log('Undo after move: disabled=%s title="%s"', ...u1);
  await mv(p, 'g1', 'f3'); await waitLen(p, 4); await p.click('#undo'); log('AI undo -> history', JSON.stringify(await hist(p)));
  await p.once('dialog', (d) => d.accept()); await p.click('#resign'); await p.waitForSelector('.rt');
  log('game-over modal rating line:', await p.textContent('.rt'));
  const r1 = await p.evaluate(() => JSON.parse(localStorage.getItem('novachess.profiles.v1')).profiles); log('rating after:', r1[name].rating, 'games', r1[name].games, 'losses', r1[name].losses);
  await p.click('#menu'); await p.click('#rk'); await p.waitForSelector('.lb'); log('rankings rows:', await p.locator('.lb tr').count() - 1, '| recent:', (await p.textContent('.recent')).trim());
  await p.screenshot({ path: SH + 'v2-rankings.png' }); await c.close();
}
// ---------- bot vs bot
{
  const [c, p] = await mk(); await p.goto(URL); await p.click('.tab[data-t="bvb"]');
  await p.click('.chip[data-k="botW"][data-v="Medium"], [data-k="botW"] .chip[data-v="Medium"]'); await p.click('[data-k="botB"] .chip[data-v="Easy"]'); await p.click('#go'); await p.waitForSelector('.pc');
  await p.selectOption('#speed', 'Fast');
  log('bvb: #undo elements =', await p.locator('#undo').count(), '(hidden in this mode) | step buttons:', await p.locator('#stepb').count(), await p.locator('#stepf').count());
  await p.waitForFunction(() => window.__chess().bvb.plies.length >= 8, null, { timeout: 90000 });
  await p.click('#pp'); await p.waitForTimeout(300);
  const n = await p.evaluate(() => window.__chess().bvb.plies.length); log('bvb plies played:', n);
  const ents = await p.locator('.ce').evaluateAll((es) => es.map((e) => e.innerText.replace(/\n/g, ' | ')));
  ents.slice(0, 4).forEach((e, i) => log(`commentary #${i + 1}:`, e)); log('commentary entries shown:', ents.length, '| opening:', await p.textContent('#opening'), '| eval:', await p.textContent('#evtxt'));
  const v0 = await p.evaluate(() => window.__chess().bvb.view); await p.click('#stepb'); const v1 = await p.evaluate(() => window.__chess().bvb.view); await p.click('#stepf'); const v2 = await p.evaluate(() => window.__chess().bvb.view); log('step back/forward view:', v0, '->', v1, '->', v2);
  await p.screenshot({ path: SH + 'v2-bot-vs-bot.png' }); await c.close();
}
// ---------- friend: glow, chat, takeback
{
  const [c1, a] = await mk(); const [c2, f] = await mk({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await a.goto(URL); await a.click('.tab[data-t="friend"]'); await a.click('.chip[data-v="white"]'); await a.click('#go');
  await a.waitForFunction(() => document.querySelector('#lnk')?.value.includes('#room='), null, { timeout: 30000 });
  const link = await a.inputValue('#lnk'); log('share link:', link);
  await f.goto(link.replace(/^https?:\/\/[^#]*/, URL)); await f.waitForSelector('.pc', { timeout: 30000 }); await a.waitForSelector('.pc');
  log('Takeback btn at start: label="%s" disabled=%s title="%s"', ...(await a.evaluate(() => { const u = document.querySelector('#undo'); return [u.textContent.trim(), u.disabled, u.title]; })));
  await mv(a, 'e2', 'e4'); await waitLen(f, 1); await mv(f, 'd7', 'd5'); await waitLen(a, 2);
  await click(a, 'e4'); log('regular capture glow: .sq.cp count =', await a.locator('.sq.cp').count(), '| plain dots (.leg) =', await a.locator('.sq.leg').count(), '| glow box-shadow:', (await a.locator('.sq.cp').first().evaluate((e) => getComputedStyle(e, '::after').boxShadow)).slice(0, 60));
  await mv(a, 'e4', 'e5'); await waitLen(f, 3); await mv(f, 'f7', 'f5'); await waitLen(a, 4);
  await click(a, 'e5'); const cpSq = await a.locator('.sq.cp').evaluateAll((e) => e.map((x) => x.dataset.sq)), cpx = await a.locator('.sq.cpx').evaluateAll((e) => e.map((x) => x.dataset.sq));
  log('en passant glow: target squares', JSON.stringify(cpSq), 'captured-pawn square', JSON.stringify(cpx));
  await a.waitForTimeout(600); const bb = await a.locator('#board').boundingBox(); await a.screenshot({ path: SH + 'v2-capture-glow.png', clip: { x: bb.x, y: bb.y, width: bb.width, height: bb.height } });
  // chat
  await a.evaluate(() => { document.querySelector('.sq.sel')?.click?.(); });
  log('guest (mobile) chat collapsed:', await f.evaluate(() => document.querySelector('#chat').classList.contains('closed')));
  await a.fill('#cin', 'Good luck, have fun!'); await a.press('#cin', 'Enter');
  await f.waitForFunction(() => !document.querySelector('#badge').classList.contains('hide')); log('mobile unread badge:', await f.textContent('#badge'));
  await f.screenshot({ path: SH + 'v2-mobile-chat-badge.png' });
  await f.click('#chead'); log('guest sees host msg:', JSON.stringify(await f.locator('.cm').allInnerTexts()), '| badge hidden after open:', await f.evaluate(() => document.querySelector('#badge').classList.contains('hide')));
  await f.fill('#cin', 'Thanks! You too'); await f.press('#cin', 'Enter'); await f.click('.emo button[data-e="🔥"]');
  await a.waitForFunction(() => document.querySelectorAll('.cm').length >= 3);
  log('host chat list:', JSON.stringify(await a.locator('.cm').allInnerTexts()));
  await a.screenshot({ path: SH + 'v2-friend-chat.png' });
  // takeback: host (white) history is 4 (even) so black to... a.turn=w. host takes back own last move (plies 2)
  const before = await hist(a); await a.click('#undo'); await f.waitForSelector('#tba'); log('guest sees takeback popup:', (await f.textContent('.mbox')).replace(/\s+/g, ' '));
  log('host Takeback btn while pending: disabled=%s title="%s"', ...(await a.evaluate(() => { const u = document.querySelector('#undo'); return [u.disabled, u.title]; })));
  await f.click('#tbd'); await a.waitForFunction(() => !document.querySelector('#undo').disabled); log('declined -> history unchanged', JSON.stringify(await hist(a)) === JSON.stringify(before), JSON.stringify(await hist(a)));
  await a.click('#undo'); await f.waitForSelector('#tba'); await f.click('#tba'); await waitLen(a, 2); await waitLen(f, 2);
  log('accepted -> host history', JSON.stringify(await hist(a)), '| guest history', JSON.stringify(await hist(f)));
  await c1.close(); await c2.close();
}
log('page errors:', errs.length, errs.join('|'));
await b.close();
