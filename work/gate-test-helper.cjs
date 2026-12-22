/* 回归测试专用：起临时准入平台、登记一个测试学生、返回带 gateToken 的游戏 URL。
   被测页面仍走完整的入校登记/准入校验，不跳过 gate。 */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const sleep = ms => new Promise(r => setTimeout(r, ms));
function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
}
async function startTestGate() {
  const port = await freePort();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jxyz-gate-test-'));
  const game = path.resolve(__dirname, '..', 'outputs', '介休一中·校园漫游.html');
  const serverPath = path.resolve(__dirname, '..', 'platform', 'server.cjs');
  const child = spawn(process.execPath, [serverPath], {
    env: Object.assign({}, process.env, { PORT: String(port), HOST: '127.0.0.1', CAMPUS_DATA_DIR: dataDir, CAMPUS_GAME_HTML: game }),
    stdio: 'ignore', windowsHide: true
  });
  const base = 'http://127.0.0.1:' + port;
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try { const r = await fetch(base + '/api/health'); if (r.ok) { ready = true; break; } } catch (e) {}
    await sleep(100);
  }
  if (!ready) { try { child.kill(); } catch (e) {} throw new Error('测试准入平台没有启动'); }
  const r = await fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: '回归测试', className: '647测试班' }) });
  const data = await r.json();
  if (!r.ok || !data.token) { try { child.kill(); } catch (e) {} throw new Error('测试学生登记失败：' + r.status); }
  return {
    base: base, token: data.token, gameUrl: base + '/game?gateToken=' + encodeURIComponent(data.token),
    async stop() {
      try { child.kill(); } catch (e) {}
      await sleep(180);
      try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch (e) {}
    }
  };
}
module.exports = { startTestGate };
