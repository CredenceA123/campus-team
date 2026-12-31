/* ==========================================================================
   Time of day, per-frame orchestration, game-style input, HUD and startup
   ========================================================================== */
function rtAtmo(h) {
  const sunA = ((h - 6) / 13) * Math.PI, sy = Math.sin(sunA) * .96, sxz = Math.sqrt(Math.max(0, 1 - sy * sy)), az = sunA + .16;
  const sun = [Math.cos(az) * sxz, sy, Math.sin(az) * sxz];
  const mT = ((((h - 18.6) % 24) + 24) % 24) / 11.4, mA = mT * Math.PI, my = Math.sin(mA) * .82, mxz = Math.sqrt(Math.max(0, 1 - my * my)), maz = mA * .92 + .6;
  const moon = [Math.cos(maz) * mxz, my, Math.sin(maz) * mxz];
  const skyDay = rtSstep(-.16, .44, sy), dayW = rtSstep(-.04, .32, sy);
  const twilight = rtClamp(1 - Math.abs(sy - .02) / .25, 0, 1);
  const golden = rtSstep(.48, .05, sy) * rtSstep(-.08, .04, sy);
  const nightW = 1 - rtSstep(-.18, 0, sy), stars = 1 - rtSstep(-.24, -.04, sy);
  let zen = rtMix([.005, .012, .038], [.08, .22, .48], skyDay);
  zen = rtMix(zen, [.08, .085, .23], twilight * .76); zen = rtMix(zen, [.21, .13, .2], golden * .24);
  let hor = rtMix([.022, .032, .07], [.58, .71, .86], skyDay);
  hor = rtMix(hor, [1.04, .39, .15], twilight * .92); hor = rtMix(hor, [1.0, .55, .25], golden * .45);
  let ground = rtMix([.022, .028, .048], [.22, .24, .21], skyDay); ground = rtMix(ground, [.29, .2, .14], golden * .5);
  const sunCol = rtMix([1.0, .4, .15], [1.0, .94, .86], rtSstep(.03, .42, sy));
  let cloudLight = rtMix([.025, .036, .07], [1.0, .98, .96], skyDay);
  cloudLight = rtMix(cloudLight, [1.15, .68, .48], twilight * .82); cloudLight = rtMix(cloudLight, [1.1, .82, .58], golden * .42);
  let cloudShadow = rtMix([.012, .018, .04], [.52, .60, .72], skyDay);
  cloudShadow = rtMix(cloudShadow, [.32, .21, .28], twilight * .75); cloudShadow = rtMix(cloudShadow, [.38, .3, .36], golden * .4);
  const fog = rtMix(hor, zen, .24);
  const exposure = .96 + nightW * .4 + golden * .05;
  const sunUp = rtSstep(-.035, .05, sy);
  const sunPower = (.24 + 2.45 * dayW + golden * .25) * sunUp;
  const moonPower = (.42 * rtSstep(.02, .18, my) + .05) * nightW;
  const useMoon = sy <= -.02;
  const lightDir = useMoon ? moon : sun, lightPower = useMoon ? moonPower : sunPower, lightColor = useMoon ? [.66, .74, .88] : sunCol;
  const specPower = (useMoon ? moonPower : sunPower) * (useMoon ? .25 : 1.7) + (useMoon ? 0 : golden * .7);
  let hemiSky = rtMix([.20, .23, .32], [.70, .80, .92], skyDay); hemiSky = rtMix(hemiSky, [.82, .55, .4], golden * .24);
  let hemiGround = rtMix([.06, .06, .07], [.44, .41, .36], skyDay); hemiGround = rtMix(hemiGround, [.4, .29, .22], golden * .35);
  const hemiPower = .76 + .32 * skyDay + .08 * golden;
  let period;
  if (h < 5) period = '深夜'; else if (h < 6.4) period = '拂晓'; else if (h < 8.6) period = '晨光'; else if (h < 11.3) period = '上午'; else if (h < 13.5) period = '正午'; else if (h < 16.8) period = '午后'; else if (h < 18.5) period = '黄昏'; else if (h < 19.7) period = '暮色'; else if (h < 23) period = '夜晚'; else period = '深夜';
  let fxLight = rtMix([.12, .17, .28], [1.04, .97, .86], skyDay); fxLight = rtMix(fxLight, [1.12, .72, .46], golden * .36); fxLight = rtMix(fxLight, [1.04, .82, .6], twilight * .15);
  return {
    sun, moon, sy, my, skyDay, dayW, twilight, golden, nightW, stars, zen, hor, ground, sunCol, cloudLight, cloudShadow, fog, exposure,
    sunPower, moonPower, useMoon, lightDir, lightPower, lightColor, specPower, hemiSky, hemiGround, hemiPower, period, fxLight,
    glassNight: 1 - rtSstep(-.02, .16, sy), lampPower: (1 - rtSstep(.02, .15, sy)) * 48
  };
}
function rtFmtTime(h) {
  h = ((h % 24) + 24) % 24; const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
}

