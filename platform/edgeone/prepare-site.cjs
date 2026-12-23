#!/usr/bin/env node
/*
 * 从仓库根目录运行：
 *   node platform/edgeone/prepare-site.cjs
 *
 * 生成 EdgeOne Pages 站点目录 platform/edgeone/site：
 *   - index.html：用 EDGEONE_ASSETS=1 构建的 5.25MB 页面（纹理/音乐走同域 /assets）
 *   - admin.html：复制 platform/admin.html
 *   - assets/*.jpg、assets/music.mp3：来自 work/ 的原始文件，不压缩
 * 云函数、.edgeone/project.json、package.json 已是仓库源文件，不改动。
 *
 * 注意：该命令会用“外部资源版”覆盖 outputs/介休一中·校园漫游.html。
 * 之后若要打 exe，请回到根目录重新运行正常构建：
 *   $env:CAMPUS_PLATFORM_URL='https://jxyz-campus.top'; node work\build.cjs
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..', '..');
const site = path.join(__dirname, 'site');
const outHtml = path.join(root, 'outputs', '介休一中·校园漫游.html');
const assetsDir = path.join(site, 'assets');

execFileSync(process.execPath, ['work/build.cjs'], {
  cwd: root,
  env: { ...process.env, EDGEONE_ASSETS: '1' },
  stdio: 'inherit'
});
if (!fs.existsSync(outHtml)) throw new Error('build output missing: ' + outHtml);
fs.mkdirSync(site, { recursive: true });
fs.copyFileSync(outHtml, path.join(site, 'index.html'));
fs.copyFileSync(path.join(root, 'platform', 'admin.html'), path.join(site, 'admin.html'));

fs.rmSync(assetsDir, { recursive: true, force: true });
fs.mkdirSync(assetsDir, { recursive: true });
const copied = [];
for (const name of fs.readdirSync(path.join(root, 'work'))) {
  if (/^[a-z0-9]+\.jpg$/i.test(name)) {
    fs.copyFileSync(path.join(root, 'work', name), path.join(assetsDir, name));
    copied.push(name);
  }
}
fs.copyFileSync(path.join(root, 'work', 'music.mp3'), path.join(assetsDir, 'music.mp3'));
copied.push('music.mp3');

const html = fs.readFileSync(path.join(site, 'index.html'), 'utf8');
const refs = [...new Set([...html.matchAll(/\/assets\/([A-Za-z0-9_.-]+)/g)].map(m => m[1]))].sort();
const missing = refs.filter(name => !fs.existsSync(path.join(assetsDir, name)));
if (missing.length) throw new Error('missing assets: ' + missing.join(', '));
for (const name of ['index.html', ...fs.readdirSync(assetsDir).map(n => path.join('assets', n))]) {
  const full = path.join(site, name);
  if (fs.statSync(full).size > 25 * 1024 * 1024) throw new Error('over EdgeOne 25MiB per-file limit: ' + name);
}
console.log('EdgeOne site ready:', path.relative(root, site));
console.log('index.html:', fs.statSync(path.join(site, 'index.html')).size, 'bytes');
console.log('assets:', copied.length, 'files; referenced:', refs.length, '; missing:', missing.length);
