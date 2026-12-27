// Generates a full-campus aerial promo video (outputs/介休一中·全图航拍宣传片.webm)
// and verification screenshots in outputs/verify/.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const OUT_DIR = path.resolve('outputs');
const VER_DIR = path.join(OUT_DIR, 'verify');
const TMP_VID = path.join(OUT_DIR, 'tmp_vid');
fs.mkdirSync(VER_DIR, { recursive: true });
fs.mkdirSync(TMP_VID, { recursive: true });

const URL_BASE = process.env.CAMPUS_URL || 'http://127.0.0.1:8787';

function smooth(t) { return t * t * (3 - 2 * t); }
function lerp(a, b, t) { return a + (b - a) * t; }

async function setCam(page, tx, ty, tz, y, p, d) {
  await page.evaluate(({ tx, ty, tz, y, p, d }) => {
    target.set(tx, ty, tz);
    yaw = y; pitch = p; dist = d;
    dirty = true;
    render.render(scene, cam);
  }, { tx, ty, tz, y, p, d });
}

(async () => {
  let browser;
  try {
    browser = await chromium.launch({
      channel: process.env.BROWSER_CHANNEL || 'chrome',
      args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    });

    // 1) Verification screenshots context (fast, clean UI checks)
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const p = await ctx.newPage();
    p.on('pageerror', e => console.error('[pageerror]', e.message));

    await p.goto(URL_BASE + '/game', { timeout: 120000 });
    await p.waitForFunction(() => window.ready && typeof rtState !== 'undefined' && rtState.introShown, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await p.screenshot({ path: path.join(VER_DIR, 'intro_ui.jpg'), type: 'jpeg', quality: 90 });
    console.log('Saved intro_ui.jpg');

    // Enter campus directly (no gate!)
    await p.evaluate(() => {
      window.__campusAerialAllowed = true;
      rtEnterGame('aerial');
      rtSetTime(14.5, true);
      rtState.cfg.flow = false;
      document.exitPointerLock?.();
    });
    await p.waitForTimeout(1000);
    await p.screenshot({ path: path.join(VER_DIR, 'hud_top_checkin.jpg'), type: 'jpeg', quality: 90 });
    console.log('Saved hud_top_checkin.jpg');

    // Test check-in API validation and modal UI
    await p.click('#checkinBtn');
    await p.waitForTimeout(500);
    await p.fill('#ckName', '张明');
    await p.click('#ckSubmit');
    await p.waitForTimeout(500);
    await p.fill('#ckName', '李华');
    await p.fill('#ckClass', '647');
    await p.fill('#ckMessage', '介休一中越来越美了！');
    await p.click('#ckSubmit');
    await p.waitForTimeout(600);
    await p.screenshot({ path: path.join(VER_DIR, 'checkin_modal.jpg'), type: 'jpeg', quality: 90 });
    console.log('Saved checkin_modal.jpg');
    await p.click('#ckClose');
    await p.waitForTimeout(200);

    // Hide HUD for clean architectural verification shots
    await p.evaluate(() => rtSetHudless(true));
    await p.waitForTimeout(200);

    // Semicircular hall behind 报告厅 (east side, mid = -116.5, semiCx = 78)
    await setCam(p, 74, 3, -116.5, -0.55, 1.08, 42);
    await p.waitForTimeout(450);
    await p.screenshot({ path: path.join(VER_DIR, 'semicircle_top.jpg'), type: 'jpeg', quality: 90 });
    console.log('Saved semicircle_top.jpg');

    await setCam(p, 73, 3.5, -116.5, -1.35, 0.32, 34);
    await p.waitForTimeout(450);
    await p.screenshot({ path: path.join(VER_DIR, 'semicircle_side.jpg'), type: 'jpeg', quality: 90 });
    console.log('Saved semicircle_side.jpg');

    // Upgraded materials & sky shot over auditorium / ginkgo plaza
    await setCam(p, 0, 6, -52, 0.18, 0.24, 78);
    await p.waitForTimeout(450);
    await p.screenshot({ path: path.join(VER_DIR, 'campus_materials.jpg'), type: 'jpeg', quality: 90 });
    console.log('Saved campus_materials.jpg');

    await ctx.close();

    // 2) Full-campus aerial promo video recording
    const vctx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: TMP_VID, size: { width: 1280, height: 720 } }
    });
    const vp = await vctx.newPage();
    vp.on('pageerror', e => console.error('[video pageerror]', e.message));
    await vp.goto(URL_BASE + '/game', { timeout: 120000 });
    await vp.waitForFunction(() => window.ready && typeof rtState !== 'undefined' && rtState.introShown, null, { timeout: 90000 });
    await vp.evaluate(() => {
      window.__campusAerialAllowed = true;
      rtEnterGame('aerial');
      rtSetTime(14.8, true);
      rtState.cfg.flow = false;
      rtSetHudless(true);
      document.exitPointerLock?.();
    });
    await vp.waitForTimeout(1000);

    // Keyframe sequence: [tx, ty, tz, yaw, pitch, dist]
    const shots = [
      // 1. Main gate & flagpole approach
      { from: [0, 6, -20, 0.0, 0.22, 92], to: [0, 7, -50, 0.12, 0.26, 78], steps: 26 },
      // 2. Sweep around auditorium & east teaching courtyard
      { from: [0, 7, -50, 0.12, 0.26, 78], to: [60, 5, -96, -0.45, 0.50, 72], steps: 26 },
      // 3. Showcase new semicircular building behind 报告厅
      { from: [60, 5, -96, -0.45, 0.50, 72], to: [74, 3.5, -116.5, -1.25, 0.42, 42], steps: 24 },
      { from: [74, 3.5, -116.5, -1.25, 0.42, 42], to: [74, 3.5, -116.5, -0.35, 0.92, 48], steps: 22 },
      // 4. Glide across campus to athletic field & 100m straight
      { from: [74, 3.5, -116.5, -0.35, 0.92, 48], to: [-15, 6, -185, 0.42, 0.34, 130], steps: 28 },
      // 5. Pull up to grand full-campus panorama
      { from: [-15, 6, -185, 0.42, 0.34, 130], to: [0, 8, -108, -0.18, 0.62, 235], steps: 28 }
    ];

    for (const s of shots) {
      for (let i = 0; i < s.steps; i++) {
        const t = smooth(i / (s.steps - 1));
        await setCam(
          vp,
          lerp(s.from[0], s.to[0], t),
          lerp(s.from[1], s.to[1], t),
          lerp(s.from[2], s.to[2], t),
          lerp(s.from[3], s.to[3], t),
          lerp(s.from[4], s.to[4], t),
          lerp(s.from[5], s.to[5], t)
        );
        await vp.waitForTimeout(80);
      }
    }
    const vid = vp.video();
    await vctx.close();
    const rawPath = await vid.path();
    const finalPath = path.join(OUT_DIR, '介休一中·全图航拍宣传片.webm');
    fs.copyFileSync(rawPath, finalPath);
    fs.rmSync(TMP_VID, { recursive: true, force: true });
    console.log('Saved promo video:', finalPath, (fs.statSync(finalPath).size / 1048576).toFixed(2), 'MB');

    // 3) Admin UI screenshot
    const actx = await browser.newContext({ viewport: { width: 1280, height: 780 } });
    const ap = await actx.newPage();
    await ap.goto(URL_BASE + '/admin', { timeout: 60000 });
    await ap.waitForTimeout(600);
    await ap.screenshot({ path: path.join(VER_DIR, 'admin_console.jpg'), type: 'jpeg', quality: 90 });
    console.log('Saved admin_console.jpg');
    await actx.close();
  } finally {
    await browser?.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
