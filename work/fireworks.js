(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  const START_MS = Date.parse('2027-01-01T00:00:00+08:00');
  const END_MS = START_MS + 86400000;
  const TEST_START = Date.parse('2026-12-31T13:50:00+08:00');
  const TEST_END = TEST_START + 60000;
  const preview = ['localhost','127.0.0.1','[::1]'].includes(location.hostname)
    && new URLSearchParams(location.search).get('newyear') === '1';
  const hide = document.getElementById('hideFireworks');
  try { hide.checked = localStorage.getItem('hideFireworks') === '1'; } catch {}
  hide.onchange = () => {
    try { localStorage.setItem('hideFireworks', hide.checked ? '1' : '0'); } catch {}
    if (window.campusFireworksDue()) tryUnlockAudioOnce();
    dirty = true;
  };
  function isInScheduleWindow() {
    const now = Date.now();
    return preview || (now >= TEST_START && now < TEST_END) || (now >= START_MS && now < END_MS);
  }
  let inEvent = false;
  window.startCampusCelebration = () => {
    inEvent = isInScheduleWindow();
    if (!inEvent) return;
    rtSetTime(21, false);
    if (!hide.checked) {
      if (mode === 1 && !inside && !riding && !flying) pitch = -.48;
      tryUnlockAudioOnce();
    }
    dirty = true;
  };
  window.campusFireworksDue = () => {
    if (!rtState.started || rtState.intro) return false;
    if (!isInScheduleWindow()) { inEvent = false; return false; }
    if (!inEvent) window.startCampusCelebration();
    return !hide.checked && (rtState.time >= 19.7 || rtState.time < 5);
  };

  // Map-wide launch sites in campus-local coordinates (group lives in `project`)
  // ---------------------------------------------------------------------------
  const LAUNCH_SITES = [
    { name: '校门广场', x: 0, z: 14, y: 0.2, minH: 44, maxH: 64 },
    { name: '心声广场西', x: -43, z: -56, y: 0.2, minH: 48, maxH: 72 },
    { name: '心声广场东', x: 43, z: -52, y: 0.2, minH: 48, maxH: 72 },
    { name: '礼堂上空西', x: -6, z: -196, y: 0.5, minH: 56, maxH: 82 },
    { name: '礼堂上空东', x: 18, z: -172, y: 0.5, minH: 52, maxH: 78 },
    { name: '教学楼南', x: -62, z: -40, y: 0.2, minH: 50, maxH: 76 },
    { name: '教学楼中', x: -68, z: -96, y: 0.2, minH: 54, maxH: 80 },
    { name: '教学楼北', x: -62, z: -145, y: 0.2, minH: 50, maxH: 76 },
    { name: '篮球场', x: -204, z: -102, y: 0.2, minH: 48, maxH: 74 },
    { name: '田径场北', x: -198, z: -330, y: 0.2, minH: 56, maxH: 88 },
    { name: '田径场南', x: -160, z: -295, y: 0.2, minH: 52, maxH: 82 },
    { name: '小绵山', x: -32, z: -305, y: 4.0, minH: 52, maxH: 80 },
    { name: '宿舍区西', x: -80, z: -355, y: 0.2, minH: 54, maxH: 84 },
    { name: '宿舍区东', x: 6, z: -355, y: 0.2, minH: 52, maxH: 82 }
  ];

  // Curated HDR linear palettes (RGB > 1.5 so bloom triggers cleanly above ~1.18)
  const PALETTES = [
    [[3.2, 0.55, 0.42], [3.4, 2.25, 0.55]], // Ruby & Gold
    [[0.48, 2.35, 3.6], [2.4, 2.9, 3.6]],   // Ice Cyan & Diamond White
    [[3.1, 0.65, 2.35], [1.15, 2.85, 3.3]], // Magenta & Aqua
    [[0.58, 3.3, 1.35], [3.1, 2.6, 0.62]],  // Emerald & Champagne
    [[3.5, 1.35, 0.38], [3.4, 0.5, 0.95]],  // Sunset Orange & Crimson Rose
    [[2.1, 0.9, 3.6], [3.4, 2.35, 0.92]],   // Royal Violet & Gold
    [[3.5, 2.65, 1.15], [3.3, 1.65, 0.5]]   // Pure Golden Willow
  ];

  const PALETTE_2027 = [[3.6, 2.75, 0.95], [3.55, 0.72, 0.58]]; // Golden Champagne & Warm Ruby

  const SHAPE_PEONY = 0;
  const SHAPE_WILLOW = 1;
  const SHAPE_RING = 2;
  const SHAPE_HEART = 3;
  const SHAPE_STAR = 4;
  const SHAPE_CROSSETTE = 5;
  const SHAPE_PALM = 6;
  const SHAPE_2027 = 7;
  const SHAPE_COUNT = 7; // Random shapes exclude the scheduled greeting.

  // ---------------------------------------------------------------------------
  // Math helpers
  // ---------------------------------------------------------------------------
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function rand(lo, hi) {
    return lo + Math.random() * (hi - lo);
  }

  function randInt(lo, hi) {
    return Math.floor(lo + Math.random() * (hi - lo + 1));
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function hslToHdr(h, s, l, gain, out) {
    h = ((h % 1) + 1) % 1;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h * 6) % 2) - 1));
    const m = l - c * 0.5;
    let r = 0, g = 0, b = 0;
    const seg = h * 6;
    if (seg < 1) { r = c; g = x; }
    else if (seg < 2) { r = x; g = c; }
    else if (seg < 3) { g = c; b = x; }
    else if (seg < 4) { g = x; b = c; }
    else if (seg < 5) { r = x; b = c; }
    else { r = c; b = x; }
    out[0] = (r + m) * gain;
    out[1] = (g + m) * gain;
    out[2] = (b + m) * gain;
  }

  function getSiteScale() {
    return (typeof siteScale === 'number' && siteScale > 0) ? siteScale : 1.953125;
  }

  function getListenerLocal(out) {
    const invS = 1 / getSiteScale();
    if (typeof cam !== 'undefined' && cam && cam.position) {
      out.x = cam.position.x * invS;
      out.y = cam.position.y * invS;
      out.z = cam.position.z * invS;
      return out;
    }
    if (typeof actor !== 'undefined' && actor && actor.position) {
      out.x = actor.position.x;
      out.y = actor.position.y + 1.5;
      out.z = actor.position.z;
      return out;
    }
    out.x = 0; out.y = 2; out.z = 14;
    return out;
  }

  function getPanValue(dx, dz) {
    const lenXZ = Math.hypot(dx, dz);
    if (lenXZ < 1e-3) return 0;
    if (typeof cam !== 'undefined' && cam && cam.matrixWorld && cam.matrixWorld.elements) {
      const e = cam.matrixWorld.elements;
      // Camera right axis is column 0 of matrixWorld
      const rx = e[0], rz = e[2];
      const rLen = Math.hypot(rx, rz) || 1;
      const dot = (dx * rx + dz * rz) / (lenXZ * rLen);
      return clamp(dot * 0.82, -0.82, 0.82);
    }
    return clamp(dx / Math.max(40, lenXZ) * 0.6, -0.75, 0.75);
  }

  // ---------------------------------------------------------------------------
  // State & Pooled Buffers
  // ---------------------------------------------------------------------------
  const MAX_PARTICLES = 14400;
  const TRAIL_RESERVE = 1800; // Reserve slots for main stars & shells

  const pPos = new Float32Array(MAX_PARTICLES * 3);
  const pCol = new Float32Array(MAX_PARTICLES * 3);
  const pSize = new Float32Array(MAX_PARTICLES);
  const pAlpha = new Float32Array(MAX_PARTICLES);
  const pTwinkle = new Float32Array(MAX_PARTICLES);

  // CPU simulation state (struct-of-arrays for zero GC)
  const sVx = new Float32Array(MAX_PARTICLES);
  const sVy = new Float32Array(MAX_PARTICLES);
  const sVz = new Float32Array(MAX_PARTICLES);
  const sBaseR = new Float32Array(MAX_PARTICLES);
  const sBaseG = new Float32Array(MAX_PARTICLES);
  const sBaseB = new Float32Array(MAX_PARTICLES);
  const sBaseSize = new Float32Array(MAX_PARTICLES);
  const sAge = new Float32Array(MAX_PARTICLES);
  const sLife = new Float32Array(MAX_PARTICLES);
  const sDrag = new Float32Array(MAX_PARTICLES);
  const sGrav = new Float32Array(MAX_PARTICLES);
  const sTrailTimer = new Float32Array(MAX_PARTICLES);
  const sTrailRate = new Float32Array(MAX_PARTICLES);
  // kind: 0 = plain star, 1 = trail spark, 2 = crossette comet (splits!), 3 = palm/willow streamer
  const sKind = new Uint8Array(MAX_PARTICLES);
  const sSplitDone = new Uint8Array(MAX_PARTICLES);
  const sSplitAt = new Float32Array(MAX_PARTICLES);
  const sFadePow = new Float32Array(MAX_PARTICLES);

  let activeCount = 0;
  let lastUploadedCount = 0;

  // Ascending shells pool (max 84 concurrent shells)
  const shells = [];
  const pendingLaunches = [];

  // Runtime state
  let initialized = false;
  let group = null;
  let points = null;
  let geo = null;
  let mat = null;
  let posAttr = null;
  let colAttr = null;
  let sizeAttr = null;
  let alphaAttr = null;
  let twinkleAttr = null;
  let flashLight = null;
  let flashPower = 0;
  let flashDecay = 2.6;

  let active = false;

  let toastShown = false;
  let audioUnlockTried = false;
  let simTime = 0;
  let salvoTimer = 0.25;
  let salvoBarrageTimer = 3.2;
  let volleyTimer = 9.5;
  let launchCount = 0;
  let burstCount = 0;
  let lastSiteIdx = -1;
  let lastShape = -1;

  // Audio voice rate-limiting (stores expiry aud.currentTime values)
  const launchVoices = [];
  const burstVoices = [];
  const crackleVoices = [];
  const barrageVoices = [];

  // Real recorded firework SFX (Schemes B + D + E + F)
  const SFX_URLS = {
    boom: 'FW_SFX_boom',
    whistle: 'FW_SFX_whistle',
    barrage: 'FW_SFX_barrage',
    reverb: 'FW_SFX_reverb'
  };
  const sfxBuffers = { boom: null, whistle: null, barrage: null, reverb: null };
  const sfxState = { loaded: [], failed: [] };
  const sfxInFlight = { boom: false, whistle: false, barrage: false, reverb: false };
  let fwComp = null;
  let fwMasterGain = null;
  let fwBusCtx = null;
  let ambienceNode = null;
  let ambienceGain = null;
  let ambienceStopTimer = null;

  const tmpListener = { x: 0, y: 2, z: 14 };
  const tmpColor = [0, 0, 0];

  // ---------------------------------------------------------------------------
  // GPU / Scene initialization (lazy, attaches inside `project`)
  // ---------------------------------------------------------------------------
  function initScene() {
    if (initialized) return true;
    if (typeof T === 'undefined' || typeof project === 'undefined' || !project) return false;

    group = new T.Group();
    group.name = 'Fireworks2027';
    group.visible = false;

    geo = new T.BufferGeometry();
    posAttr = new T.BufferAttribute(pPos, 3);
    colAttr = new T.BufferAttribute(pCol, 3);
    sizeAttr = new T.BufferAttribute(pSize, 1);
    alphaAttr = new T.BufferAttribute(pAlpha, 1);
    twinkleAttr = new T.BufferAttribute(pTwinkle, 1);

    if (typeof T.DynamicDrawUsage !== 'undefined') {
      posAttr.setUsage(T.DynamicDrawUsage);
      colAttr.setUsage(T.DynamicDrawUsage);
      sizeAttr.setUsage(T.DynamicDrawUsage);
      alphaAttr.setUsage(T.DynamicDrawUsage);
      twinkleAttr.setUsage(T.DynamicDrawUsage);
    }

    geo.setAttribute('position', posAttr);
    geo.setAttribute('aColor', colAttr);
    geo.setAttribute('aSize', sizeAttr);
    geo.setAttribute('aAlpha', alphaAttr);
    geo.setAttribute('aTwinkle', twinkleAttr);
    geo.setDrawRange(0, 0);

    mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: T.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uProjScale: { value: 800 }
      },
      vertexShader: [
        'uniform float uTime;',
        'uniform float uProjScale;',
        'attribute vec3 aColor;',
        'attribute float aSize;',
        'attribute float aAlpha;',
        'attribute float aTwinkle;',
        'varying vec3 vColor;',
        'varying float vAlpha;',
        'void main() {',
        '  if (aAlpha <= 0.002) {',
        '    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);',
        '    gl_PointSize = 0.0;',
        '    vAlpha = 0.0;',
        '    vColor = vec3(0.0);',
        '    return;',
        '  }',
        '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
        '  if (mv.z > -0.2) {',
        '    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);',
        '    gl_PointSize = 0.0;',
        '    vAlpha = 0.0;',
        '    vColor = vec3(0.0);',
        '    return;',
        '  }',
        '  float tw = 1.0;',
        '  if (aTwinkle > 0.0) {',
        '    float freq = fract(aTwinkle) * 28.0 + 9.0;',
        '    float phase = floor(aTwinkle) * 1.37;',
        '    float wave = 0.5 + 0.5 * sin(uTime * freq + phase);',
        '    tw = mix(0.28, 1.42, wave * wave);',
        '  }',
        '  gl_Position = projectionMatrix * mv;',
        '  float px = (aSize * uProjScale) / max(1.0, -mv.z);',
        '  gl_PointSize = clamp(px * (tw > 1.12 ? 1.18 : 1.0), 1.6, 46.0);',
        '  vColor = aColor;',
        '  vAlpha = aAlpha * tw;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'varying vec3 vColor;',
        'varying float vAlpha;',
        'void main() {',
        '  if (vAlpha <= 0.002) discard;',
        '  vec2 uv = gl_PointCoord - 0.5;',
        '  float d = length(uv) * 2.0;',
        '  if (d > 1.0) discard;',
        '  float core = exp(-d * d * 8.5);',
        '  float halo = pow(max(0.0, 1.0 - d), 2.15);',
        '  vec3 hdr = vColor * (halo * 0.88 + core * 0.95) + vec3(core * 0.65);',
        '  float a = clamp(vAlpha, 0.0, 2.2);',
        '  gl_FragColor = vec4(hdr * a, clamp(halo * a, 0.0, 1.0));',
        '}'
      ].join('\n')
    });

    points = new T.Points(geo, mat);
    points.name = 'FireworksParticles';
    points.frustumCulled = false;
    points.renderOrder = 25;
    group.add(points);

    // Pooled sky/rooftop flash PointLight (distance MUST be in world units -> * siteScale)
    const s = getSiteScale();
    flashLight = new T.PointLight(0xffdfa8, 0, 320 * s, 1.4);
    flashLight.position.set(0, 62, -90);
    flashLight.castShadow = false;
    flashLight.name = 'FireworksFlashLight';
    group.add(flashLight);

    project.add(group);
    initialized = true;
    return true;
  }

  // ---------------------------------------------------------------------------
  // Web Audio Synthesizer (primary campus audio bus ONLY - never heliAC!)
  // ---------------------------------------------------------------------------
  function pruneVoices(arr, now) {
    for (let i = arr.length - 1; i >= 0; i--) {
      if (arr[i] <= now) arr.splice(i, 1);
    }
  }

  function getReadyAudio() {
    if (typeof muted !== 'undefined' && muted) return null;
    if (document.hidden) return null;
    if (typeof inside !== 'undefined' && inside) return null;
    if (typeof aud === 'undefined' || !aud) return null;
    if (typeof master === 'undefined' || !master) return null;
    if (typeof buffer === 'undefined' || !buffer) return null;
    if (aud.state !== 'running') return null;
    return aud;
  }

  function tryUnlockAudioOnce() {
    if (audioUnlockTried) return;
    audioUnlockTried = true;
    if (typeof muted !== 'undefined' && muted) return;
    if (document.hidden) return;
    if (typeof inside !== 'undefined' && inside) return;
    if (typeof unlockCampusAudio === 'function') {
      try { unlockCampusAudio(); } catch (e) {}
    }
    ensureSfxLoaded();
  }

  function ensureFwBus(ac) {
    if (fwComp && fwMasterGain && fwBusCtx === ac) return fwComp;
    fwBusCtx = ac;
    fwComp = ac.createDynamicsCompressor();
    fwComp.threshold.value = -8;
    fwComp.knee.value = 16;
    fwComp.ratio.value = 5;
    fwComp.attack.value = 0.004;
    fwComp.release.value = 0.16;
    fwMasterGain = ac.createGain();
    fwMasterGain.gain.value = 0.95;
    fwComp.connect(fwMasterGain);
    fwMasterGain.connect(master);
    return fwComp;
  }

  function decodeBase64Audio(dataUrl) {
    const comma = dataUrl.indexOf(',');
    const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function loadSfxSample(key) {
    if (sfxBuffers[key] || sfxInFlight[key]) return;
    if (typeof aud === 'undefined' || !aud) return;
    const url = SFX_URLS[key];
    if (!url || /^FW_SFX_/.test(url)) return;
    sfxInFlight[key] = true;
    const ac = aud;
    const arrayBufPromise = url.indexOf('data:') === 0
      ? Promise.resolve().then(function () { return decodeBase64Audio(url); })
      : fetch(url).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.arrayBuffer();
        });
    arrayBufPromise
      .then(function (ab) { return ac.decodeAudioData(ab); })
      .then(function (decoded) {
        sfxBuffers[key] = decoded;
        sfxInFlight[key] = false;
        if (sfxState.loaded.indexOf(key) < 0) sfxState.loaded.push(key);
        const fIdx = sfxState.failed.indexOf(key);
        if (fIdx >= 0) sfxState.failed.splice(fIdx, 1);
      })
      .catch(function () {
        sfxInFlight[key] = false;
        if (sfxState.failed.indexOf(key) < 0) sfxState.failed.push(key);
      });
  }

  function ensureSfxLoaded() {
    if (typeof aud === 'undefined' || !aud) return;
    loadSfxSample('boom');
    loadSfxSample('whistle');
    loadSfxSample('barrage');
    loadSfxSample('reverb');
  }

  function createPanner(ac, dx, dz, panJitter) {
    const dest = (typeof master !== 'undefined' && master) ? ensureFwBus(ac) : ac.destination;
    if (typeof ac.createStereoPanner === 'function') {
      const p = ac.createStereoPanner();
      p.pan.value = clamp(getPanValue(dx, dz) + (panJitter || 0), -0.9, 0.9);
      p.connect(dest);
      return p;
    }
    const g = ac.createGain();
    g.connect(dest);
    return g;
  }

  function syncAmbienceAudio(shouldPlay) {
    const ac = getReadyAudio();
    const want = !!shouldPlay && !!ac && !!sfxBuffers.reverb;
    if (want) {
      if (ambienceStopTimer) { clearTimeout(ambienceStopTimer); ambienceStopTimer = null; }
      if (ambienceNode) {
        try {
          ambienceGain.gain.cancelScheduledValues(ac.currentTime);
          ambienceGain.gain.setTargetAtTime(0.32, ac.currentTime, 0.4);
        } catch (e) {}
        return;
      }
      try {
        const dest = ensureFwBus(ac);
        const src = ac.createBufferSource();
        src.buffer = sfxBuffers.reverb;
        src.loop = true;
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 4500;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, ac.currentTime);
        g.gain.linearRampToValueAtTime(0.32, ac.currentTime + 1.6);
        src.connect(lp).connect(g).connect(dest);
        const maxOff = Math.max(0, Math.min(30, sfxBuffers.reverb.duration - 2));
        src.start(ac.currentTime, rand(0, maxOff));
        ambienceNode = src;
        ambienceGain = g;
      } catch (e) {
        ambienceNode = null;
        ambienceGain = null;
      }
    } else if (ambienceNode) {
      const node = ambienceNode;
      const g = ambienceGain;
      ambienceNode = null;
      ambienceGain = null;
      if (ambienceStopTimer) { clearTimeout(ambienceStopTimer); ambienceStopTimer = null; }
      try {
        const ctxNow = (typeof aud !== 'undefined' && aud) ? aud.currentTime : 0;
        if (g) {
          g.gain.cancelScheduledValues(ctxNow);
          g.gain.setValueAtTime(Math.max(0.0001, g.gain.value || 0.0001), ctxNow);
          g.gain.exponentialRampToValueAtTime(0.0001, ctxNow + 0.6);
        }
        node.stop(ctxNow + 0.64);
      } catch (e) {
        try { node.stop(); } catch (e2) {}
      }
      ambienceStopTimer = setTimeout(function () {
        ambienceStopTimer = null;
        try { node.disconnect(); } catch (e) {}
        try { if (g) g.disconnect(); } catch (e) {}
      }, 720);
    }
  }

  function playBarrageLayer(x, z, gainScale) {
    const ac = getReadyAudio();
    if (!ac || !sfxBuffers.barrage) return;
    const now = ac.currentTime;
    pruneVoices(barrageVoices, now);
    if (barrageVoices.length >= 2) return;

    const L = getListenerLocal(tmpListener);
    const dx = x - L.x, dz = z - L.z;
    const rate = rand(0.92, 1.08);
    const dur = sfxBuffers.barrage.duration / rate;
    barrageVoices.push(now + dur);

    const out = createPanner(ac, dx, dz, rand(-0.22, 0.22));
    const src = ac.createBufferSource();
    src.buffer = sfxBuffers.barrage;
    src.playbackRate.value = rate;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(clamp(gainScale || 0.56, 0.12, 0.85), now + 0.04);
    g.gain.setValueAtTime(clamp(gainScale || 0.56, 0.12, 0.85), now + Math.max(0.1, dur - 0.35));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(g).connect(out);
    src.start(now);
    src.onended = function () {
      try { out.disconnect(); } catch (e) {}
    };
  }

  function playVolleyWhistle(x, z) {
    const ac = getReadyAudio();
    if (!ac || !sfxBuffers.whistle) return;
    const now = ac.currentTime;
    const L = getListenerLocal(tmpListener);
    const dx = x - L.x, dz = z - L.z;
    const rate = rand(0.94, 1.06);
    const playDur = Math.min(4.2, sfxBuffers.whistle.duration / rate);
    const out = createPanner(ac, dx, dz, rand(-0.35, 0.35));
    const src = ac.createBufferSource();
    src.buffer = sfxBuffers.whistle;
    src.playbackRate.value = rate;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.55, now + 0.05);
    g.gain.setValueAtTime(0.55, now + Math.max(0.1, playDur - 0.45));
    g.gain.exponentialRampToValueAtTime(0.0001, now + playDur);
    src.connect(g).connect(out);
    src.start(now, 0, Math.min(sfxBuffers.whistle.duration, playDur * rate));
    src.onended = function () {
      try { out.disconnect(); } catch (e) {}
    };
  }

  function playLaunchAudio(x, y, z, ascentDur) {
    const ac = getReadyAudio();
    if (!ac) return;
    const now = ac.currentTime;
    pruneVoices(launchVoices, now);

    // Scheme D real whistle sample when decoded
    if (sfxBuffers.whistle) {
      if (launchVoices.length >= 4) return;
      if (Math.random() > 0.40) return;
      const L = getListenerLocal(tmpListener);
      const dx = x - L.x, dy = y - L.y, dz = z - L.z;
      const dist = Math.hypot(dx, dy, dz);
      const atten = clamp(1 / (1 + dist * 0.0095), 0.16, 1.0);
      const rate = rand(0.92, 1.12);
      const playDur = clamp(ascentDur + 0.55, 1.1, 2.5);
      const srcDur = Math.min(sfxBuffers.whistle.duration, playDur * rate);
      launchVoices.push(now + playDur);

      const out = createPanner(ac, dx, dz, 0);
      const src = ac.createBufferSource();
      src.buffer = sfxBuffers.whistle;
      src.playbackRate.value = rate;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.48 * atten, now + 0.04);
      g.gain.setValueAtTime(0.48 * atten, now + Math.max(0.08, playDur - 0.3));
      g.gain.exponentialRampToValueAtTime(0.0001, now + playDur);
      src.connect(g).connect(out);
      src.start(now, 0, srcDur);
      src.onended = function () {
        try { out.disconnect(); } catch (e) {}
      };
      return;
    }

    if (launchVoices.length >= 6) return;

    const L = getListenerLocal(tmpListener);
    const dx = x - L.x, dy = y - L.y, dz = z - L.z;
    const dist = Math.hypot(dx, dy, dz);
    const atten = clamp(1 / (1 + dist * 0.011), 0.08, 0.95);
    const dur = clamp(ascentDur * 0.92, 0.55, 1.55);
    launchVoices.push(now + dur);

    const out = createPanner(ac, dx, dz, 0);

    // 1. Filtered air whoosh (bandpass noise)
    const nSrc = ac.createBufferSource();
    nSrc.buffer = buffer;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.65;
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.exponentialRampToValueAtTime(1480, now + dur * 0.45);
    bp.frequency.exponentialRampToValueAtTime(760, now + dur);
    const nGain = ac.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(0.11 * atten, now + 0.045);
    nGain.gain.exponentialRampToValueAtTime(0.025 * atten, now + dur * 0.7);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    nSrc.connect(bp).connect(nGain).connect(out);
    nSrc.start(now, Math.random() * 4.0, dur + 0.02);

    // 2. Rising whistle sweep (650Hz -> 1850Hz) with gentle vibrato
    if (Math.random() < 0.78) {
      const pitchMul = rand(0.92, 1.12);
      const osc = ac.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(650 * pitchMul, now);
      osc.frequency.exponentialRampToValueAtTime(1850 * pitchMul, now + dur * 0.88);

      const lfo = ac.createOscillator();
      const lfoGain = ac.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = rand(15, 22);
      lfoGain.gain.value = 34 * pitchMul;
      lfo.connect(lfoGain).connect(osc.frequency);

      const wGain = ac.createGain();
      wGain.gain.setValueAtTime(0.0001, now);
      wGain.gain.linearRampToValueAtTime(0.032 * atten, now + 0.08);
      wGain.gain.exponentialRampToValueAtTime(0.018 * atten, now + dur * 0.72);
      wGain.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.94);

      osc.connect(wGain).connect(out);
      lfo.start(now);
      osc.start(now);
      lfo.stop(now + dur);
      osc.stop(now + dur);
    }

    nSrc.onended = function () {
      try { out.disconnect(); } catch (e) {}
    };
  }

  function playBurstAudio(x, y, z, shape, scaleMul) {
    const ac = getReadyAudio();
    if (!ac) return;
    const now = ac.currentTime;
    pruneVoices(burstVoices, now);
    if (burstVoices.length >= 9) return;

    const L = getListenerLocal(tmpListener);
    const dx = x - L.x, dy = y - L.y, dz = z - L.z;
    const dist = Math.hypot(dx, dy, dz);

    // Scheme B real heavy sky-bang sample when decoded
    if (sfxBuffers.boom) {
      const is2027 = shape === SHAPE_2027;
      const delay = clamp(dist / 340, 0.03, 0.48);
      const t0 = now + delay;
      const atten = clamp(1 / (1 + dist * 0.0048), 0.24, 1.0) * scaleMul;
      const rate = is2027 ? rand(0.84, 0.94) : rand(0.88, 1.14);
      const playDur = sfxBuffers.boom.duration / rate;
      burstVoices.push(t0 + Math.min(1.6, playDur));

      const out = createPanner(ac, dx, dz, 0);
      const src = ac.createBufferSource();
      src.buffer = sfxBuffers.boom;
      src.playbackRate.value = rate;

      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = clamp(14000 / (1 + dist * 0.025), 2400, 14000);

      const g = ac.createGain();
      g.gain.value = (is2027 ? 1.18 : 0.92) * atten;

      if (is2027) {
        const shelf = ac.createBiquadFilter();
        shelf.type = 'lowshelf';
        shelf.frequency.value = 120;
        shelf.gain.value = 3.5;
        src.connect(shelf).connect(lp).connect(g).connect(out);
      } else {
        src.connect(lp).connect(g).connect(out);
      }

      src.start(t0);
      src.onended = function () {
        try { out.disconnect(); } catch (e) {}
      };
      return;
    }

    // Speed-of-sound delay (clamped to [0.04, 0.55]s)
    const delay = clamp(dist / 340, 0.04, 0.55);
    const t0 = now + delay;

    // Gentle distance curve so far booms still sound warm & deep
    const subAtten = clamp(1 / (1 + dist * 0.0052), 0.18, 1.0) * scaleMul;
    const hiAtten = clamp(1 / (1 + dist * 0.0115), 0.08, 0.95) * scaleMul;

    burstVoices.push(t0 + 0.95);
    const out = createPanner(ac, dx, dz, 0);

    // 1. Deep punchy sub-bass boom (115Hz -> 32Hz sine drop)
    const sub = ac.createOscillator();
    sub.type = 'sine';
    const fStart = 115 * rand(0.92, 1.08);
    sub.frequency.setValueAtTime(fStart, t0);
    sub.frequency.exponentialRampToValueAtTime(32, t0 + 0.42);
    const subGain = ac.createGain();
    subGain.gain.setValueAtTime(0.0001, t0);
    subGain.gain.linearRampToValueAtTime(0.36 * subAtten, t0 + 0.008);
    subGain.gain.exponentialRampToValueAtTime(0.08 * subAtten, t0 + 0.16);
    subGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.56);
    sub.connect(subGain).connect(out);
    sub.start(t0);
    sub.stop(t0 + 0.58);

    // 2. Lowpass noise thump + sky echo tail
    const bSrc = ac.createBufferSource();
    bSrc.buffer = buffer;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(920, t0);
    lp.frequency.exponentialRampToValueAtTime(145, t0 + 0.62);
    const bGain = ac.createGain();
    bGain.gain.setValueAtTime(0.0001, t0);
    bGain.gain.linearRampToValueAtTime(0.34 * subAtten, t0 + 0.006);
    bGain.gain.exponentialRampToValueAtTime(0.06 * subAtten, t0 + 0.24);
    bGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.88);
    bSrc.connect(lp).connect(bGain).connect(out);
    bSrc.start(t0, Math.random() * 4.2, 0.92);

    // 3. Initial crisp crack transient
    const cSrc = ac.createBufferSource();
    cSrc.buffer = buffer;
    const hp = ac.createBiquadFilter();
    hp.type = 'bandpass';
    hp.Q.value = 0.9;
    hp.frequency.setValueAtTime(rand(1900, 2900), t0);
    const cGain = ac.createGain();
    cGain.gain.setValueAtTime(0.0001, t0);
    cGain.gain.linearRampToValueAtTime(0.18 * hiAtten, t0 + 0.003);
    cGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.095);
    cSrc.connect(hp).connect(cGain).connect(out);
    cSrc.start(t0, Math.random() * 5.0, 0.11);

    // 4. Randomized crisp high-frequency crackling pops / fizzle tail
    pruneVoices(crackleVoices, now);
    const wantPops = shape === SHAPE_WILLOW || shape === SHAPE_CROSSETTE
      ? randInt(6, 9)
      : shape === SHAPE_PEONY || shape === SHAPE_PALM
        ? randInt(4, 7)
        : randInt(2, 4);
    const avail = Math.max(0, 16 - crackleVoices.length);
    const pops = Math.min(wantPops, avail);
    let lastNode = bSrc;
    let lastEnd = t0 + 0.92;
    for (let i = 0; i < pops; i++) {
      const pt = t0 + rand(0.14, shape === SHAPE_WILLOW ? 1.55 : 0.92);
      const pDur = rand(0.022, 0.058);
      const pEnd = pt + pDur + 0.01;
      crackleVoices.push(pt + pDur);

      const pSrc = ac.createBufferSource();
      pSrc.buffer = buffer;
      const pf = ac.createBiquadFilter();
      pf.type = 'bandpass';
      pf.frequency.value = rand(2100, 5200);
      pf.Q.value = rand(2.2, 4.4);
      const pg = ac.createGain();
      const pAmp = rand(0.045, 0.095) * hiAtten;
      pg.gain.setValueAtTime(0.0001, pt);
      pg.gain.linearRampToValueAtTime(pAmp, pt + 0.0025);
      pg.gain.exponentialRampToValueAtTime(0.0001, pt + pDur);
      pSrc.connect(pf).connect(pg).connect(out);
      pSrc.start(pt, Math.random() * 5.5, pDur + 0.01);
      if (pEnd > lastEnd) {
        lastEnd = pEnd;
        lastNode = pSrc;
      }
    }

    lastNode.onended = function () {
      try { out.disconnect(); } catch (e) {}
    };
  }

  function playMicroSplitAudio(x, y, z) {
    const ac = getReadyAudio();
    if (!ac) return;
    const now = ac.currentTime;
    pruneVoices(crackleVoices, now);
    if (crackleVoices.length >= 16) return;

    const L = getListenerLocal(tmpListener);
    const dx = x - L.x, dy = y - L.y, dz = z - L.z;
    const dist = Math.hypot(dx, dy, dz);
    const delay = clamp(dist / 340, 0.04, 0.55);
    const atten = clamp(1 / (1 + dist * 0.012), 0.07, 0.75);
    const t0 = now + delay;
    crackleVoices.push(t0 + 0.09);

    const out = createPanner(ac, dx, dz, rand(-0.1, 0.1));
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = rand(1800, 3800);
    bp.Q.value = 1.9;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.09 * atten, t0 + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);
    src.connect(bp).connect(g).connect(out);
    src.start(t0, Math.random() * 5.0, 0.09);
    src.onended = function () {
      try { out.disconnect(); } catch (e) {}
    };
  }

  // ---------------------------------------------------------------------------
  // Particle Pool Management (dense swap-with-last active array)
  // ---------------------------------------------------------------------------
  function spawnParticle(
    x, y, z, vx, vy, vz,
    r, g, b, size, life, drag, grav,
    twinkle, kind, trailRate, fadePow
  ) {
    const cap = kind === 1 ? (MAX_PARTICLES - TRAIL_RESERVE) : MAX_PARTICLES;
    if (activeCount >= cap) return -1;
    const i = activeCount++;
    const i3 = i * 3;
    pPos[i3] = x;
    pPos[i3 + 1] = y;
    pPos[i3 + 2] = z;
    pCol[i3] = r;
    pCol[i3 + 1] = g;
    pCol[i3 + 2] = b;
    pSize[i] = size;
    pAlpha[i] = 1.0;
    pTwinkle[i] = twinkle;

    sVx[i] = vx;
    sVy[i] = vy;
    sVz[i] = vz;
    sBaseR[i] = r;
    sBaseG[i] = g;
    sBaseB[i] = b;
    sBaseSize[i] = size;
    sAge[i] = 0;
    sLife[i] = life;
    sDrag[i] = drag;
    sGrav[i] = grav;
    sTrailTimer[i] = Math.random() * (trailRate || 0.05);
    sTrailRate[i] = trailRate || 0;
    sKind[i] = kind || 0;
    sSplitDone[i] = 0;
    sSplitAt[i] = 0;
    sFadePow[i] = fadePow || 1.6;
    return i;
  }

  function removeParticle(i) {
    const last = --activeCount;
    if (i === last) return;
    const i3 = i * 3, l3 = last * 3;
    pPos[i3] = pPos[l3];
    pPos[i3 + 1] = pPos[l3 + 1];
    pPos[i3 + 2] = pPos[l3 + 2];
    pCol[i3] = pCol[l3];
    pCol[i3 + 1] = pCol[l3 + 1];
    pCol[i3 + 2] = pCol[l3 + 2];
    pSize[i] = pSize[last];
    pAlpha[i] = pAlpha[last];
    pTwinkle[i] = pTwinkle[last];

    sVx[i] = sVx[last];
    sVy[i] = sVy[last];
    sVz[i] = sVz[last];
    sBaseR[i] = sBaseR[last];
    sBaseG[i] = sBaseG[last];
    sBaseB[i] = sBaseB[last];
    sBaseSize[i] = sBaseSize[last];
    sAge[i] = sAge[last];
    sLife[i] = sLife[last];
    sDrag[i] = sDrag[last];
    sGrav[i] = sGrav[last];
    sTrailTimer[i] = sTrailTimer[last];
    sTrailRate[i] = sTrailRate[last];
    sKind[i] = sKind[last];
    sSplitDone[i] = sSplitDone[last];
    sSplitAt[i] = sSplitAt[last];
    sFadePow[i] = sFadePow[last];
  }

  function clearAll() {
    for (const sprite of glows) sprite.visible = false;
    activeCount = 0;
    shells.length = 0;
    pendingLaunches.length = 0;
    flashPower = 0;
    if (flashLight) flashLight.intensity = 0;
    if (geo) geo.setDrawRange(0, 0);
    if (group) group.visible = false;
  }

  // ---------------------------------------------------------------------------
  // Sample the glyphs only during the event. Narrow screens get two lines.
  const lettering = new Map();
  function greeting(narrow) {
    if (lettering.has(narrow)) return lettering.get(narrow);
    const canvas = document.createElement('canvas');
    canvas.width = narrow ? 420 : 700;
    canvas.height = narrow ? 224 : 116;
    const ctx = canvas.getContext('2d');
    ctx.font = 'bold 96px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = canvas.width, h = canvas.height;
    if (narrow) {
      ctx.fillText('2027', w/2, 55);
      ctx.fillText('新年快乐', w/2, 161);
    } else ctx.fillText('2027 新年快乐', w/2, 56, w-8);
    const pixels = ctx.getImageData(0,0,w,h).data, points = [];
    for (let y=2; y<h; y+=4) for (let x=2; x<w; x+=4) {
      if (pixels[(y*w+x)*4+3] > 96) points.push([x/w-.5, (h/2-y)/w]);
    }
    lettering.set(narrow, points);
    return points;
  }

  // Antonio Borrillo, CC0 https://commons.wikimedia.org/wiki/File:Fireworks40.JPG
  const glows = [];
  let photo;
  function ignitePhoto(x,y,z,scale) {
    if (!photo) {
      photo = new T.TextureLoader().load('FW_SKY_PHOTO');
      photo.colorSpace = T.SRGBColorSpace;
    }
    let sprite = glows.find(s => !s.visible);
    if (!sprite) {
      if (glows.length >= 8) return;
      const material = new T.SpriteMaterial({map:photo, fog:false, transparent:true,
        blending:T.AdditiveBlending, depthWrite:false});
      sprite = new T.Sprite(material);
      sprite.center.set(.38,.43);
      glows.push(sprite);
      group.add(sprite);
    }
    sprite.visible = true;
    sprite.position.set(x,y,z);
    sprite.material.color.set(pick([0xfffaf0,0xffdfaf,0xff8aba,0xf6c7ff,0x96caff]));
    sprite.material.rotation = rand(0,Math.PI*2);
    sprite.userData = {age:0, scale};
  }
  function stepGlows(dt) {
    for (const sprite of glows) {
      if (!sprite.visible) continue;
      const t = (sprite.userData.age += dt)/1.95;
      if (t >= 1) { sprite.visible = false; continue; }
      const size = sprite.userData.scale*(1-Math.exp(-5*t));
      sprite.scale.set(52*size,39*size,1);
      sprite.material.opacity = Math.min(1,t*10)*(1-t)*.89;
    }
  }

  function triggerFlash(x, y, z, r, g, b, intensity) {
    if (!flashLight) return;
    flashLight.position.set(x, y, z);
    const maxC = Math.max(r, g, b, 0.001);
    flashLight.color.setRGB(
      0.5 + 0.5 * (r / maxC),
      0.5 + 0.5 * (g / maxC),
      0.5 + 0.5 * (b / maxC)
    );
    flashPower = Math.max(flashPower, intensity);
    flashDecay = 2.4;
  }

  function makeBurstBasis(x, z) {
    // Orient planar shapes (heart, star, rings) generally toward campus center / viewer
    const L = getListenerLocal(tmpListener);
    let nx = L.x - x, nz = L.z - z;
    const len = Math.hypot(nx, nz);
    let baseYaw;
    if (len > 4) {
      baseYaw = Math.atan2(nx, nz) + rand(-0.35, 0.35);
    } else {
      baseYaw = rand(0, Math.PI * 2);
    }
    const rx = Math.cos(baseYaw), rz = -Math.sin(baseYaw);
    return { rx, rz, yaw: baseYaw };
  }

  function explodeShell(shell) {
    burstCount++;
    const x = shell.x, y = shell.y, z = shell.z;
    const shape = shell.shape;
    const scale = shell.scale;
    const pal = shell.palette;
    const c1 = pal[0], c2 = pal[1];

    if (shape !== SHAPE_2027 && (shell.grand || Math.random()<.4)) ignitePhoto(x,y,z,scale);
    playBurstAudio(x, y, z, shape, scale);
    triggerFlash(x, y, z, c1[0], c1[1], c1[2], (shell.grand ? 520 : 340) * scale);

    // Core ignition flash puff
    const puffN = shape === SHAPE_2027 ? 6 : 10;
    for (let k = 0; k < puffN; k++) {
      spawnParticle(
        x + rand(-0.8, 0.8), y + rand(-0.8, 0.8), z + rand(-0.8, 0.8),
        rand(-5, 5), rand(-5, 5), rand(-5, 5),
        3.6, 3.3, 2.7,
        shape === SHAPE_2027 ? rand(1.4, 2.2) : rand(1.9, 3.1),
        shape === SHAPE_2027 ? rand(0.12, 0.22) : rand(0.16, 0.28),
        4.5, 0, 0, 1, 0, 2.2
      );
    }

    if (shape === SHAPE_PEONY) {
      // 1. Peony / Chrysanthemum sphere with glowing trailing fade & inner core
      const n = Math.round(168 * scale);
      const speed = rand(21, 27) * scale;
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < n; i++) {
        const yOff = 1 - (i / Math.max(1, n - 1)) * 2;
        const rad = Math.sqrt(Math.max(0, 1 - yOff * yOff));
        const theta = goldenAngle * i + rand(-0.08, 0.08);
        const dx = Math.cos(theta) * rad;
        const dz = Math.sin(theta) * rad;
        const sp = speed * rand(0.88, 1.12);
        const useAlt = Math.random() < 0.24;
        const col = useAlt ? c2 : c1;
        spawnParticle(
          x, y, z,
          dx * sp, yOff * sp, dz * sp,
          col[0] * rand(0.92, 1.14), col[1] * rand(0.92, 1.14), col[2] * rand(0.92, 1.14),
          rand(0.95, 1.42), rand(1.75, 2.55), 1.45, 7.2,
          Math.random() < 0.22 ? rand(1, 30) : 0,
          0, i % 2 === 0 ? 0.068 : 0, 1.55
        );
      }
      // Inner pistil core
      const innerN = 38;
      const innerSp = speed * 0.46;
      for (let i = 0; i < innerN; i++) {
        const u = Math.random() * 2 - 1;
        const a = rand(0, Math.PI * 2);
        const rXZ = Math.sqrt(Math.max(0, 1 - u * u));
        spawnParticle(
          x, y, z,
          Math.cos(a) * rXZ * innerSp, u * innerSp, Math.sin(a) * rXZ * innerSp,
          c2[0] * 1.15, c2[1] * 1.15, c2[2] * 1.15,
          rand(0.85, 1.25), rand(1.15, 1.75), 1.75, 5.8,
          rand(1, 25), 0, 0, 1.8
        );
      }
    } else if (shape === SHAPE_WILLOW) {
      // 2. Golden weeping willow (slow gravity droop + long sparkling ember trails)
      const n = Math.round(148 * scale);
      const speed = rand(16, 22) * scale;
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < n; i++) {
        const yOff = 1 - (i / Math.max(1, n - 1)) * 2;
        const rad = Math.sqrt(Math.max(0, 1 - yOff * yOff));
        const theta = goldenAngle * i + rand(-0.14, 0.14);
        const sp = speed * rand(0.76, 1.16);
        const warm = rand(0.85, 1.18);
        spawnParticle(
          x, y, z,
          Math.cos(theta) * rad * sp, yOff * sp + 3.2, Math.sin(theta) * rad * sp,
          3.2 * warm, 2.25 * warm, 0.78 * warm,
          rand(1.0, 1.48), rand(2.85, 4.1), 1.18, 9.6,
          rand(1, 40), 3, 0.085, 1.35
        );
      }
    } else if (shape === SHAPE_RING) {
      // 3. Single & double concentric rainbow rings
      const basis = makeBurstBasis(x, z);
      const tilt = rand(-0.32, 0.32);
      const sinT = Math.sin(tilt), cosT = Math.cos(tilt);
      const ux = basis.rx, uz = basis.rz;
      const vx = -uz * sinT, vy = cosT, vz = ux * sinT;
      const hueBase = Math.random();
      const outerN = Math.round(92 * scale);
      const outerSp = rand(21, 26) * scale;
      for (let i = 0; i < outerN; i++) {
        const ang = (i / outerN) * Math.PI * 2;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        hslToHdr(hueBase + i / outerN, 0.96, 0.62, 3.1, tmpColor);
        spawnParticle(
          x, y, z,
          (ux * ca + vx * sa) * outerSp,
          (vy * sa) * outerSp,
          (uz * ca + vz * sa) * outerSp,
          tmpColor[0], tmpColor[1], tmpColor[2],
          rand(1.1, 1.55), rand(1.9, 2.55), 1.35, 6.2,
          i % 3 === 0 ? rand(1, 24) : 0,
          0, i % 3 === 0 ? 0.08 : 0, 1.6
        );
      }
      if (Math.random() < 0.7) {
        const innerN = Math.round(56 * scale);
        const innerSp = outerSp * 0.56;
        for (let i = 0; i < innerN; i++) {
          const ang = (i / innerN) * Math.PI * 2;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          hslToHdr(hueBase + 0.5 - i / innerN, 0.95, 0.65, 3.0, tmpColor);
          spawnParticle(
            x, y, z,
            (ux * ca + vx * sa) * innerSp,
            (vy * sa) * innerSp,
            (uz * ca + vz * sa) * innerSp,
            tmpColor[0], tmpColor[1], tmpColor[2],
            rand(0.95, 1.35), rand(1.75, 2.35), 1.4, 5.8,
            rand(1, 28), 0, 0, 1.7
          );
        }
      }
    } else if (shape === SHAPE_HEART) {
      // 4. Parametric heart (心形)
      const basis = makeBurstBasis(x, z);
      const ux = basis.rx, uz = basis.rz;
      const hr = rand(1.25, 1.65) * scale;
      const n = 118;
      const pinkA = [3.5, 0.58, 1.45];
      const pinkB = [3.6, 1.45, 2.15];
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2;
        const st = Math.sin(t);
        const hx = 16 * st * st * st;
        const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        const col = i % 2 === 0 ? pinkA : pinkB;
        spawnParticle(
          x, y, z,
          ux * hx * hr + rand(-0.6, 0.6),
          hy * hr + 2.2 + rand(-0.6, 0.6),
          uz * hx * hr + rand(-0.6, 0.6),
          col[0], col[1], col[2],
          rand(1.18, 1.62), rand(2.15, 2.75), 1.25, 4.4,
          i % 4 === 0 ? rand(1, 22) : 0,
          0, i % 4 === 0 ? 0.095 : 0, 1.55
        );
      }
      // Sparkling warm inner rim
      for (let i = 0; i < 40; i++) {
        const t = (i / 40) * Math.PI * 2;
        const st = Math.sin(t);
        const hx = 16 * st * st * st * 0.62;
        const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.62;
        spawnParticle(
          x, y, z,
          ux * hx * hr, hy * hr + 2.2, uz * hx * hr,
          3.4, 2.35, 1.75, rand(0.9, 1.25), rand(1.65, 2.15), 1.32, 4.2,
          rand(1, 26), 0, 0, 1.75
        );
      }
    } else if (shape === SHAPE_STAR) {
      // 5. 5-pointed star (星形)
      const basis = makeBurstBasis(x, z);
      const ux = basis.rx, uz = basis.rz;
      const verts = [];
      const outerR = rand(23, 29) * scale;
      const innerR = outerR * 0.42;
      const rot0 = Math.PI * 0.5 + rand(-0.18, 0.18);
      for (let i = 0; i < 10; i++) {
        const a = rot0 + (i / 10) * Math.PI * 2;
        const r = i % 2 === 0 ? outerR : innerR;
        verts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      const perEdge = 12;
      const starCol = Math.random() < 0.5 ? [3.55, 2.8, 0.85] : [0.85, 2.75, 3.65];
      for (let e = 0; e < 10; e++) {
        const a = verts[e];
        const b = verts[(e + 1) % 10];
        for (let k = 0; k < perEdge; k++) {
          const f = k / perEdge;
          const sx = a[0] + (b[0] - a[0]) * f;
          const sy = a[1] + (b[1] - a[1]) * f;
          spawnParticle(
            x, y, z,
            ux * sx + rand(-0.4, 0.4),
            sy + rand(-0.4, 0.4),
            uz * sx + rand(-0.4, 0.4),
            starCol[0], starCol[1], starCol[2],
            k === 0 ? 1.7 : rand(1.05, 1.4), rand(2.1, 2.7), 1.28, 4.6,
            k % 2 === 0 ? rand(1, 30) : 0,
            0, k === 0 ? 0.08 : 0, 1.6
          );
        }
      }
      // Bright star center burst
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        spawnParticle(
          x, y, z,
          ux * Math.cos(a) * outerR * 0.25,
          Math.sin(a) * outerR * 0.25,
          uz * Math.cos(a) * outerR * 0.25,
          c2[0] * 1.1, c2[1] * 1.1, c2[2] * 1.1,
          rand(0.9, 1.3), rand(1.4, 1.9), 1.4, 4.5,
          rand(1, 32), 0, 0, 1.7
        );
      }
    } else if (shape === SHAPE_CROSSETTE) {
      // 6. Crossette multi-stage secondary split + strobe twinkle
      const n = randInt(16, 20);
      const speed = rand(21, 26) * scale;
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < n; i++) {
        const yOff = 1 - (i / Math.max(1, n - 1)) * 2;
        const rad = Math.sqrt(Math.max(0, 1 - yOff * yOff));
        const theta = goldenAngle * i + rand(-0.18, 0.18);
        const sp = speed * rand(0.86, 1.14);
        const idx = spawnParticle(
          x, y, z,
          Math.cos(theta) * rad * sp,
          yOff * sp,
          Math.sin(theta) * rad * sp,
          c1[0] * 1.18, c1[1] * 1.18, c1[2] * 1.18,
          1.75, 1.35, 1.15, 6.2,
          rand(1, 40), 2, 0.042, 1.2
        );
        if (idx >= 0) {
          sSplitAt[idx] = rand(0.48, 0.72);
        }
      }
    } else if (shape === SHAPE_PALM) {
      // 7. Palm / spiral streaking bursts
      const spiral = Math.random() < 0.5;
      const arms = randInt(7, 9);
      const speed = rand(22, 29) * scale;
      for (let a = 0; a < arms; a++) {
        const baseAz = (a / arms) * Math.PI * 2 + rand(-0.12, 0.12);
        const elev = spiral ? rand(0.05, 0.65) : rand(0.45, 1.08);
        const ce = Math.cos(elev), se = Math.sin(elev);
        const dx = Math.cos(baseAz) * ce;
        const dz = Math.sin(baseAz) * ce;
        const armCount = spiral ? 10 : 8;
        for (let k = 0; k < armCount; k++) {
          const frac = k / armCount;
          const twist = spiral ? frac * 0.85 : 0;
          const tdx = Math.cos(baseAz + twist) * ce;
          const tdz = Math.sin(baseAz + twist) * ce;
          const sp = speed * (0.45 + 0.68 * frac);
          const col = k % 2 === 0 ? c1 : c2;
          spawnParticle(
            x, y, z,
            (spiral ? tdx : dx) * sp + rand(-0.9, 0.9),
            se * sp + rand(1.0, 3.2),
            (spiral ? tdz : dz) * sp + rand(-0.9, 0.9),
            col[0] * (1.05 + 0.25 * frac),
            col[1] * (1.05 + 0.25 * frac),
            col[2] * (1.05 + 0.25 * frac),
            1.15 + 0.55 * frac,
            rand(1.85, 2.55) + frac * 0.35,
            1.28,
            spiral ? 6.6 : 10.2,
            k > armCount - 3 ? rand(1, 32) : 0,
            3,
            k >= armCount - 4 ? 0.048 : 0.09,
            1.45
          );
        }
      }
    } else if (shape === SHAPE_2027) {
      // 8. Crisp viewer-facing "2027" text burst (zero random yaw jitter)
      const L = getListenerLocal(tmpListener);
      let nx = L.x - x, nz = L.z - z;
      const len = Math.hypot(nx, nz);
      const baseYaw = len > 4 ? Math.atan2(nx, nz) : 0;
      const ux = Math.cos(baseYaw), uz = -Math.sin(baseYaw);
      const narrow = cam.aspect < .92;
      const vScale = Math.min(1, cam.aspect / 1.05) * 205;
      let i = 0;
      for (const [u,v] of greeting(narrow)) {
        const twinkle = (++i % 7 === 0);
        const col = twinkle ? [3.6,3.25,2.3] : [3.6,2.15,.48];
        spawnParticle(x,y,z, ux*u*vScale, v*vScale, uz*u*vScale,
          ...col, rand(.73,.93)*(narrow ? .85 : 1), rand(3.85,4.5), 2.55, 1.75,
          twinkle ? rand(1,22) : 0, 0, 0, .78);
      }
    }
  }

  function splitCrossette(parentIdx) {
    const x = pPos[parentIdx * 3];
    const y = pPos[parentIdx * 3 + 1];
    const z = pPos[parentIdx * 3 + 2];
    const r = sBaseR[parentIdx];
    const g = sBaseG[parentIdx];
    const b = sBaseB[parentIdx];

    playMicroSplitAudio(x, y, z);

    // 4 crisp orthogonal/tetrahedral crossette starlets with high-freq strobe twinkle
    const dirs = [
      [1, 0.4, 0],
      [-1, 0.4, 0],
      [0, -0.35, 1],
      [0, -0.35, -1]
    ];
    const rot = Math.random() * Math.PI * 2;
    const cr = Math.cos(rot), sr = Math.sin(rot);
    for (let d = 0; d < 4; d++) {
      const vx0 = dirs[d][0], vy0 = dirs[d][1], vz0 = dirs[d][2];
      const vx = (vx0 * cr - vz0 * sr) * rand(9.5, 13.5);
      const vy = vy0 * rand(9.5, 13.5);
      const vz = (vx0 * sr + vz0 * cr) * rand(9.5, 13.5);
      spawnParticle(
        x, y, z, vx, vy, vz,
        r * 1.15, g * 1.15, b * 1.15,
        rand(1.05, 1.45), rand(1.15, 1.65),
        1.55, 6.8,
        // High-frequency strobe encoded in fractional part (> 0.6 -> ~26-36 Hz)
        Math.floor(rand(1, 20)) + rand(0.62, 0.96),
        0, 0.06, 1.5
      );
    }
    // Flash pop at split node
    spawnParticle(
      x, y, z, 0, 0, 0,
      3.8, 3.6, 3.2, 2.3, 0.14, 1.0, 0, 0, 1, 0, 2.0
    );
  }

  // ---------------------------------------------------------------------------
  // Shell Launching
  // ---------------------------------------------------------------------------
  function pickSite(preferFront) {
    if (preferFront) {
      const frontIdx = [0, 1, 2, 3, 4, 5, 6];
      const idx = pick(frontIdx);
      lastSiteIdx = idx;
      return LAUNCH_SITES[idx];
    }
    let idx = Math.floor(Math.random() * LAUNCH_SITES.length);
    if (idx === lastSiteIdx) idx = (idx + 1 + Math.floor(Math.random() * 4)) % LAUNCH_SITES.length;
    lastSiteIdx = idx;
    return LAUNCH_SITES[idx];
  }

  function pickShape() {
    let sh = Math.floor(Math.random() * SHAPE_COUNT);
    if (sh === lastShape) sh = (sh + 1 + Math.floor(Math.random() * (SHAPE_COUNT - 1))) % SHAPE_COUNT;
    lastShape = sh;
    return sh;
  }

  function launchShell(site, opts) {
    if (!site || shells.length >= 84) return;
    opts = opts || {};
    const shape = typeof opts.shape === 'number' ? opts.shape : pickShape();
    if (shape === SHAPE_2027) {
      // Anchor each volley once in world space, so turning never drags the fireworks.
      const eye = getListenerLocal(tmpListener);
      const dir = cam.getWorldDirection(new T.Vector3());
      dir.y = 0;
      dir.normalize();
      site = {x:eye.x+dir.x*110, y:.3, z:eye.z+dir.z*110};
      opts = {...opts, targetY:eye.y+78, jitter:0, dur:1.1};
      for (const side of [-1,1]) for (let row=0; row<3; row++) {
        const offset = side*(57+14*row)*Math.min(1,cam.aspect);
        pendingLaunches.push({
          site:{x:site.x-dir.z*offset, y:.3, z:site.z+dir.x*offset},
          delay:row*.57+rand(0,.3), targetY:eye.y+[60,86,72][row],
          scale:rand(.85,1.15), grand:true
        });
      }
    }
    const scale = opts.scale || rand(0.9, 1.25);
    const palette = opts.palette || (shape === SHAPE_2027 ? PALETTE_2027 : pick(PALETTES));
    const jitter = typeof opts.jitter === 'number' ? opts.jitter : 5.5;
    const x = site.x + (jitter > 0 ? rand(-jitter, jitter) : 0);
    const z = site.z + (jitter > 0 ? rand(-jitter, jitter) : 0);
    const y0 = site.y;
    const targetY = typeof opts.targetY === 'number' ? opts.targetY : (y0 + rand(site.minH, site.maxH));
    const dur = typeof opts.dur === 'number' ? opts.dur : rand(0.95, 1.48);
    const grav = 14.5;
    // Vertical velocity so shell peaks near targetY right at t = dur
    const vy0 = (targetY - y0 + 0.5 * grav * dur * dur) / dur;
    const vx0 = jitter > 0 ? rand(-3.2, 3.2) * (jitter / 5.5) : 0;
    const vz0 = jitter > 0 ? rand(-3.2, 3.2) * (jitter / 5.5) : 0;

    const shell = {
      x, y: y0, z,
      vx: vx0, vy: vy0, vz: vz0,
      grav, age: 0, dur,
      trailTimer: 0,
      shape, scale, palette,
      grand: !!opts.grand
    };
    shells.push(shell);
    launchCount++;

    playLaunchAudio(x, y0 + 2, z, dur);
  }

  function queueGrandVolley() {
    const count = randInt(15, 19);
    const pool = LAUNCH_SITES.slice();
    // Shuffle site indices
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    const basePalette = pick(PALETTES);
    const center = LAUNCH_SITES[1];
    playVolleyWhistle(center.x, center.z);
    playBarrageLayer(center.x, center.z, .64);
    for (let i = 0; i < count; i++) {
      const is2027 = i === 0;
      pendingLaunches.push({
        delay: i * rand(.06,.14),
        site: is2027 ? center : pool[i % pool.length],
        shape: is2027 ? SHAPE_2027 : ((i + Math.floor(Math.random() * SHAPE_COUNT)) % SHAPE_COUNT),
        scale: is2027 ? rand(1.22, 1.38) : rand(1.06, 1.35),
        palette: is2027 ? PALETTE_2027 : (i % 2 === 0 ? basePalette : pick(PALETTES)),
        jitter: is2027 ? 1.0 : 5.5,
        grand: true
      });
    }
  }

  function queueOpeningShowcase() {
    // Immediate 15-shell sky-wide showcase with prominent "2027" centerpiece over gate/plaza
    const center2027Site = { name: '心声广场中', x: 0, z: -54, y: 0.2, minH: 50, maxH: 54 };
    playBarrageLayer(center2027Site.x, center2027Site.z, 0.62);
    const showcase = [
      { site: LAUNCH_SITES[0], shape: SHAPE_PEONY, delay: 0.0, scale: 1.22 },
      { site: center2027Site, shape: SHAPE_2027, delay: 0.15, scale: 1.32, palette: PALETTE_2027, jitter: 0.6 },
      { site: LAUNCH_SITES[1], shape: SHAPE_HEART, delay: 0.22, scale: 1.18 },
      { site: LAUNCH_SITES[2], shape: SHAPE_STAR, delay: 0.30, scale: 1.18 },
      { site: LAUNCH_SITES[3], shape: SHAPE_RING, delay: 0.42, scale: 1.26 },
      { site: LAUNCH_SITES[4], shape: SHAPE_WILLOW, delay: 0.48, scale: 1.24 },
      { site: LAUNCH_SITES[5], shape: SHAPE_PALM, delay: 0.56, scale: 1.16 },
      { site: LAUNCH_SITES[6], shape: SHAPE_WILLOW, delay: 0.64, scale: 1.22 },
      { site: LAUNCH_SITES[7], shape: SHAPE_CROSSETTE, delay: 0.72, scale: 1.18 },
      { site: LAUNCH_SITES[8], shape: SHAPE_PEONY, delay: 0.80, scale: 1.18 },
      { site: LAUNCH_SITES[9], shape: SHAPE_RING, delay: 0.88, scale: 1.25 },
      { site: LAUNCH_SITES[10], shape: SHAPE_STAR, delay: 0.94, scale: 1.20 },
      { site: LAUNCH_SITES[11], shape: SHAPE_HEART, delay: 1.02, scale: 1.20 },
      { site: LAUNCH_SITES[12], shape: SHAPE_PALM, delay: 1.10, scale: 1.20 },
      { site: LAUNCH_SITES[13], shape: SHAPE_CROSSETTE, delay: 1.18, scale: 1.22 }
    ];
    for (let i = 0; i < showcase.length; i++) {
      pendingLaunches.push({
        delay: showcase[i].delay,
        site: showcase[i].site,
        shape: showcase[i].shape,
        scale: showcase[i].scale,
        palette: showcase[i].palette || pick(PALETTES),
        jitter: typeof showcase[i].jitter === 'number' ? showcase[i].jitter : 5.5,
        grand: true
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Per-frame Simulation Update
  // ---------------------------------------------------------------------------
  function stepShells(dt) {
    for (let i = shells.length - 1; i >= 0; i--) {
      const sh = shells[i];
      sh.age += dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.z += sh.vz * dt;
      sh.vy -= sh.grav * dt;

      // Bright rising rocket head + warm spark tail inside pooled buffer
      sh.trailTimer -= dt;
      if (sh.trailTimer <= 0) {
        sh.trailTimer = 0.022;
        const c = sh.palette[1];
        // Rocket head dot
        spawnParticle(
          sh.x, sh.y, sh.z,
          sh.vx * 0.1, sh.vy * 0.1, sh.vz * 0.1,
          3.8, 3.0, 1.9, 1.55, 0.075, 2.0, 2.0, 0, 1, 0, 1.4
        );
        // Trailing golden embers
        spawnParticle(
          sh.x + rand(-0.25, 0.25),
          sh.y - 0.3,
          sh.z + rand(-0.25, 0.25),
          rand(-1.8, 1.8), rand(-3.5, -0.8), rand(-1.8, 1.8),
          c[0] * 0.85, c[1] * 0.72, c[2] * 0.55,
          rand(0.65, 1.05), rand(0.32, 0.58), 2.2, 5.5,
          rand(1, 20), 1, 0, 1.85
        );
      }

      if (sh.age >= sh.dur) {
        shells.splice(i, 1);
        explodeShell(sh);
      }
    }
  }

  function stepParticles(dt) {
    for (let i = activeCount - 1; i >= 0; i--) {
      const age = sAge[i] + dt;
      const life = sLife[i];
      if (age >= life) {
        removeParticle(i);
        continue;
      }
      sAge[i] = age;

      const damp = Math.exp(-sDrag[i] * dt);
      const vx = sVx[i] * damp;
      const vy = (sVy[i] - sGrav[i] * dt) * damp;
      const vz = sVz[i] * damp;
      sVx[i] = vx;
      sVy[i] = vy;
      sVz[i] = vz;

      const i3 = i * 3;
      const nx = pPos[i3] + vx * dt;
      const ny = pPos[i3 + 1] + vy * dt;
      const nz = pPos[i3 + 2] + vz * dt;
      pPos[i3] = nx;
      pPos[i3 + 1] = ny;
      pPos[i3 + 2] = nz;

      const t = age / life;
      const inv = 1 - t;
      const kind = sKind[i];

      // Fade curve + slight color cooling toward warm ember on willow/streamers
      const fade = Math.pow(Math.max(0, inv), sFadePow[i]);
      pAlpha[i] = fade;
      pSize[i] = sBaseSize[i] * (kind === 1 ? (0.45 + 0.55 * inv) : (0.55 + 0.45 * inv));

      if (kind === 3 && t > 0.45) {
        const cool = (t - 0.45) / 0.55;
        pCol[i3] = sBaseR[i] * (1 - 0.25 * cool);
        pCol[i3 + 1] = sBaseG[i] * (1 - 0.48 * cool);
        pCol[i3 + 2] = sBaseB[i] * (1 - 0.72 * cool);
      } else {
        pCol[i3] = sBaseR[i];
        pCol[i3 + 1] = sBaseG[i];
        pCol[i3 + 2] = sBaseB[i];
      }

      // Crossette secondary split!
      if (kind === 2 && !sSplitDone[i] && age >= sSplitAt[i]) {
        sSplitDone[i] = 1;
        splitCrossette(i);
        removeParticle(i);
        continue;
      }

      // Emit trailing sparks for moving bright heads
      const tr = sTrailRate[i];
      if (tr > 0 && t < 0.78) {
        let tt = sTrailTimer[i] - dt;
        if (tt <= 0) {
          tt = tr * rand(0.85, 1.2);
          spawnParticle(
            nx, ny, nz,
            vx * 0.08 + rand(-0.65, 0.65),
            vy * 0.08 + rand(-0.65, 0.65),
            vz * 0.08 + rand(-0.65, 0.65),
            pCol[i3] * 0.72, pCol[i3 + 1] * 0.66, pCol[i3 + 2] * 0.58,
            sBaseSize[i] * 0.54,
            kind === 3 ? rand(0.36, 0.62) : rand(0.22, 0.38),
            2.4, 3.8,
            kind === 3 ? rand(1, 30) : 0,
            1, 0, 1.9
          );
        }
        sTrailTimer[i] = tt;
      }
    }
  }

  function updateShaderUniforms() {
    if (!mat) return;
    mat.uniforms.uTime.value = simTime;
    const fovDeg = (typeof cam !== 'undefined' && cam && cam.fov) ? cam.fov : 60;
    const vh = (typeof rtTargets !== 'undefined' && rtTargets && rtTargets.rh)
      ? rtTargets.rh
      : (typeof render !== 'undefined' && render && render.domElement && render.domElement.height)
        ? render.domElement.height
        : (window.innerHeight || 720);
    const uScale = vh / (2 * Math.tan(fovDeg * Math.PI / 360));
    mat.uniforms.uProjScale.value = uScale * getSiteScale();
  }

  function uploadBuffers() {
    if (!geo) return;
    geo.setDrawRange(0, activeCount);
    if (activeCount > 0 || lastUploadedCount > 0) {
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      sizeAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;
      twinkleAttr.needsUpdate = true;
    }
    lastUploadedCount = activeCount;
  }

  function handleActivation() {
    tryUnlockAudioOnce();
    ensureSfxLoaded();
    if (fwMasterGain) fwMasterGain.gain.setTargetAtTime(.95, fwBusCtx.currentTime, .04);
    if (!toastShown) {
      toastShown = true;
      if (typeof rtToast === 'function') {
        try { rtToast('新年快乐 · 2027 跨年烟花盛典已开启！', 5000); } catch (e) {}
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------
  function updateFireworks(dt) {
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0.016, 0.0, 0.08);
    const shouldRun = window.campusFireworksDue();

    if (!shouldRun) {
      if (active) {
        active = false;
        if (fwMasterGain) fwMasterGain.gain.setTargetAtTime(0, fwBusCtx.currentTime, .03);
        toastShown = false;
        audioUnlockTried = false;
        syncAmbienceAudio(false);
        clearAll();
      }
      return;
    }

    if (!initScene()) return;

    const wasActive = active;
    active = true;
    if (!wasActive) {
      handleActivation();
      if (pendingLaunches.length === 0 && shells.length === 0) {
        queueOpeningShowcase();
        salvoTimer = 1.1;
      } else {
        salvoTimer = 0.25;
      }
      salvoBarrageTimer = 3.2;
      volleyTimer = rand(9.0, 11.5);
    }

    // Automatically hide & mute while indoors or tab is hidden
    const isInside = (typeof inside !== 'undefined' && !!inside);
    const hidden = isInside || !!document.hidden;
    group.visible = !hidden;
    ensureSfxLoaded();
    syncAmbienceAudio(!hidden && !(typeof muted !== 'undefined' && muted));
    if (hidden) {
      if (flashLight) flashLight.intensity = 0;
      simTime += safeDt;
      return;
    }

    simTime += safeDt;

    // Drain staggered pending launches (e.g. grand volleys & opening showcase)
    for (let i = pendingLaunches.length - 1; i >= 0; i--) {
      const p = pendingLaunches[i];
      p.delay -= safeDt;
      if (p.delay <= 0) {
        pendingLaunches.splice(i, 1);
        launchShell(p.site, p);
      }
    }

    // Regular staggered salvos every 0.26 - 0.54s (~3x total explosion rate)
    salvoTimer -= safeDt;
    if (salvoTimer <= 0) {
      salvoTimer = rand(0.26, 0.54);
      launchShell(pickSite(false));
      if (Math.random() < 0.72) {
        pendingLaunches.push({
          delay: rand(0.08, 0.22),
          site: pickSite(false),
          scale: rand(0.88, 1.22)
        });
      }
      if (Math.random() < 0.28) {
        pendingLaunches.push({
          delay: rand(0.18, 0.36),
          site: pickSite(false),
          scale: rand(0.88, 1.22)
        });
      }
    }

    // Dense multi-burst barrage background layer (Scheme E) every 2.8 - 4.6s
    salvoBarrageTimer -= safeDt;
    if (salvoBarrageTimer <= 0) {
      salvoBarrageTimer = rand(2.8, 4.6);
      const bSite = pickSite(false);
      playBarrageLayer(bSite.x, bSite.z, rand(0.46, 0.62));
    }

    // Grand synchronized volleys every ~9 - 11.5s
    volleyTimer -= safeDt;
    if (volleyTimer <= 0) {
      volleyTimer = rand(9.0, 11.5);
      queueGrandVolley();
    }

    // Update shells, particles, and pooled flash light
    stepShells(safeDt);
    stepParticles(safeDt);
    stepGlows(safeDt);

    if (flashLight) {
      if (flashPower > 0.5) {
        flashLight.intensity = flashPower;
        flashPower *= Math.exp(-flashDecay * safeDt);
      } else {
        flashPower = 0;
        flashLight.intensity = 0;
      }
    }

    updateShaderUniforms();
    uploadBuffers();
  }

  window.updateFireworks = updateFireworks;
  Object.defineProperty(window, '__fireworksActive', {
    configurable: true,
    get: function () { return active; }
  });
  window.__fireworksStatus = function () {
    return {
      active: active,
      scheduled: isInScheduleWindow(),
      scheduleStartMs: START_MS,
      scheduleEndMs: END_MS,
      msUntilStart: Math.max(0, START_MS - Date.now()),
      initialized: initialized,
      visible: !!(group && group.visible),
      particles: activeCount,
      greetingReady: lettering.size > 0,
      photoReady: !!photo?.image,
      maxParticles: MAX_PARTICLES,
      shells: shells.length,
      pendingLaunches: pendingLaunches.length,
      launches: launchCount,
      bursts: burstCount,
      sites: LAUNCH_SITES.length,
      audioSamples: {
        loaded: sfxState.loaded.slice(),
        failed: sfxState.failed.slice(),
        ambienceActive: !!ambienceNode
      }
    };
  };
})();
