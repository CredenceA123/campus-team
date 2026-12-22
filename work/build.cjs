require('fs').mkdirSync('outputs', { recursive: true });
const fs = require('fs');
const read = s => fs.readFileSync('work/' + s, 'utf8');
let scene = read('scene.js');
scene = scene.replace(/INK_([0-8])/g, (_, i) => fs.readFileSync('work/ink' + i + '.png').toString('base64'));
scene = scene.replace('GATE_CONTOURS', () => read('glyphs.json'));
scene = scene.replace(/ATLAS_(\w+)/g, (_, id) => fs.readFileSync('work/' + id + '.jpg').toString('base64'));
const winter = read('winter.js').replace(/PCM_(snowsteps|leaves|contacts)/g, (_, id) => fs.readFileSync('work/' + id + '.pcm').toString('base64'));
// v55 内容在前；其后是 37 MAX 的渲染层（rt_core 先定义管线，rt_world 扩场景，rt_ui 负责接管 render + 启动）。
const code = [scene, read('play.js'), read('basketball.js'), read('heli.js'), winter, read('rt/rt_core.js'), read('rt/rt_world.js'), read('rt/rt_ui.js')].join('\n');
let html = read('page.html');
html = html.replace('/*THREE*/', () => '/*' + read('license.txt') + '*/\n' + read('three.js'));
html = html.replace('/*CODE*/', () => code);
fs.writeFileSync('outputs/介休一中·校园漫游.html', html);
console.log('Built 光启MAX-v55.html', (html.length / 1048576).toFixed(2) + ' MB');