/* --------------------------- per-frame lighting --------------------------- */
function rtTick(now) {
  const rawDt = rtState.lastNow ? (now - rtState.lastNow) / 1000 : 1 / 60;
  rtState.lastNow = now;
  const dt = Math.min(.1, Math.max(.001, rawDt));
  rtState.sec += dt;
  if (rawDt > 0 && rawDt < .2) rtState.fpsSmooth += (1 / rawDt - rtState.fpsSmooth) * .07;

  if (rtState.cfg.flow && !rtState.intro && !rtState.panel) {
    rtState.time += dt * 24 / 1200;
    if (rtState.time >= 24) rtState.time -= 24;
  }
  const atm = rtAtmo(rtState.time);
  rtState.atm = atm; rtState.dynTimer += dt;
  const qp = rtPresets[rtState.q];

  // sky / image based lighting
  rtSkyU.uSunDir.value.set(atm.sun[0], atm.sun[1], atm.sun[2]).normalize();
  rtSkyU.uMoonDir.value.set(atm.moon[0], atm.moon[1], atm.moon[2]).normalize();
  rtSkyU.uZenith.value.setRGB(...atm.zen); rtSkyU.uHorizon.value.setRGB(...atm.hor); rtSkyU.uGround.value.setRGB(...atm.ground);
  rtSkyU.uSunColor.value.setRGB(...atm.sunCol); rtSkyU.uCloudLight.value.setRGB(...atm.cloudLight); rtSkyU.uCloudShadow.value.setRGB(...atm.cloudShadow);
  rtSkyU.uTime.value = rtState.sec;
  rtSkyU.uNight.value = atm.nightW; rtSkyU.uStars.value = atm.stars;
  rtSkyU.uMoonAmount.value = 1 - rtSstep(-.2, -.02, atm.sy);
  rtRefreshEnv();

  for (const u of glassUniforms) if (u && u.uNight) { u.uNight.value = inside ? 0 : atm.glassNight; u.uTime.value = rtState.sec; }
  rtWindAmp.value = rtState.cfg.wind ? 1 : 0;
  rtWindTime.value = rtState.sec;
  rtLeafSunDir.value.set(atm.sun[0], atm.sun[1], atm.sun[2]).normalize();
  rtLeafSunPower.value = inside ? 0 : atm.useMoon ? 0 : (atm.dayW + .35 * atm.golden) * 1.15;
  rtLeafAmbient.value = inside ? .55 : .6 + .4 * atm.skyDay;
  dusk.value = rtClamp(atm.nightW * .85 + atm.golden * .35, 0, 1);

  // directional light = sun by day, moon by night; focus follows the player / aerial pivot
  let lightDir = atm.lightDir, lightPower = atm.lightPower, lightColor = atm.lightColor, exposure = atm.exposure;
  let hemiSky = atm.hemiSky, hemiGround = atm.hemiGround, hemiPower = atm.hemiPower;
  if (inside) {
    const isHall = typeof roomName === 'string' && roomName.indexOf('礼堂') >= 0;
    // v55-max: rooms follow the 24h clock too, so setting 星夜 (or night flowing)
    // gives a dark / evening-study classroom view instead of permanent noon.
    const night = atm.nightW;
    lightDir = [.36, .82, .45]; lightPower = (isHall ? 1.2 : .78) * (1 - .72 * night); lightColor = rtMix([1.0, .86, .7], [1.0, .68, .46], night); exposure = (isHall ? 1.5 : 1.1) * (1 - .25 * night);
    hemiSky = rtMix(isHall ? [1.0, .88, .72] : [.92, .84, .72], [.28, .31, .45], night);
    hemiGround = rtMix(isHall ? [.52, .4, .32] : [.42, .36, .3], [.12, .11, .14], night);
    hemiPower = (isHall ? 1.45 : .96) * (1 - .34 * night);
    if (roomName === "教室" && window.__classroomActivities) {
      const lit = window.__classroomActivities.lightsOn;
      lightPower *= lit ? 1.2 : .43;
      hemiPower *= lit ? 1.13 : .58;
    }
  }
  rtState.exposure = inside ? exposure : exposure * (.955 + .045 * atm.nightW);
  if (uNight) uNight.value = atm.nightW;
  if (uSunDir) uSunDir.value.set(atm.sun[0], atm.sun[1], atm.sun[2]).normalize();
  if (sun.shadow.mapSize.x !== qp.shadow) {
    sun.shadow.mapSize.set(qp.shadow, qp.shadow);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    rtState.shadowDirty = true;
  }
  const focusLocal = mode === 0 ? target : actor.position;
  const rLocal = inside ? 19 : mode === 0 ? [235, 278, 315, 380][rtState.q] : [78, 135, 195, 245][rtState.q];
  const lx = lightDir[0], ly = lightDir[1], lz = lightDir[2];
  sun.color.setRGB(lightColor[0], lightColor[1], lightColor[2]); sun.intensity = lightPower;
  // Quantize the moving shadow frustum in light space, in campus units.
  const focus = focusLocal.clone();
  const direction = new T.Vector3(lx,ly,lz).normalize();
  const right = new T.Vector3(direction.z,0,-direction.x).normalize();
  const up = new T.Vector3().crossVectors(direction,right);
  const texel = 2*rLocal/qp.shadow;
  for(const axis of [right,up]){
    const offset = focus.dot(axis);
    focus.addScaledVector(axis, Math.round(offset/texel)*texel-offset);
  }
  sun.target.position.copy(focus);
  sun.position.set(focus.x + lx * 520, focus.y + ly * 520, focus.z + lz * 520);
  const sc = sun.shadow.camera;
  sc.left = -rLocal * siteScale; sc.right = rLocal * siteScale; sc.top = rLocal * siteScale; sc.bottom = -rLocal * siteScale;
  sc.near = 1; sc.far = 1400 * siteScale; sc.updateProjectionMatrix();
  sun.shadow.bias = -.00010; sun.shadow.normalBias = inside ? .03 : mode === 0 ? .085 : .043;
  hem.color.setRGB(hemiSky[0], hemiSky[1], hemiSky[2]); hem.groundColor.setRGB(hemiGround[0], hemiGround[1], hemiGround[2]); hem.intensity = hemiPower * (inside ? 1.09 : 1.22 + .05 * atm.nightW);
  if (scene.fog) scene.fog.color.setRGB(...(inside ? rtMix([.55, .5, .44], [.06, .07, .10], atm.nightW) : atm.fog));

  const focusKey = Math.round(focusLocal.x * 0.5) + ',' + Math.round(focusLocal.y * 0.5) + ',' + Math.round(focusLocal.z * 0.5) + '|' + Math.round(atm.sun[0] * 500) + ',' + Math.round(atm.sun[1] * 500) + ',' + Math.round(atm.sun[2] * 500) + '|' + (inside ? 1 : 0);
  const interval = [260, 200, 160, 150][rtState.q];
  const shadowChanged = rtState.shadowDirty || rtState.shadowKey !== focusKey;
  if (shadowChanged && (rtState.shadowDirty || now - rtState.shadowAt > interval)) { rtState.shadowAt = now; rtState.shadowKey = focusKey; rtState.shadowNow = true; rtState.shadowDirty = false; }
  else rtState.shadowNow = false;

  // local warm lights at night
  rtState.lampPower = inside ? 0 : atm.lampPower;
  rtUpdateLamps(now, focusLocal, rtState.lampPower > 0);

  // pond: real reflection shader when enabled, original stylised surface otherwise
  const waterOn = rtState.cfg.water && qp.water > 0 && !inside;
  if (rtWater) rtWater.visible = waterOn;
  for (const p of rtOldPond) p.visible = !waterOn;

  // particles & vegetation population
  if (rtGrass) rtGrass.count = Math.floor(rtGrassMax * qp.grass);
  if (rtLeafPts) {
    const can = mode !== 0 && !inside && rtState.cfg.wind;
    rtLeafPts.userData.wantVisible = can && qp.leaves > 0; rtLeafPts.visible = rtLeafPts.userData.wantVisible;
    rtMotePts.userData.wantVisible = can && qp.motes > 0 && atm.nightW < .8; rtMotePts.visible = rtMotePts.userData.wantVisible;
    rtFlyPts.userData.wantVisible = can && atm.nightW > .3; rtFlyPts.visible = rtFlyPts.userData.wantVisible;
    rtLeafPts.geometry.setDrawRange(0, Math.max(0, Math.min(640, Math.floor(640 * qp.leaves))));
    rtMotePts.geometry.setDrawRange(0, Math.max(0, Math.min(400, Math.floor(400 * qp.motes))));
    rtFlyPts.geometry.setDrawRange(0, Math.max(0, Math.min(170, Math.floor(170 * Math.min(1, qp.motes)))));
    rtFxU.uTime.value = rtState.sec; rtFxU.uCenter.value.copy(cam.position); rtFxU.uNight.value = atm.nightW;
    rtFxU.uLight.value.setRGB(atm.fxLight[0], atm.fxLight[1], atm.fxLight[2]);
    rtFxU.uOpacity.value = 1;
  }

  // keep gameplay keys suspended in menus / intro
  window.__rtBlockGameplay = rtState.intro || rtState.panel || !!(window.__isCheckinOpen && window.__isCheckinOpen()) || !!(window.__isClassPcOpen && window.__isClassPcOpen());
  if (mode === 0 && document.pointerLockElement) document.exitPointerLock();
  if (rtState.panel && !rtState._panelStopped) { rtState._panelStopped = true; }
}

