// Tests dist/index.html at the 4 target screen sizes.
// Fails on: console errors, outside network requests, horizontal overflow,
// or a connector / skill detail that does not open.
const { chromium } = require('playwright');
const path = require('path');
const url = 'file://' + path.resolve(__dirname, '..', 'dist', 'index.html');
const sizes = [['phone', 393, 852], ['tablet-portrait', 800, 1280], ['tablet-landscape', 1280, 800], ['desktop', 1440, 900]];
(async () => {
  const browser = await chromium.launch();
  let failed = false;
  for (const [name, w, h] of sizes) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1200, isMobile: name === 'phone' });
    const p = await ctx.newPage();
    const errs = [], reqs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) reqs.push(r.url()); });
    await p.goto(url); await p.waitForTimeout(2200);
    const nav = w < 600 ? '#nav-tab' : '#nav-side';
    const problems = [];
    try {
      await p.locator('#c-list .card').first().click(); await p.waitForTimeout(900);
      if (!(await p.locator('#detail .h3').textContent())) problems.push('connector detail empty');
      if (w < 1200) { await p.locator('#detail [data-close-detail]').click(); await p.waitForTimeout(600); }
      await p.locator(`${nav} [data-tab="skills"]`).click(); await p.waitForTimeout(1200);
      await p.locator('#s-list .card').first().click(); await p.waitForTimeout(900);
      if (!(await p.locator('#detail .h3').textContent())) problems.push('skill detail empty');
      if (w < 1200) { await p.locator('#detail [data-close-detail]').click(); await p.waitForTimeout(600); }
      await p.locator(`${nav} [data-tab="map"]`).click(); await p.waitForTimeout(1200);
      if (!(await p.locator('#mapbody .pl').count())) problems.push('map has no connectors');
    } catch (e) { problems.push('interaction failed: ' + e.message.split('\n')[0]); }
    const [sw, iw] = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    if (sw > iw) problems.push(`page wider than screen (${sw} > ${iw})`);
    if (errs.length) problems.push('console errors: ' + errs.join(' | '));
    if (reqs.length) problems.push('outside requests: ' + reqs.join(' | '));
    console.log((problems.length ? 'FAIL ' : 'ok   ') + name + (problems.length ? ': ' + problems.join('; ') : ''));
    if (problems.length) failed = true;
    await ctx.close();
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
