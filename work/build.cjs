require('fs').mkdirSync('outputs', { recursive: true });
const fs = require('fs');
const read = s => fs.readFileSync('work/' + s, 'utf8');
let scene = read('scene.js').replace('/*DESK647*/', () => read('desk647.js'));
// Bundle the two user-supplied product photos for both offline and hosted editions.
scene = scene.replace('SGS_CARDS_DATA', () => fs.readFileSync('work/sgs-cards.jpg').toString('base64'))
             .replace('SGS_BOX_DATA', () => fs.readFileSync('work/sgs-box.png').toString('base64'));
const edgeAssets = process.env.EDGEONE_ASSETS === '1';
const noExplosions = process.env.CAMPUS_NO_EXPLOSIONS === '1';
scene = scene.replace(/INK_([0-8])/g, (_, i) => edgeAssets ? '/assets/ink' + i + '.png' : fs.readFileSync('work/ink' + i + '.png').toString('base64'));
scene = scene.replace('GATE_CONTOURS', () => read('glyphs.json'));
scene = scene.replace(/ATLAS_(\w+)/g, (_, id) => edgeAssets ? '/assets/' + id + '.jpg' : fs.readFileSync('work/' + id + '.jpg').toString('base64'));
const winter = read('winter.js').replace(/PCM_(sneakers|snowsteps|leaves|contacts)/g, (_, id) => edgeAssets ? '/assets/' + id + '.pcm' : fs.readFileSync('work/' + id + '.pcm').toString('base64'));
// v55 内容在前；其后是 37 MAX 的渲染层（rt_core 先定义管线，rt_world 扩场景，rt_ui 负责接管 render + 启动）。
// gate.js 放在 rt_ui 之前：先锁定入校登记门，再让 rt_ui 接管启动和键盘。
// Share the studio with the classic edition, which owns its implementation.
const classic = fs.readFileSync('platform/edgeone/classic.html','utf8');
const studio = classic.match(/;\(function jxyzCharacterCustomization\(T\)[\s\S]*?\}\)\(typeof T !== 'undefined' \? T : window\.THREE\);/);
if (!studio) throw Error('Missing character studio in classic.html');
// The white edition shares student actions and has no guest avatar or portrait.
const characterActions = read('campus-character-actions.js');
const fireworks = fs.existsSync('work/fireworks.js')
  ? read('fireworks.js').replace('FW_SKY_PHOTO',()=>edgeAssets?'/assets/fwsky.jpg':'data:image/jpeg;base64,'+fs.readFileSync('work/fwsky.jpg').toString('base64')).replace(/FW_SFX_(boom|whistle|barrage|reverb)/g, (_, id) => {
      const ext = id === 'reverb' ? 'ogg' : 'mp3';
      const mime = id === 'reverb' ? 'audio/ogg' : 'audio/mpeg';
      const name = 'fw' + id + '.' + ext;
      return edgeAssets ? '/assets/' + name : 'data:' + mime + ';base64,' + fs.readFileSync('work/' + name).toString('base64');
    })
  : '';
const code = [
  noExplosions ? 'window.__campusNoExplosions=true;' : '',
  scene, read('play.js').replace('/*STUDENT_MOTION*/', () => read('student-motion.js')),
  read('basketball.js'), read('heli.js'), winter, read('ambience.js'),
  read('music.js'), read('donate.js'), read('gate.js'), read('rt/rt_core.js'), read('rt/rt_world.js'),
  read('rt/rt_ui.js'), noExplosions ? '' : read('destruction.js'), fireworks, read('visit.js'), read('menu-festival.js'),
  studio[0], read('classroom-activities.js'), characterActions
].filter(Boolean).join('\n;\n');
let html = read('page.html').replace('/*MENU_CSS*/',()=>read('menu-festival.css'));
const bodyAt = html.indexOf('<body>');
if (bodyAt < 0) throw new Error('page.html missing <body>');
html = html.slice(0, bodyAt + 6) + '\n' + read('gate.fragment.html') + html.slice(bodyAt + 6);
html = html.replace('/*THREE*/', () => '/*' + read('license.txt') + '*/\n' + read('three.js'));
html = html.replace('/*MUSIC*/', () => edgeAssets ? '/assets/music.mp3' : 'data:audio/mpeg;base64,' + fs.readFileSync('work/music.mp3').toString('base64'));
html = html.replace('/*DONATE_QR*/', () => 'data:image/png;base64,' + fs.readFileSync('work/donate/wechat_credence.png').toString('base64'));
html = html.replace('/*PLATFORM_URL*/', () => String(process.env.CAMPUS_PLATFORM_URL || 'http://127.0.0.1:8787').replace(/['"<>\\]/g, ''));
html = html.replace('/*CODE*/', () => code);
fs.writeFileSync('outputs/介休一中·校园漫游.html', html);
console.log('Built 光启MAX-v55.html', (html.length / 1048576).toFixed(2) + ' MB');