let rtWrapped = false;
function rtRenderCurrent() {
  if (mode && Math.abs(rtState.fovOffset) > .01) {
    cam.fov = rtClamp(cam.fov + rtState.fovOffset, 38, 92);
    cam.updateProjectionMatrix();
  }
  rtTick(performance.now());
  rtBuildTargets();
  if (rtTargets) rtFxU.uScale.value = rtTargets.rh / (2 * Math.tan(cam.fov * Math.PI / 360));
  rtDrawFrame();
  rtAfterRender(performance.now());
}
function rtAfterRender(now) {
  const qp = rtPresets[rtState.q];
  const rawDt = 0; // fps smoothing already handled in rtTick
  // gentle auto resolution — never fight the user's manual scale aggressively
  if (rtState.autoScale !== false && rtState.dynTimer > 1.6 && !rtState.intro) {
    rtState.dynTimer = 0;
    const lowFps = rtState.q >= 3 ? 38 : 51.5;
    const minMul = rtState.q >= 3 ? .78 : .62;
    if (rtState.fpsSmooth < lowFps && rtState.scaleMul > minMul + .005) {
      rtState.scaleMul = Math.max(minMul, rtState.scaleMul - .07); rtState.targetSig = ''; rtState.dynUp = 0;
    } else if (rtState.fpsSmooth > 58.4 && rtState.scaleMul < qp.upLimit - .005) {
      rtState.dynUp++;
      if (rtState.dynUp >= 3) { rtState.scaleMul = Math.min(qp.upLimit, rtState.scaleMul + .03); rtState.targetSig = ''; rtState.dynUp = 0; }
    } else if (rtState.fpsSmooth <= 58.4) rtState.dynUp = 0;
  }
  if (now - rtState.uiAt > 120) { rtState.uiAt = now; rtUpdateLiveUI(now); }
}

