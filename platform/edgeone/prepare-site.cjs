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
  env: { ...process.env, EDGEONE_ASSETS: '1', CAMPUS_NO_EXPLOSIONS: '1' },
  stdio: 'inherit'
});
if (!fs.existsSync(outHtml)) throw new Error('build output missing: ' + outHtml);
fs.mkdirSync(site, { recursive: true });
fs.copyFileSync(outHtml, path.join(site, 'index.html'));
fs.copyFileSync(path.join(root, 'platform', 'admin.html'), path.join(site, 'admin.html'));

// 绿色ui经典版：外链资源版由 feat/three-teaching-buildings 构建后存放在 platform/edgeone/classic.html。
// 白色 UI (index.html) 的导航「绿色ui版」入口与这里的「返回新版白色ui」链接构成双向切换。
const classicSource = path.join(__dirname, 'classic.html');
if (fs.existsSync(classicSource)) {
  // Both web editions use the student controller only. The archived desktop
  // edition has its own embedded model and portrait.
  const classroomCode = ['classroom-activities.js','campus-character-actions.js']
    .map(name => fs.readFileSync(path.join(root, 'work', name), 'utf8')).join('\n');
  const desks = fs.readFileSync(path.join(root, 'work', 'desk647.js'), 'utf8')
    .replace('ATLAS_desk647details', '/assets/desk647details.jpg')
    .replace('ATLAS_desk647six', '/assets/desk647six.jpg')
    .replace('ATLAS_desk647cards', '/assets/desk647cards.jpg')
    .replace('ATLAS_desk647memories', '/assets/desk647memories.jpg');
  let classicHtml = fs.readFileSync(classicSource, 'utf8')
    .replace('/*DESK647*/', () => desks)
    .replace('/*STUDENT_MOTION*/', () => fs.readFileSync(path.join(root, 'work', 'student-motion.js'), 'utf8'))
    .replace('/*CLASSROOM_ACTIVITIES*/', () => classroomCode);
  if (!classicHtml.includes('id="classicBackWhite"')) {
    const back = '<a id="classicBackWhite" href="index.html" style="position:fixed;left:14px;bottom:14px;z-index:9999;padding:8px 14px;border-radius:999px;background:#0b2824f2;border:1px solid #f1cb8066;color:#fff3d6;font:13px Microsoft YaHei,sans-serif;text-decoration:none;box-shadow:0 8px 22px #0006">← 返回新版白色ui</a>';
    const at = classicHtml.lastIndexOf('</body>');
    if (at < 0) throw new Error('classic.html missing </body>');
    classicHtml = classicHtml.slice(0, at) + back + classicHtml.slice(at);
  }
  fs.writeFileSync(path.join(site, 'classic.html'), classicHtml);
  console.log('classic.html:', fs.statSync(path.join(site, 'classic.html')).size, 'bytes');
} else {
  console.warn('classic.html source missing, skipped');
}

fs.rmSync(assetsDir, { recursive: true, force: true });
fs.mkdirSync(assetsDir, { recursive: true });
const copied = [];
for (const name of fs.readdirSync(path.join(root, 'work'))) {
  if (name === 'teacher647.jpg') continue;
  if (name === 'campus-tour.mp4' || /^[a-z0-9]+\.jpg$/i.test(name) || /^ink[0-8]\.png$/i.test(name) || /^(sneakers|snowsteps|leaves|contacts)\.pcm$/i.test(name) || /^fw(?:boom|whistle|barrage)\.mp3$/i.test(name) || /^fwreverb\.ogg$/i.test(name)) {
    fs.copyFileSync(path.join(root, 'work', name), path.join(assetsDir, name));
    copied.push(name);
  }
}
fs.copyFileSync(path.join(root, 'work', 'music.mp3'), path.join(assetsDir, 'music.mp3'));
copied.push('music.mp3');

const pageNames = fs.existsSync(path.join(site, 'classic.html')) ? ['index.html', 'classic.html'] : ['index.html'];
for (const pageName of pageNames) {
  const h = fs.readFileSync(path.join(site, pageName), 'utf8');
  const refs = [...new Set([...h.matchAll(/\/assets\/([A-Za-z0-9_.-]+)/g)].map(m => m[1]))].sort();
  const missing = refs.filter(name => !fs.existsSync(path.join(assetsDir, name)));
  if (missing.length) throw new Error(pageName + ' missing assets: ' + missing.join(', '));
  console.log(pageName + ': referenced ' + refs.length + ' assets; missing 0');
}
for (const name of [...pageNames, ...fs.readdirSync(assetsDir).map(n => path.join('assets', n))]) {
  const full = path.join(site, name);
  if (fs.statSync(full).size > 25 * 1024 * 1024) throw new Error('over EdgeOne 25MiB per-file limit: ' + name);
}
console.log('EdgeOne site ready:', path.relative(root, site));
console.log('index.html:', fs.statSync(path.join(site, 'index.html')).size, 'bytes');
console.log('assets:', copied.length, 'files');

