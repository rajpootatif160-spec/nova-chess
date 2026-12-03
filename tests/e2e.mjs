import { chromium } from 'playwright';
const URL = process.env.URL || 'http://localhost:4173/';
const SH = '/workspace/ai-chess-shots/';
const log = (...a) => console.log('[test]', ...a);
const b = await chromium.launch();
const sqc = async (p, sq) => { const r = await p.locator(`.sq[data-sq="${sq}"]`).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
const click = async (p, sq) => { const c = await sqc(p, sq); await p.mouse.click(c.x, c.y); };
const drag = async (p, a, z) => { const A = await sqc(p, a), Z = await sqc(p, z); await p.mouse.move(A.x, A.y); await p.mouse.down(); await p.mouse.move((A.x + Z.x) / 2, (A.y + Z.y) / 2, { steps: 5 }); await p.mouse.move(Z.x, Z.y, { steps: 5 }); await p.mouse.up(); };
const hist = (p) => p.evaluate(() => window.__chess()?.chess.history());
const waitLen = (p, n, t = 20000) => p.waitForFunction((n) => (window.__chess()?.chess.history().length || 0) >= n, n, { timeout: t });
const errs = [];
// ---- AI
{
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } }); const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(URL); await p.screenshot({ path: SH + '0-home.png' });
  await p.click('.chip[data-v="Easy"]'); await p.click('.chip[data-v="white"]'); await p.click('.chip[data-v="10+0"]'); await p.click('#go');
  await p.waitForSelector('.pc'); log('pieces on board:', await p.locator('.pc').count());
  await click(p, 'e2'); log('legal-move dots after selecting e2:', await p.locator('.sq.leg').count());
  await click(p, 'e4'); await waitLen(p, 2); log('AI reply (Easy) -> history', JSON.stringify(await hist(p)));
  log('Nova says:', await p.textContent('#say'));
  await drag(p, 'g1', 'f3'); await waitLen(p, 4); log('drag-drop g1-f3 worked, AI replied -> history', JSON.stringify(await hist(p)));
  await p.waitForTimeout(800); await p.screenshot({ path: SH + '1-desktop-ai-game.png' });
  await p.click('#undo'); log('after undo history', JSON.stringify(await hist(p)));
  await p.click('#resign', { noWaitAfter: true }).catch(() => { });
  await ctx.close();
}
{ // master reply + black side
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } }); const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
  await p.goto(URL); await p.click('.chip[data-v="Master"]'); await p.click('.chip[data-v="black"]'); await p.click('#go');
  await waitLen(p, 1); log('Master as white opened with', JSON.stringify(await hist(p)), '; I am black, board flipped:', await p.evaluate(() => window.__chess().flipped));
  const t0 = Date.now(); await click(p, 'e7'); await click(p, 'e5'); await waitLen(p, 3, 30000); log('Master replied in', Date.now() - t0, 'ms ->', JSON.stringify(await hist(p)));
  await p.click('#resign'); await p.waitForSelector('.mbox h2'); log('resign modal:', await p.textContent('.mbox h2'));
  await ctx.close();
}
// ---- Friend
{
  const c1 = await b.newContext({ viewport: { width: 1280, height: 860 } }), c2 = await b.newContext({ viewport: { width: 1280, height: 860 } });
  const a = await c1.newPage(), f = await c2.newPage(); a.on('pageerror', (e) => errs.push(String(e))); f.on('pageerror', (e) => errs.push(String(e)));
  await a.goto(URL); await a.click('.tab[data-t="friend"]'); await a.click('.chip[data-v="white"]'); await a.click('.chip[data-v="5+0"]'); await a.click('#go');
  await a.waitForFunction(() => document.querySelector('#lnk')?.value.includes('#room='), null, { timeout: 30000 });
  const link = await a.inputValue('#lnk'); log('share link:', link);
  await a.waitForFunction(() => document.querySelector('#lobbyState')?.textContent.includes('Waiting'), null, { timeout: 5000 });
  await a.screenshot({ path: SH + '2-desktop-friend-lobby.png' });
  const rewritten = link.replace(/^https?:\/\/[^#]*/, URL);
  await f.goto(rewritten); await f.waitForSelector('.pc', { timeout: 30000 }); await a.waitForSelector('.pc', { timeout: 15000 });
  log('both in game. host flipped:', await a.evaluate(() => window.__chess().flipped), 'guest flipped:', await f.evaluate(() => window.__chess().flipped), 'guest color:', await f.evaluate(() => window.__chess().color));
  await click(a, 'e2'); await click(a, 'e4'); await waitLen(f, 1); log('host e4 synced to guest ->', JSON.stringify(await hist(f)));
  await click(f, 'e7'); await click(f, 'e5'); await waitLen(a, 2); log('guest e5 synced to host ->', JSON.stringify(await hist(a)));
  // reconnect test: guest reloads page with same link
  await f.reload(); await f.waitForSelector('.pc', { timeout: 30000 }); await waitLen(f, 2); log('guest reloaded & resynced history', JSON.stringify(await hist(f)));
  await click(a, 'f1'); await click(a, 'c4'); await waitLen(f, 3); await click(f, 'b8'); await click(f, 'c6'); await waitLen(a, 4);
  await click(a, 'd1'); await click(a, 'h5'); await waitLen(f, 5); await click(f, 'g8'); await click(f, 'f6'); await waitLen(a, 6);
  await click(a, 'h5'); await click(a, 'f7'); await waitLen(f, 7);
  await a.waitForSelector('.mbox h2', { timeout: 5000 }); await f.waitForSelector('.mbox h2');
  log('scholar mate: host modal =', await a.textContent('.mbox h2'), '|', await a.textContent('.mbox p'), '| guest modal =', await f.textContent('.mbox h2'));
  await a.screenshot({ path: SH + '3-desktop-game-over.png' });
  // rematch
  await a.click('#rem'); await f.click('#rem'); await f.waitForFunction(() => window.__chess().chess.history().length === 0 && !window.__chess().over);
  log('rematch: colors swapped. host color', await a.evaluate(() => window.__chess().color), 'guest color', await f.evaluate(() => window.__chess().color));
  await c1.close(); await c2.close();
}
{ // mobile
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const p = await ctx.newPage();
  await p.goto(URL); await p.click('.chip[data-v="Medium"]'); await p.click('.chip[data-v="white"]'); await p.click('#go'); await p.waitForSelector('.pc');
  await click(p, 'd2'); await click(p, 'd4'); await waitLen(p, 2, 20000); await p.waitForTimeout(700);
  const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); log('mobile horizontal overflow px:', ov);
  await p.screenshot({ path: SH + '4-mobile-ai-game.png' }); await ctx.close();
}
log('page errors:', errs.length, errs.join('|'));
await b.close();
