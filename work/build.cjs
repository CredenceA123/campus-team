require('fs').mkdirSync('outputs', { recursive: true });
const fs = require('fs');
const teachingPreview = process.argv.includes('--teaching-preview');
const read = s => fs.readFileSync('work/' + s, 'utf8');
let scene = read('scene.js');
const edgeAssets = process.env.EDGEONE_ASSETS === '1';
scene = scene.replace(/INK_([0-8])/g, (_, i) => fs.readFileSync('work/ink' + i + '.png').toString('base64'));
scene = scene.replace('GATE_CONTOURS', () => read('glyphs.json'));
scene = scene.replace(/ATLAS_(\w+)/g, (_, id) => edgeAssets ? '/assets/' + id + '.jpg' : fs.readFileSync('work/' + id + '.jpg').toString('base64'));
const winter = read('winter.js').replace(/PCM_(snowsteps|leaves|contacts|sneakers)/g, (_, id) => fs.readFileSync('work/' + id + '.pcm').toString('base64'));
// v55 内容在前；其后是 37 MAX 的渲染层（rt_core 先定义管线，rt_world 扩场景，rt_ui 负责接管 render + 启动）。
// 绿色版保留 gate.js 入校登记门；不包含 destruction.js 校园破坏模块。
const code = [scene, read('play.js'), read('teaching-view.js'), read('basketball.js'), read('heli.js'), winter, read('ambience.js'), read('music.js'), read('donate.js'), ...(teachingPreview ? [] : [read('gate.js')]), read('rt/rt_core.js'), read('rt/rt_world.js'), read('rt/rt_ui.js'), read('character-studio.js')].join('\n') + (teachingPreview ? '\n' + read('teaching-preview.js') : '');
let html = read('page.html');
const bodyAt = html.indexOf('<body>');
if (bodyAt < 0) throw new Error('page.html missing <body>');
if (!teachingPreview) html = html.slice(0, bodyAt + 6) + '\n' + read('gate.fragment.html') + html.slice(bodyAt + 6);
if (teachingPreview) html = html.replace(/<title>.*?<\/title>/, '<title>介休一中 · 三栋教学楼预览</title>');
html = html.replace('/*THREE*/', () => '/*' + read('license.txt') + '*/\n' + read('three.js'));
html = html.replace('/*MUSIC*/', () => edgeAssets ? '/assets/music.mp3' : 'data:audio/mpeg;base64,' + fs.readFileSync('work/music.mp3').toString('base64'));
html = html.replace('/*DONATE_QR*/', () => 'data:image/png;base64,' + fs.readFileSync('work/donate/wechat_credence.png').toString('base64'));
html = html.replace('/*PLATFORM_URL*/', () => String(process.env.CAMPUS_PLATFORM_URL || 'http://127.0.0.1:8787').replace(/['"<>\\]/g, ''));
html = html.replace('/*CODE*/', () => code);
const output = teachingPreview ? 'outputs/teaching-preview.html' : 'outputs/介休一中·校园漫游.html';
fs.writeFileSync(output, html);
console.log('Built', output, (html.length / 1048576).toFixed(2) + ' MB');
