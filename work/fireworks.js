(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Schedule: 2026-12-31 24:00 (2027-01-01 00:00:00) -> 00:30:00 local time
  // ---------------------------------------------------------------------------
  const DEFAULT_START_MS = new Date(2027, 0, 1, 0, 0, 0, 0).getTime();
  const DEFAULT_DURATION_MS = 30 * 60 * 1000;
  let scheduleStartMs = DEFAULT_START_MS;
  let scheduleEndMs = DEFAULT_START_MS + DEFAULT_DURATION_MS;
  let customSchedule = false;

  function isInScheduleWindow() {
    const now = Date.now();
    return now >= scheduleStartMs && now < scheduleEndMs;
  }

  // ---------------------------------------------------------------------------
  // Map-wide launch sites in campus-local coordinates (group lives in `project`)
  // ---------------------------------------------------------------------------
  const LAUNCH_SITES = [
    { name: '校门广场', x: 0, z: 14, y: 0.2, minH: 44, maxH: 64 },
    { name: '心声广场西', x: -10, z: -56, y: 0.2, minH: 48, maxH: 72 },
    { name: '心声广场东', x: 14, z: -52, y: 0.2, minH: 48, maxH: 72 },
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

  const SHAPE_PEONY = 0;
  const SHAPE_WILLOW = 1;
  const SHAPE_RING = 2;
  const SHAPE_HEART = 3;
  const SHAPE_STAR = 4;
  const SHAPE_CROSSETTE = 5;
  const SHAPE_PALM = 6;
  const SHAPE_COUNT = 7;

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
  const MAX_PARTICLES = 4800;
  const TRAIL_RESERVE = 640; // Reserve slots for main stars & shells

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

  // Ascending shells pool (max 32 concurrent shells)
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

  let demoMode = false;
  let active = false;
  let nightTransitioned = false;
  let toastShown = false;
  let audioUnlockTried = false;
  let simTime = 0;
  let salvoTimer = 0.25;
  let volleyTimer = 11.5;
  let launchCount = 0;
  let burstCount = 0;
  let lastSiteIdx = -1;
  let lastShape = -1;

  // Audio voice rate-limiting (stores expiry aud.currentTime values)
  const launchVoices = [];
  const burstVoices = [];
  const crackleVoices = [];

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
  }

  function createPanner(ac, dx, dz, panJitter) {
    if (typeof ac.createStereoPanner === 'function') {
      const p = ac.createStereoPanner();
      p.pan.value = clamp(getPanValue(dx, dz) + (panJitter || 0), -0.9, 0.9);
      p.connect(master);
      return p;
    }
    const g = ac.createGain();
    g.connect(master);
    return g;
  }

  function playLaunchAudio(x, y, z, ascentDur) {
    const ac = getReadyAudio();
    if (!ac) return;
    const now = ac.currentTime;
    pruneVoices(launchVoices, now);
    if (launchVoices.length >= 4) return;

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
    if (burstVoices.length >= 6) return;

    const L = getListenerLocal(tmpListener);
    const dx = x - L.x, dy = y - L.y, dz = z - L.z;
    const dist = Math.hypot(dx, dy, dz);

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
    const avail = Math.max(0, 12 - crackleVoices.length);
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
    if (crackleVoices.length >= 12) return;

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
    activeCount = 0;
    shells.length = 0;
    pendingLaunches.length = 0;
    flashPower = 0;
    if (flashLight) flashLight.intensity = 0;
    if (geo) geo.setDrawRange(0, 0);
    if (group) group.visible = false;
  }

  // ---------------------------------------------------------------------------
  // 7 Burst Shapes
  // ---------------------------------------------------------------------------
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

    playBurstAudio(x, y, z, shape, scale);
    triggerFlash(x, y, z, c1[0], c1[1], c1[2], (shell.grand ? 520 : 340) * scale);

    // Core ignition flash puff
    for (let k = 0; k < 10; k++) {
      spawnParticle(
        x + rand(-0.8, 0.8), y + rand(-0.8, 0.8), z + rand(-0.8, 0.8),
        rand(-5, 5), rand(-5, 5), rand(-5, 5),
        3.6, 3.3, 2.7, rand(1.9, 3.1), rand(0.16, 0.28),
        4.5, 0, 0, 1, 0, 2.2
      );
    }

    if (shape === SHAPE_PEONY) {
      // 1. Peony / Chrysanthemum sphere with glowing trailing fade & inner core
      const n = Math.round(138 * scale);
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
      const innerN = 30;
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
      const n = Math.round(118 * scale);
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
      const outerN = Math.round(76 * scale);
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
        const innerN = Math.round(46 * scale);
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
      const n = 96;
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
      for (let i = 0; i < 32; i++) {
        const t = (i / 32) * Math.PI * 2;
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
      const perEdge = 10;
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
      const n = randInt(13, 17);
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
    } else {
      // 7. Palm / spiral streaking bursts
      const spiral = Math.random() < 0.5;
      const arms = spiral ? randInt(5, 7) : randInt(6, 8);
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
    if (!site || shells.length >= 28) return;
    opts = opts || {};
    const shape = typeof opts.shape === 'number' ? opts.shape : pickShape();
    const scale = opts.scale || rand(0.9, 1.25);
    const palette = opts.palette || pick(PALETTES);
    const x = site.x + rand(-5.5, 5.5);
    const z = site.z + rand(-5.5, 5.5);
    const y0 = site.y;
    const targetY = y0 + rand(site.minH, site.maxH);
    const dur = rand(0.95, 1.48);
    const grav = 14.5;
    // Vertical velocity so shell peaks near targetY right at t = dur
    const vy0 = (targetY - y0 + 0.5 * grav * dur * dur) / dur;
    const vx0 = rand(-3.2, 3.2);
    const vz0 = rand(-3.2, 3.2);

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
    const count = randInt(5, 7);
    const pool = LAUNCH_SITES.slice();
    // Shuffle site indices
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    const basePalette = pick(PALETTES);
    for (let i = 0; i < count; i++) {
      pendingLaunches.push({
        delay: i * rand(0.08, 0.18),
        site: pool[i % pool.length],
        shape: (i + Math.floor(Math.random() * SHAPE_COUNT)) % SHAPE_COUNT,
        scale: rand(1.08, 1.38),
        palette: i % 2 === 0 ? basePalette : pick(PALETTES),
        grand: true
      });
    }
  }

  function queueOpeningShowcase() {
    // Immediate multi-site showcase visible from default gate / overview camera
    const showcase = [
      { site: LAUNCH_SITES[0], shape: SHAPE_PEONY, delay: 0.0, scale: 1.2 },
      { site: LAUNCH_SITES[1], shape: SHAPE_HEART, delay: 0.18, scale: 1.18 },
      { site: LAUNCH_SITES[2], shape: SHAPE_STAR, delay: 0.34, scale: 1.18 },
      { site: LAUNCH_SITES[3], shape: SHAPE_RING, delay: 0.52, scale: 1.26 },
      { site: LAUNCH_SITES[6], shape: SHAPE_WILLOW, delay: 0.72, scale: 1.22 }
    ];
    for (let i = 0; i < showcase.length; i++) {
      pendingLaunches.push({
        delay: showcase[i].delay,
        site: showcase[i].site,
        shape: showcase[i].shape,
        scale: showcase[i].scale,
        palette: pick(PALETTES),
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
    if (!nightTransitioned) {
      nightTransitioned = true;
      if (typeof rtState !== 'undefined' && rtState.atm && rtState.atm.nightW < 0.7) {
        if (typeof rtSetTime === 'function') {
          try { rtSetTime(23.5, true); } catch (e) {}
        }
      }
    }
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
    const scheduled = isInScheduleWindow();
    const shouldRun = demoMode || scheduled;

    if (!shouldRun) {
      if (active) {
        active = false;
        nightTransitioned = false;
        toastShown = false;
        audioUnlockTried = false;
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
      volleyTimer = 11.5;
    }

    // Automatically hide & mute while indoors or tab is hidden
    const isInside = (typeof inside !== 'undefined' && !!inside);
    const hidden = isInside || !!document.hidden;
    group.visible = !hidden;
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

    // Regular staggered salvos every 0.6 - 1.4s
    salvoTimer -= safeDt;
    if (salvoTimer <= 0) {
      salvoTimer = rand(0.6, 1.4);
      const pair = Math.random() < 0.28;
      launchShell(pickSite(false));
      if (pair) {
        pendingLaunches.push({
          delay: rand(0.14, 0.34),
          site: pickSite(false),
          scale: rand(0.88, 1.2)
        });
      }
    }

    // Grand synchronized volleys every ~12s
    volleyTimer -= safeDt;
    if (volleyTimer <= 0) {
      volleyTimer = rand(11.0, 13.5);
      queueGrandVolley();
    }

    // Update shells, particles, and pooled flash light
    stepShells(safeDt);
    stepParticles(safeDt);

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
    if (typeof refreshTestUi === 'function') {
      const nowPerf = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      if (nowPerf - lastUiTick >= 250) refreshTestUi(nowPerf);
    }
  }

  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function fmtLocalInput(ms) {
    const d = new Date(ms);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }

  function fmtLocalDisplay(ms) {
    const d = new Date(ms);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }

  function fmtClock(ms) {
    const d = new Date(ms);
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }

  function fmtRemain(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return h + ':' + pad2(m) + ':' + pad2(sec);
    return pad2(m) + ':' + pad2(sec);
  }

  function parseLocalInput(val) {
    if (!val || typeof val !== 'string') return NaN;
    const m = val.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
    if (m) {
      return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0), 0).getTime();
    }
    return new Date(val).getTime();
  }

  function setSchedule(startMs, durationMs) {
    const dur = (Number.isFinite(durationMs) && durationMs > 0) ? durationMs : DEFAULT_DURATION_MS;
    if (!Number.isFinite(startMs)) return window.__fireworksStatus();
    scheduleStartMs = startMs;
    scheduleEndMs = startMs + dur;
    customSchedule = true;
    demoMode = false;
    audioUnlockTried = false;
    tryUnlockAudioOnce();
    if (Date.now() < scheduleStartMs && active) {
      active = false;
      nightTransitioned = false;
      toastShown = false;
      clearAll();
    } else if (isInScheduleWindow()) {
      nightTransitioned = false;
      toastShown = false;
    }
    if (typeof refreshTestUi === 'function') refreshTestUi();
    return window.__fireworksStatus();
  }

  function resetSchedule() {
    scheduleStartMs = DEFAULT_START_MS;
    scheduleEndMs = DEFAULT_START_MS + DEFAULT_DURATION_MS;
    customSchedule = false;
    demoMode = false;
    if (!isInScheduleWindow() && active) {
      active = false;
      nightTransitioned = false;
      toastShown = false;
      audioUnlockTried = false;
      clearAll();
    }
    if (typeof refreshTestUi === 'function') refreshTestUi();
    return window.__fireworksStatus();
  }

  function fireworksDemo(on) {
    const enable = !!on;
    if (enable) {
      if (!initScene()) {
        demoMode = true;
        return false;
      }
      demoMode = true;
      active = true;
      nightTransitioned = false;
      toastShown = false;
      audioUnlockTried = false;
      handleActivation();
      group.visible = !(typeof inside !== 'undefined' && inside) && !document.hidden;
      salvoTimer = 1.1;
      volleyTimer = 12.0;
      queueOpeningShowcase();
      if (typeof refreshTestUi === 'function') refreshTestUi();
      return window.__fireworksStatus();
    } else {
      demoMode = false;
      if (!isInScheduleWindow()) {
        active = false;
        nightTransitioned = false;
        toastShown = false;
        audioUnlockTried = false;
        clearAll();
      }
      if (typeof refreshTestUi === 'function') refreshTestUi();
      return window.__fireworksStatus();
    }
  }

  // Self-contained UI wiring for #rtPanel fireworks schedule tester
  let lastUiTick = 0;
  let uiBound = false;
  let elState = null, elInput = null, elSetBtn = null, elSoonBtn = null;
  let elNowBtn = null, elResetBtn = null, elNote = null, elPanel = null;

  function refreshTestUi(nowPerf) {
    if (!uiBound) return;
    lastUiTick = nowPerf || (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const now = Date.now();
    const until = scheduleStartMs - now;
    const remWindow = scheduleEndMs - now;
    if (elNowBtn) {
      elNowBtn.textContent = (demoMode || active) ? '停止燃放' : '立即燃放';
    }
    if (elState) {
      if (demoMode) {
        elState.textContent = '手动试放中';
      } else if (isInScheduleWindow()) {
        elState.textContent = '燃放中 · 剩余 ' + fmtRemain(remWindow);
      } else if (customSchedule && until > 0) {
        elState.textContent = '倒计时 ' + (until / 1000).toFixed(1) + ' 秒';
      } else if (customSchedule && until <= 0) {
        elState.textContent = '测试窗口已结束';
      } else {
        elState.textContent = '默认 · 12.31 24:00';
      }
    }
    if (elNote) {
      const clock = '当前现实时间：' + fmtClock(now);
      if (demoMode) {
        elNote.textContent = clock + ' · 正在手动试放烟花与音效，点击“停止燃放”可关闭。';
      } else if (isInScheduleWindow()) {
        elNote.textContent = clock + ' · 已到达触发时间 ' + fmtLocalDisplay(scheduleStartMs) + '，全图烟花燃放中。';
      } else if (customSchedule && until > 0) {
        elNote.textContent = clock + ' · 将于 ' + fmtLocalDisplay(scheduleStartMs) + ' 自动触发（还剩 ' + (until / 1000).toFixed(1) + ' 秒）。';
      } else if (customSchedule && until <= 0) {
        elNote.textContent = clock + ' · 上次测试时间 ' + fmtLocalDisplay(scheduleStartMs) + ' 已过，请重新设定。';
      } else {
        elNote.textContent = clock + ' · 默认 2026-12-31 24:00:00 自动触发；可指定任意时间测试。';
      }
    }
  }

  function showToast(msg, ms) {
    if (typeof rtToast === 'function') {
      try { rtToast(msg, ms || 3800); } catch (e) {}
    }
  }

  function unlockGestureAudio() {
    audioUnlockTried = false;
    tryUnlockAudioOnce();
  }

  function bindTestUi() {
    if (uiBound) return;
    elInput = document.getElementById('fwTestTime');
    if (!elInput) return;
    elState = document.getElementById('fwTestState');
    elSetBtn = document.getElementById('fwSetTimeBtn');
    elSoonBtn = document.getElementById('fwSoonBtn');
    elNowBtn = document.getElementById('fwNowBtn');
    elResetBtn = document.getElementById('fwResetBtn');
    elNote = document.getElementById('fwTestNote');
    elPanel = document.getElementById('rtPanel');
    uiBound = true;

    elInput.value = fmtLocalInput(Date.now() + 10000);

    elInput.addEventListener('keydown', function (e) { e.stopPropagation(); });
    elInput.addEventListener('keyup', function (e) { e.stopPropagation(); });
    elInput.addEventListener('keypress', function (e) { e.stopPropagation(); });

    if (elSetBtn) {
      elSetBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        elSetBtn.blur();
        unlockGestureAudio();
        const ms = parseLocalInput(elInput.value);
        if (!Number.isFinite(ms)) {
          showToast('请先选择有效的日期和时间', 2800);
          return;
        }
        setSchedule(ms);
        const diff = ms - Date.now();
        if (diff > 0) {
          showToast('已设定触发时间：' + fmtLocalDisplay(ms) + '（' + (diff / 1000).toFixed(1) + ' 秒后）', 3800);
        } else if (diff > -DEFAULT_DURATION_MS) {
          showToast('已到达设定时间窗口，正在触发烟花！', 3800);
        } else {
          showToast('设定时间已超过 30 分钟窗口，请选择更近或未来的时间', 3800);
        }
      });
    }

    if (elSoonBtn) {
      elSoonBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        elSoonBtn.blur();
        unlockGestureAudio();
        const waitMs = Date.now() + 5000;
        elInput.value = fmtLocalInput(waitMs);
        setSchedule(waitMs);
        showToast('已设定 5 秒后按现实时间触发烟花！', 3500);
      });
    }

    if (elNowBtn) {
      elNowBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        elNowBtn.blur();
        unlockGestureAudio();
        if (demoMode || active) {
          demoMode = false;
          if (customSchedule && isInScheduleWindow()) {
            resetSchedule();
          } else {
            fireworksDemo(false);
          }
          showToast('已停止烟花燃放', 2600);
        } else {
          fireworksDemo(true);
        }
      });
    }

    if (elResetBtn) {
      elResetBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        elResetBtn.blur();
        resetSchedule();
        elInput.value = fmtLocalInput(DEFAULT_START_MS);
        showToast('已恢复默认时间：2026-12-31 24:00:00', 3200);
      });
    }

    setInterval(function () {
      if (elPanel && elPanel.classList.contains('open')) {
        refreshTestUi();
      }
    }, 250);

    refreshTestUi();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindTestUi, { once: true });
  } else {
    bindTestUi();
  }

  window.updateFireworks = updateFireworks;
  window.__fireworksDemo = fireworksDemo;
  window.__fireworksSetSchedule = setSchedule;
  window.__fireworksResetSchedule = resetSchedule;
  Object.defineProperty(window, '__fireworksActive', {
    configurable: true,
    get: function () { return active; }
  });
  window.__fireworksStatus = function () {
    return {
      active: active,
      demo: demoMode,
      scheduled: isInScheduleWindow(),
      customSchedule: customSchedule,
      scheduleStartMs: scheduleStartMs,
      scheduleEndMs: scheduleEndMs,
      msUntilStart: Math.max(0, scheduleStartMs - Date.now()),
      initialized: initialized,
      visible: !!(group && group.visible),
      particles: activeCount,
      maxParticles: MAX_PARTICLES,
      shells: shells.length,
      pendingLaunches: pendingLaunches.length,
      launches: launchCount,
      bursts: burstCount,
      nightTransitioned: nightTransitioned,
      toastShown: toastShown,
      sites: LAUNCH_SITES.length
    };
  };
})();