/* ------------------------------ live HUD UI ------------------------------- */
const RT_SUN_SVG = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.2M12 19.8V22M2 12h2.2M19.8 12H22M4.9 4.9l1.6 1.6m11 11 1.6 1.6M4.9 19.1l1.6-1.6m11-11 1.6-1.6"/></svg>';
const RT_MOON_SVG = '<svg viewBox="0 0 24 24"><path d="M20.2 15.1A9 9 0 0 1 8.9 3.8a9 9 0 1 0 11.3 11.3Z"/></svg>';
function rtRangeFill(el, frac) { if (el) el.style.setProperty('--p', rtClamp(frac, 0, 1) * 100 + '%'); }
function rtUpdateTimeUI() {
  if (!rtState.atm) return;
  const h = rtState.time, atm = rtState.atm, str = rtFmtTime(h);
  const r = rt$('rtTimeRange'); if (r) { r.value = h; rtRangeFill(r, h / 24); }
  const lab = rt$('rtTimeLabel'); if (lab) lab.textContent = str;
  const flow = rt$('rtFlow'); if (flow) flow.checked = rtState.cfg.flow;
  const t = rt$('time');
  if (t) {
    if (!t.querySelector('#clockPeriod')) {
      t.innerHTML = '<button type="button" id="clockPeriod" title="切换时段 · T"><i></i><b></b><span></span></button><button type="button" id="clockFlow"></button>';
      rtState.timeBtnSig = null;
    }
    const sig = str + atm.period + rtState.cfg.flow;
    if (rtState.timeBtnSig !== sig) {
      rtState.timeBtnSig = sig;
      const period = rt$('clockPeriod'), toggle = rt$('clockFlow');
      period.querySelector('i').innerHTML = atm.sy > -.04 ? RT_SUN_SVG : RT_MOON_SVG;
      period.querySelector('b').textContent = str;
      period.querySelector('span').textContent = atm.period;
      toggle.textContent = rtState.cfg.flow ? '流动' : '暂停';
      toggle.title = rtState.cfg.flow ? '点击暂停时间' : '点击继续流动';
    }
    t.style.display = 'inline-flex';
  }
}
function rtKeyRow(k, l) { return '<div class="keyrow">' + k + '<em>' + l + '</em></div>'; }
function rtUpdateKeys() {
  const sig = mode + '|' + (inside ? 1 : 0) + '|' + (riding ? rideType : 0) + '|' + (flying ? 1 : 0);
  if (sig === rtState.keysSig) return; rtState.keysSig = sig;
  const K = (...a) => a.map(x => '<kbd>' + x + '</kbd>').join('');
  let rows = '';
  if (!mode) rows = rtKeyRow(K('拖动'), '环绕视角') + rtKeyRow(K('滚轮'), '缩放距离') + rtKeyRow(K('右键') + K('W', 'A', 'S', 'D'), '平移') + rtKeyRow(K('1', '2', '3'), '切换视角') + rtKeyRow(K('M'), '校园地图') + rtKeyRow(K('T'), '切换时段') + rtKeyRow(K('Q'), '切换画质') + rtKeyRow(K('I'), '隐藏界面');
  else if (riding) rows = rtKeyRow(K('W', 'S'), '加速 / 刹车') + rtKeyRow(K('A', 'D'), '转向') + rtKeyRow(K('E'), '下车') + (rideType === 1 ? rtKeyRow(K('Q'), '响铃') : '') + rtKeyRow(K('M'), '校园地图') + rtKeyRow(K('C'), '沉浸设置') + rtKeyRow(K('I'), '隐藏界面') + rtKeyRow(K('Esc'), '释放鼠标');
  else if (inside) rows = rtKeyRow(K('W', 'A', 'S', 'D'), '室内行走') + rtKeyRow(K('鼠标'), '环视') + rtKeyRow(K('Shift'), '奔跑') + rtKeyRow(K('Space'), '跳跃') + rtKeyRow(K('O'), '开关教室门') + rtKeyRow(K('P'), '切换步速') + rtKeyRow(K('M'), '校园地图') + rtKeyRow(K('C'), '沉浸设置') + rtKeyRow(K('I'), '隐藏界面');
  else rows = rtKeyRow(K('W', 'A', 'S', 'D'), '移动') + rtKeyRow(K('鼠标'), '环视') + rtKeyRow(K('Shift'), '奔跑') + rtKeyRow(K('Space'), '跳跃') + rtKeyRow(K('E'), '召车 / 骑行') + rtKeyRow(K('F'), '直升机') + rtKeyRow(K('V'), '切换车型') + rtKeyRow(K('P'), '切换步速') + rtKeyRow(K('M'), '校园地图') + rtKeyRow(K('C'), '沉浸设置') + rtKeyRow(K('I'), '隐藏界面');
  const el = rt$('rtKeys'); if (el) el.innerHTML = '<div class="keyrow escHint"><kbd>ESC</kbd>释放鼠标</div>' + rows.replace(rtKeyRow(K('Esc'), '释放鼠标'),'');
}
let rtLastHint = null;
function rtUpdateHint() {
  const dlg = rt$('dlg');
  const donate = rt$('donateDlg');
  const checkin = rt$('checkinDlg');
  const show = RT_FINE && rtState.started && !rtState.intro && !rtState.panel && !rtState.hudless && mode !== 0 && !rtState.locked && !(dlg && dlg.open) && !(donate && donate.open) && !(checkin && checkin.open);
  if (show === rtLastHint) return; rtLastHint = show;
  const e = rt$('rtMouseHint'); if (e) e.classList.toggle('show', show);
}
function rtUpdateCompass() {
  const c = rt$('rtCompass'); if (!c) return;
  const ctx = c.getContext('2d'), W = c.width, H = c.height, cx = W / 2;
  ctx.clearRect(0, 0, W, H);
  const head = ((-yaw * 180 / Math.PI) % 360 + 360) % 360, f = W / 150;
  const names = { 0: '北', 45: '东北', 90: '东', 135: '东南', 180: '南', 225: '西南', 270: '西', 315: '西北' };
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let deg = Math.ceil((head - 74) / 5) * 5; deg <= head + 74; deg += 5) {
    const x = cx + (deg - head) * f, m = ((deg % 360) + 360) % 360, major = m % 45 === 0, mid = m % 15 === 0;
    const edgeFade = 1 - smoothEdge(Math.abs(deg - head) / 74);
    ctx.strokeStyle = major ? (m === 0 ? 'rgba(2,132,199,' + (.95 * edgeFade) + ')' : 'rgba(15,23,42,' + (.78 * edgeFade) + ')') : 'rgba(51,65,85,' + ((mid ? .48 : .26) * edgeFade) + ')';
    ctx.lineWidth = major ? 2.2 : mid ? 1.5 : 1;
    ctx.beginPath(); ctx.moveTo(x, 8); ctx.lineTo(x, 8 + (major ? 15 : mid ? 10 : 6)); ctx.stroke();
    if (major) {
      ctx.fillStyle = m === 0 ? 'rgba(2,132,199,' + edgeFade + ')' : 'rgba(15,23,42,' + (.88 * edgeFade) + ')';
      ctx.font = (m === 0 ? '700 19px ' : '600 15px ') + '"Microsoft YaHei","STKaiti",sans-serif';
      ctx.fillText(names[m] || (m + '°'), x, 40);
    }
  }
  ctx.fillStyle = '#0284c7'; ctx.beginPath(); ctx.moveTo(cx, 1); ctx.lineTo(cx - 5, 7); ctx.lineTo(cx + 5, 7); ctx.closePath(); ctx.fill();
  function smoothEdge(v) { const t = rtClamp((v - .55) / .45, 0, 1); return t * t * (3 - 2 * t); }
}
function rtUpdateStats() {
  const p = rtPresets[rtState.q], e = rt$('rtStats');
  const res = rtTargets ? rtTargets.rw + ' × ' + rtTargets.rh : '初始化中';
  const msaa = p.msaa ? p.msaa + '× MSAA' : 'FXAA';
  const actual = Math.round((rtState.scaleOverride ?? p.scale) * rtState.scaleMul * 100);
  const c = rtState.cfg, water = c.water && p.water > 0, ao = rtState.aoMode > 0 && p.ao > 0, ssr = c.ssr && p.ssr > 0, winterSSR = typeof snowy !== 'undefined' && snowy, rays = c.rays && p.rays > 0;
  const tri = rtState.triangles > 1e6 ? (rtState.triangles / 1e6).toFixed(2) + 'M' : Math.round(rtState.triangles / 1000) + 'K';
  if (e) e.innerHTML = '<div class="ok">● 光启 MAX 实时管线运行中' + (rtState.q >= 3 ? ' · 满载 60FPS 优化' : '') + (winterSSR ? ' · 雪景' : '') + '</div><div>显卡　 <b>' + RT_GPU_SHORT + '</b></div><div>画质　 <b>' + p.name + '</b> · ' + msaa + ' · 超采样 <b>' + actual + '%</b> · 缓冲 <b>' + res + '</b></div><div>帧率　 <b>' + Math.round(rtState.fpsSmooth) + ' FPS</b> · 三角面 <b>' + tri + '</b> · 绘制 <b>' + (rtState.calls || 0) + '</b></div><div>光效　 阴影 <b>' + p.shadow + '</b> · AO <b>' + (ao ? rtAOModes[rtState.aoMode].name : '关闭') + '</b> · 水体 <b>' + (water ? '实时' : '关闭') + '</b></div><div>光效　PBR 材质 <b>精细</b> · SSR <b>' + (ssr ? (winterSSR ? '雪景暂停（雪面不反光）' : '半分辨率 32 步') : '关闭') + '</b> · 日光轴 <b>' + (rays ? '开启' : '关闭') + '</b>' + (rays && rtState.cfg.tyndall !== false ? ' · 强丁达尔 <b>开启</b>' : '') + '</div>';
  const sv = rt$('rtScaleVal'); if (sv) sv.textContent = actual + '%';
}
function rtUpdateLiveUI(now) {
  rtUpdateHint(); rtUpdateKeys(); rtUpdateTimeUI();
  if (now - rtState.compassAt > 75) { rtState.compassAt = now; rtUpdateCompass(); }
  if (now - rtState.statsAt > 450) { rtState.statsAt = now; rtUpdateStats(); }
}

/* -------------------------- quality + settings UI ------------------------- */
function rtApplyQualityFx() {
  const p = rtPresets[rtState.q];
  if (rtGrass) rtGrass.count = Math.floor(rtGrassMax * p.grass);
  rtState.shadowDirty = true; rtState.envForce = true;
  rtUpdateQualityUI();
}
function rtSyncToggles() {
  for (const [id, key] of [['rtBloom', 'bloom'], ['rtWater', 'water'], ['rtWind', 'wind'], ['rtFlow', 'flow'], ['rtSSR', 'ssr'], ['rtRays', 'rays'], ['rtTyndall', 'tyndall']]) {
    const e = rt$(id); if (e) e.checked = !!rtState.cfg[key];
  }
}
function rtUpdateAOModeUI() {
  const m = rtAOModes[rtState.aoMode] || rtAOModes[0];
  const nm = rt$('rtAOName'); if (nm) nm.textContent = m.name + (rtState.aoMode === 3 ? ' · 原版强度' : '');
  document.querySelectorAll('[data-ao]').forEach(b => b.classList.toggle('on', +b.dataset.ao === rtState.aoMode));
}
function rtSetAOMode(m) {
  m = rtClamp(m | 0, 0, 4);
  if (rtState.aoMode === m) return;
  rtState.aoMode = m; rtUpdateAOModeUI(); rtUpdateStats();
  if (rtState.started && !rtState.intro) rtToast('环境光遮蔽 · ' + rtAOModes[m].name + (m === 3 ? '（上一版原版强度）' : ''));
}
function rtUpdateQualityUI() {
  const p = rtPresets[rtState.q];
  const qn = rt$('rtQualName'); if (qn) qn.textContent = p.name;
  const iq = rt$('rtIntroQual'); if (iq) iq.textContent = rtState.q >= 3 ? 'RTX 满载 · MAX' : p.name + '画质';
  const note = rt$('rtQualNote'); if (note) note.textContent = p.note;
  document.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', +b.dataset.q === rtState.q));
  const sc = rtState.scaleOverride ?? p.scale, sr = rt$('rtScale');
  if (sr) { sr.value = Math.round(sc * 100); rtRangeFill(sr, (sc * 100 - 55) / 95); }
  const sv = rt$('rtScaleVal'); if (sv) sv.textContent = Math.round(sc * rtState.scaleMul * 100) + '%';
  rtSyncToggles();
  rtUpdateAOModeUI();
}
function rtSetQuality(q, quiet) {
  q = rtClamp(q | 0, 0, 3);
  rtState.q = q; rtState.selectedQuality = q; rtState.scaleOverride = null; rtState.scaleMul = 1; rtState.autoScale = false; rtState.dynTimer = 0; rtState.dynUp = 0;
  rtState.targetSig = ''; rtState.envForce = true; rtState.shadowDirty = true;
  rtApplyQualityFx();
  if (!quiet && rtState.started && !rtState.intro) rtToast('画质已切换为「' + rtPresets[q].name + '」');
}
function rtSetTime(h, pause = true) {
  rtState.time = ((h % 24) + 24) % 24;
  if (pause) rtState.cfg.flow = false;
  rtState.envForce = true; rtState.mirrorDirty = true;
  rtState.atm = rtAtmo(rtState.time);
  rtUpdateTimeUI(); rtSyncToggles();
  if (pause && rtState.started && !rtState.intro) rtToast('校园时间 · ' + rtFmtTime(rtState.time) + ' ' + rtState.atm.period);
}
function rtCycleTime() {
  const preset = [[6.45, '晨光'], [12.5, '正午'], [18.35, '黄昏'], [22.3, '星夜']];
  let next = preset[0]; for (const p of preset) { if (p[0] > rtState.time + .22) { next = p; break; } }
  rtSetTime(next[0], false); dirty = true;
  if (!rtState.intro) rtToast('已切换到「' + next[1] + '」');
}
function rtOpenPanel(open) {
  open = !!open;
  if (open && rtState.intro) return;
  if (open && rtState.hudless) { rtState.hudless = false; document.body.classList.remove('rt-hudless'); }
  if (rtState.panel === open) return;
  rtState.panel = open; rtState._panelStopped = false;
  const p = rt$('rtPanel'); if (p) { p.classList.toggle('open', open); p.setAttribute('aria-hidden', open ? 'false' : 'true'); }
  if (open) {
    if (document.pointerLockElement) document.exitPointerLock();
    stop(); try { cancelTour(); } catch (e) { }
    rtUpdateTimeUI(); rtUpdateStats();
  } else {
    rtState.lastNow = performance.now();
  }
  rtUpdateHint(); window.__rtBlockGameplay = rtState.intro || rtState.panel;
}
function rtSetHudless(v) {
  v = !!v; if (rtState.hudless === v) return;
  rtState.hudless = v; document.body.classList.toggle('rt-hudless', v);
  if (v) { if (document.pointerLockElement) document.exitPointerLock(); if (rtState.panel) rtOpenPanel(false); stop(); }
  else rtToast('已恢复校园界面');
  rtUpdateHint();
}
function rtToggleFull() {
  try {
    const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    if (p && p.catch) p.catch(() => rtToast('当前环境暂时不允许全屏，可按 F11 重试'));
  } catch (e) { rtToast('当前环境暂时不允许全屏'); }
}
function rtToast(msg, ms = 2100) {
  const e = rt$('rtToast'); if (!e) return;
  e.textContent = msg; e.classList.add('show'); clearTimeout(rtState.toastTimer);
  rtState.toastTimer = setTimeout(() => e.classList.remove('show'), ms);
}
function rtBeacon(ev, extra) {
  try {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    const q = 'event=' + encodeURIComponent(ev) + '&q=' + rtState.q + '&gpu=' + encodeURIComponent(RT_GPU) + '&fps=' + Math.round(rtState.fpsSmooth) + '&w=' + innerWidth + '&h=' + innerHeight + (extra || '');
    fetch('/__rt_log?' + q, { cache: 'no-store' }).catch(() => { });
  } catch (e) { }
}

/* ----------------------------- pointer lock ------------------------------- */
function rtRequestLock() {
  if (window.__campusGateLocked) return;
  if (!RT_FINE || rtState.intro || rtState.panel || rtState.hudless || mode === 0) return;
  const d = rt$('dlg'); if (d && d.open) return;
  const donate = rt$('donateDlg'); if (donate && donate.open) return;
  const checkin = rt$('checkinDlg'); if (checkin && checkin.open) return;
  const c = render.domElement;
  try {
    const p = c.requestPointerLock && c.requestPointerLock({ unadjustedMovement: true });
    if (p && p.catch) p.catch(() => { try { const q = c.requestPointerLock && c.requestPointerLock(); if (q && q.catch) q.catch(() => { }); } catch (e) { } });
  } catch (e) {
    try { const q = c.requestPointerLock && c.requestPointerLock(); if (q && q.catch) q.catch(() => { }); } catch (_) { }
  }
}
document.addEventListener('pointerlockchange', () => {
  rtState.locked = document.pointerLockElement === render.domElement;
  document.body.classList.toggle('rt-locked', rtState.locked);
  if (!rtState.locked && rtState.started && !rtState.intro && !rtState.panel) stop();
  rtUpdateHint();
});
document.addEventListener('pointerlockerror', () => rtUpdateHint());
render.domElement.addEventListener('click', () => {
  if (rtState.intro || rtState.panel || rtState.hudless) return;
  if (mode !== 0 && document.pointerLockElement !== render.domElement) rtRequestLock();
});
window.addEventListener('pointerdown', e => {
  if (document.pointerLockElement === render.domElement && e.target === render.domElement) {
    window.campusLockedPress?.(e)
    e.stopImmediatePropagation()
  }
}, true);
/* ---------------------------- intro / starting ---------------------------- */
function rtSetIntroOverlay(show) {
  const el = rt$('rtIntro'); if (!el) return;
  if (show) { el.classList.remove('hide'); el.style.display = ''; requestAnimationFrame(() => el.classList.add('show')); }
  else { el.classList.remove('show'); el.classList.add('hide'); setTimeout(() => { if (!rtState.intro) el.style.display = 'none'; }, 820); }
}
function rtShowIntro() {
  if (rtState.introShown) return;
  rtState.intro = true; rtState.introShown = true; rtState.started = false;
  rt$('rtGpu').textContent = RT_GPU_SHORT + ' · WebGL2 / D3D11';
  rt$('rtIntroQual').textContent = rtState.q >= 3 ? 'RTX 满载 · MAX' : rtPresets[rtState.q].name + '画质';
  rtSetIntroOverlay(true);
  rtState.warmed = true;
  setTimeout(() => {
    if (typeof window.__initDeferredGrass === 'function') {
      window.__initDeferredGrass();
    } else if (typeof rtCreateGrass === 'function' && !rtGrass) {
      rtCreateGrass();
      if (rtGrass && rtPresets[rtState.q]) rtGrass.count = Math.floor(rtGrassMax * rtPresets[rtState.q].grass);
      dirty = true;
    }
  }, 120);
  rtState.statsAt = 0; rtUpdateStats();
  rtBeacon('ready');
}
let entryMode='walk'
function chooseEntry(choice){
 const dlg=rt$('entryChoice')
 if(document.querySelector('dialog[open]'))return
 entryMode=choice;rt$('entryError').textContent='';dlg.showModal()
}
rt$('guestAccess').onclick=()=>{rt$('entryChoice').close();rtEnterGame(entryMode)}
rt$('entryForm').onsubmit=async e=>{
 e.preventDefault()
 const form=e.currentTarget,dlg=rt$('entryChoice'),submit=form.querySelector('[type=submit]')
 const controller=new AbortController()
 dlg.addEventListener('close',()=>controller.abort(),{once:true})
 submit.disabled=true
 try{
  const res=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form))),signal:controller.signal})
  const data=await res.json()
  if(!res.ok||!data.allowed){rt$('entryError').textContent=data.error||'暂未开放访问';return}
  if(dlg.open&&!controller.signal.aborted){dlg.close();form.reset();rtEnterGame(entryMode)}
 }catch{rt$('entryError').textContent='无法连接登记平台，请检查网络或选择游客访问。'}
 finally{submit.disabled=false}
}
function rtEnterGame(choice) {
  if (window.__campusGateLocked) return;
  if (!rtState.intro) return;
  if (choice === 'aerial' && window.__campusAerialAllowed === false) { rtToast('航拍视角暂未开放 · 管理员后台可开启'); return; }
  rtState.intro = false; rtState.introShown = false; rtState.started = true;
  document.body.classList.add('rt-started');
  rtSetIntroOverlay(false);
  rtState.cfg.flow = true; rtSyncToggles();
  if (choice === 'aerial') {
    home(true); if (document.pointerLockElement) document.exitPointerLock();
    rtToast('校园全景 · 按 2 跟随人物，按 3 第一人称，或按 1 / 2 / 3 随时切换', 3200);
  } else {
    go(0); rtState.lastNow = performance.now();
    rtRequestLock();
    rtToast('已进入校园 · 点击画面锁定鼠标视角，Esc 释放，按 C 打开设置', 3500);
  }
  window.startCampusCelebration?.();
  window.__rtBlockGameplay = false;
  rtState.uiAt = 0; rtUpdateLiveUI(performance.now());
  rtBeacon('entered', '&mode=' + mode);
}

/* ------------------------- frame hook + key routing ----------------------- */
window.__rtFrameHook = (now, dt) => {
  if (rtState.intro && rtState.introShown && mode === 0) {
    const t = now * .001;
    target.set(0, 5.4, -54); yaw = -.025 + Math.sin(t * .065) * .075; pitch = .212 + Math.sin(t * .05) * .008; dist = 108 + Math.sin(t * .061) * 4.5; dirty = true;
  }
  if (rtState.panel) stop();
};
window.__rtKeyFilter = e => {
  if(document.querySelector('#entryChoice[open],#campusFilm[open],#aboutCampus[open]'))return true;
  if (window.__campusGateLocked) return true; // let the admission gate handle input; gameplay stays frozen
  if (window.__isClassPcOpen && window.__isClassPcOpen()) {
    if (e.code === 'Escape' && !e.repeat) { e.preventDefault(); window.__closeClassPc(); }
    return true;
  }
  const donateDlg = document.getElementById('donateDlg');
  if (donateDlg && donateDlg.open) return true; // 打赏弹窗打开时暂停游戏按键，Esc 交给原生 dialog 关闭
  if (window.__isCheckinOpen && window.__isCheckinOpen()) return true; // 打卡弹窗打开时暂停游戏按键
  if (rtState.intro) {
    if (!rt$('entryChoice').open && rtState.introShown && e.code === 'Enter' && !e.repeat) { e.preventDefault(); chooseEntry('walk'); return true; }
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyE', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) { e.preventDefault(); return true; }
    return false;
  }
  if (rtState.panel) { if (e.code === 'Escape' && !e.repeat) { e.preventDefault(); rtOpenPanel(false); return true; } return false; }
  if (!e.repeat) {
    if (e.code === 'KeyQ' && !(mode && riding && rideType === 1)) { e.preventDefault(); rtSetQuality((rtState.q + 1) % 4); return true; }
    if (e.code === 'KeyT') { e.preventDefault(); rtCycleTime(); return true; }
    if (e.code === 'F11') { e.preventDefault(); rtToggleFull(); return true; }
    if (e.code === 'KeyC') { e.preventDefault(); rtOpenPanel(true); return true; }
    // v55 用 V 切换车型；沉浸观景改用 I，避免抢占游戏按键。
    if (e.code === 'KeyI') { e.preventDefault(); rtSetHudless(!rtState.hudless); return true; }
    if (e.code === 'Escape' && rtState.hudless) { e.preventDefault(); rtSetHudless(false); return true; }
  }
  return false;
};

/* ----------------------------- event bindings ----------------------------- */
document.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); rtSetQuality(+b.dataset.q, rtState.intro); }));
document.querySelectorAll('.rt-presets [data-hour]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); rtSetTime(+b.dataset.hour, true); }));
document.querySelectorAll('[data-ao]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); rtSetAOMode(+b.dataset.ao); }));
rt$('rtScale').addEventListener('input', e => {
  rtState.scaleOverride = rtClamp(+e.target.value / 100, .55, 1.5); rtState.scaleMul = 1; rtState.dynTimer = 0; rtState.dynUp = 0; rtState.targetSig = ''; rtState.autoScale = false;
  rtRangeFill(e.target, (+e.target.value - 55) / 95);
  rt$('rtScaleVal').textContent = Math.round(rtState.scaleOverride * 100) + '%';
});
rt$('rtTimeRange').addEventListener('input', e => { rtSetTime(+e.target.value, true); });
for (const [id, key] of [['rtBloom', 'bloom'], ['rtWater', 'water'], ['rtWind', 'wind'], ['rtSSR', 'ssr'], ['rtRays', 'rays'], ['rtTyndall', 'tyndall']]) {
  rt$(id).addEventListener('change', e => { rtState.cfg[key] = e.target.checked; rtState.shadowDirty = true; rtState.mirrorDirty = true; });
}
rt$('rtFlow').addEventListener('change', e => { rtState.cfg.flow = e.target.checked; rtState.lastNow = performance.now(); rtUpdateTimeUI(); });
rt$('rtSettings').addEventListener('click', e => { e.currentTarget.blur(); rtOpenPanel(!rtState.panel); });
rt$('rtFull').addEventListener('click', e => { e.currentTarget.blur(); rtToggleFull(); });
rt$('rtPanelClose').addEventListener('click', () => rtOpenPanel(false));
rt$('rtEnter').addEventListener('click', () => chooseEntry('walk'));

rt$('time').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); const button = e.target.closest('button');
  if (!button) return;
  button.blur();
  if (button.id === 'clockPeriod') { rtCycleTime(); return; }
  rtState.cfg.flow = !rtState.cfg.flow; rtState.lastNow = performance.now(); rtUpdateTimeUI(); dirty=true; });
rt$('rtIntro').addEventListener('transitionend', () => { });

const rtDlgEl = rt$('dlg');
if (rtDlgEl) new MutationObserver(() => {
  if (rtDlgEl.open) { if (document.pointerLockElement) document.exitPointerLock(); stop(); try { cancelTour(); } catch (e) { } }
  rtUpdateHint();
}).observe(rtDlgEl, { attributes: true, attributeFilter: ['open'] });

/* ---------------------- renderer override + bootstrapping ----------------- */
(function rtBoot() {
  if (rt$('time')) rt$('time').onclick = null;
  const originalStart = window.__startCampus;
  window.__rtActive = true;
  render.render = function (sc, c) { if (sc === scene && c === cam) rtRenderCurrent(); else RT_RENDER0(sc, c); };
  if (RT_FAST) { try { cap = Math.max(cap, 2560); resize(); } catch (e) { console.warn('cap', e); } }
  rtUpdateQualityUI(); rtSyncToggles(); rtUpdateKeys(); rtUpdateTimeUI();
  rtUpdateStats();
  const onReady = () => {
    rtState.introShown = false; rtState.intro = true; rtState.lastNow = performance.now();
    rtState.shadowDirty = true;
    rtUpdateQualityUI(); rtUpdateTimeUI(); rtUpdateStats();
    rtShowIntro();
  };
  window.__onCampusReady = onReady;
  originalStart();
  if (window.ready && !rtState.introShown) onReady();
})();
