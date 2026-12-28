/* ============================================================================
 * 介休一中 · 人物自定义系统（人物造型 / 换装 / 配饰 / 摆姿预览 / 导入导出）
 * 由 work/build.cjs 装入校园漫游，复用 Three.js、校服角色骨架和现有角色切换。
 * ========================================================================== */
;(function jxyzCharacterCustomization(T) {
  'use strict';

  if (!T) return;
  var API_KEY = '__jxyzCharacterStudio';
  var LS_APPEARANCE = 'jxyz.campus.character.v1';
  var LS_POSE = 'jxyz.campus.pose.v1';
  var CONFIG_FORMAT = 'jxyz-campus-character';
  var VERSION = 2;

  if (window[API_KEY]) {
    if (typeof window[API_KEY].boot === 'function') window[API_KEY].boot();
    return;
  }

  /* ----------------------------- 常量与字段定义 ----------------------------- */
  var PI = Math.PI, TAU = Math.PI * 2, DEG = PI / 180;
  var UP_Y = new T.Vector3(0, 1, 0);

  var HAIR_STYLES = [
    { id: 'orig', label: '随角色' },
    { id: 'crop', label: '短碎发' },
    { id: 'side', label: '侧分短发' },
    { id: 'ponytail', label: '高马尾' },
    { id: 'bob', label: '齐耳短发' }
  ];
  var TOP_STYLES = [
    { id: 'uniform', label: '春秋校服上衣（原校服）' },
    { id: 'sport', label: '球场短袖球衣' },
    { id: 'hoodie', label: '休闲连帽外套' }
  ];
  var BOTTOM_STYLES = [
    { id: 'uniform', label: '校服运动长裤' },
    { id: 'shorts', label: '球场运动短裤' },
    { id: 'casual', label: '休闲工装直筒裤' }
  ];
  var SHOE_STYLES = [
    { id: 'uniform', label: '原白蓝运动鞋' },
    { id: 'low', label: '低帮球鞋' },
    { id: 'high', label: '高帮篮球鞋' },
    { id: 'canvas', label: '休闲帆布鞋' }
  ];
  var GLASSES_STYLES = [
    { id: 'square', label: '黑框方镜' },
    { id: 'round', label: '细框圆镜' },
    { id: 'sport', label: '运动护目框' }
  ];
  var PACK_STYLES = [
    { id: 'school', label: '学院双肩包' },
    { id: 'sport', label: '运动双肩包' },
    { id: 'canvas', label: '帆布双肩包' }
  ];
  var PROFILES = [{ id: 'boy', label: '男生' }, { id: 'girl', label: '女生' }];

  var ENUM_FIELDS = {
    profile: PROFILES,
    hairStyle: HAIR_STYLES,
    top: TOP_STYLES,
    bottom: BOTTOM_STYLES,
    shoes: SHOE_STYLES,
    glassesStyle: GLASSES_STYLES,
    backpackStyle: PACK_STYLES
  };
  var BOOL_FIELDS = ['glassesOn', 'backpackOn'];
  var COLOR_FIELDS = {
    hairColor: '#191927',
    skinColor: '#EFBD9D',
    topColor: '#CE2038',
    bottomColor: '#172339',
    shoeColor: '#E9EFF4'
  };
  // min / max 为比例类滑块范围（默认 1），browTilt 为角度
  var NUM_SCHEMA = {
    faceWidth: { label: '脸宽', min: 0.88, max: 1.12, step: 0.01, def: 1, fmt: 'pct' },
    jawWidth: { label: '下颌宽', min: 0.85, max: 1.18, step: 0.01, def: 1, fmt: 'pct' },
    faceFullness: { label: '面部饱满度', min: 0.88, max: 1.14, step: 0.01, def: 1, fmt: 'pct' },
    noseBridge: { label: '鼻梁高度', min: 0.80, max: 1.30, step: 0.01, def: 1, fmt: 'pct' },
    noseTip: { label: '鼻尖突出', min: 0.80, max: 1.30, step: 0.01, def: 1, fmt: 'pct' },
    eyeSpacing: { label: '眼距', min: 0.88, max: 1.12, step: 0.01, def: 1, fmt: 'pct' },
    browTilt: { label: '眉形上扬', min: -12, max: 12, step: 0.5, def: 0, fmt: 'deg' },
    shoulder: { label: '肩宽', min: 0.90, max: 1.12, step: 0.01, def: 1, fmt: 'pct' },
    torsoDepth: { label: '躯干厚度', min: 0.90, max: 1.14, step: 0.01, def: 1, fmt: 'pct' },
    limb: { label: '四肢粗细', min: 0.86, max: 1.16, step: 0.01, def: 1, fmt: 'pct' }
  };

  function defaultAppearance(profile) {
    var a = {
      profile: profile || 'boy',
      hairStyle: 'orig', top: 'uniform', bottom: 'uniform', shoes: 'uniform',
      glassesStyle: 'square', backpackStyle: 'school', glassesOn: false, backpackOn: false
    };
    for (var k in COLOR_FIELDS) a[k] = COLOR_FIELDS[k];
    for (var n in NUM_SCHEMA) a[n] = NUM_SCHEMA[n].def;
    return a;
  }

  // 三套完整穿搭预设：只改衣服与服装配色，不触碰脸型、发型、肤色、配饰开关。
  var OUTFIT_PRESETS = {
    campus: { label: '春秋校服', colors: ['#ce2038', '#172339', '#e9eff4'], patch: { top: 'uniform', bottom: 'uniform', shoes: 'uniform', topColor: '#CE2038', bottomColor: '#172339', shoeColor: '#E9EFF4' } },
    sport: { label: '球场套装', colors: ['#365873', '#252c3b', '#e4e6e4'], patch: { top: 'sport', bottom: 'shorts', shoes: 'high', topColor: '#365873', bottomColor: '#252C3B', shoeColor: '#E4E6E4' } },
    casual: { label: '休闲套装', colors: ['#829087', '#424850', '#d8cdbd'], patch: { top: 'hoodie', bottom: 'casual', shoes: 'canvas', topColor: '#829087', bottomColor: '#424850', shoeColor: '#D8CDBD' } }
  };

  var POSE_GLOBALS = [
    { key: 'headYaw', label: '头部左右转（+向左）', min: -65, max: 65 },
    { key: 'headPitch', label: '头部仰俯（+抬头 / -低头）', min: -35, max: 40 },
    { key: 'torsoTwist', label: '躯干扭转（+向左）', min: -45, max: 45 },
    { key: 'torsoLean', label: '躯干前倾（+前倾）', min: -25, max: 45 }
  ];
  // L 对应角色自身左侧（原网格 x<0、左胸校名一侧），R 对应角色右侧（x>0）。
  var SIDE_POSE_DEFS = [
    { suffix: 'Shoulder', label: '肩抬臂（+向前抬 / 举）', min: -40, max: 170 },
    { suffix: 'Abduct', label: '肩外展（+向外侧抬）', min: -15, max: 140 },
    { suffix: 'Twist', label: '上臂内外旋', min: -110, max: 110 },
    { suffix: 'Elbow', label: '肘弯曲', min: -10, max: 135 },
    { suffix: 'Wrist', label: '手腕旋转（轴向）', min: -90, max: 90 },
    { suffix: 'Hip', label: '髋部抬腿（+向前抬）', min: -35, max: 115 },
    { suffix: 'Knee', label: '膝弯曲', min: -10, max: 135 },
    { suffix: 'Ankle', label: '脚踝调整（+勾脚）', min: -40, max: 40 }
  ];
  var POSE_GROUPS = [
    { id: 'head', title: '头部关节', keys: ['headYaw', 'headPitch'] },
    { id: 'torso', title: '躯干关节', keys: ['torsoTwist', 'torsoLean'] },
    { id: 'armL', title: '左肩与左臂（角色左侧）', side: 'l', sideName: '左' },
    { id: 'armR', title: '右肩与右臂（角色右侧）', side: 'r', sideName: '右' },
    { id: 'legL', title: '左髋与左腿（角色左侧）', side: 'l', sideName: '左', leg: true },
    { id: 'legR', title: '右髋与右腿（角色右侧）', side: 'r', sideName: '右', leg: true }
  ];

  function allPoseKeys() {
    var keys = POSE_GLOBALS.map(function (f) { return f.key; });
    ['l', 'r'].forEach(function (s) {
      SIDE_POSE_DEFS.forEach(function (d) { keys.push(s + d.suffix); });
    });
    return keys;
  }
  var ALL_POSE_KEYS = allPoseKeys();
  var POSE_SCHEMA = {};
  POSE_GLOBALS.forEach(function (field) { POSE_SCHEMA[field.key] = field; });
  SIDE_POSE_DEFS.forEach(function (field) {
    POSE_SCHEMA['l' + field.suffix] = field;
    POSE_SCHEMA['r' + field.suffix] = field;
  });

  function defaultPose() {
    var p = {};
    ALL_POSE_KEYS.forEach(function (k) { p[k] = 0; });
    return p;
  }

  var POSE_PRESETS = {
    stand: { label: '自然站立', patch: {} },
    akimbo: {
      label: '叉腰',
      patch: { lShoulder: 10, lAbduct: 40, lTwist: -100, lElbow: 100, rShoulder: 10, rAbduct: 40, rTwist: 100, rElbow: 100 }
    },
    wave: {
      label: '挥手',
      patch: { headYaw: 8, headPitch: 4, lShoulder: 20, lAbduct: 110, lTwist: 70, lElbow: 90, lWrist: 20 }
    },
    ball: {
      label: '持球准备',
      ball: true,
      patch: { headPitch: 5, torsoLean: 14, lShoulder: 55, rShoulder: 55, lAbduct: 6, rAbduct: 6, lElbow: 58, rElbow: 58, lHip: 16, rHip: 16, lKnee: 26, rKnee: 26, lAnkle: 10, rAnkle: 10 }
    },
    sit: {
      label: '坐姿',
      patch: { torsoLean: 6, lHip: 86, rHip: 86, lKnee: 86, rKnee: 86, lShoulder: 30, rShoulder: 30, lAbduct: 4, rAbduct: 4, lElbow: 38, rElbow: 38 }
    }
  };

  /* ------------------------------- 基础工具 ------------------------------- */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function round2(v) { return Math.round(v * 100) / 100; }
  function smoothstep(a, b, x) {
    if (b === a) return x < a ? 0 : 1;
    var t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function isPlainObject(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }
  function enumIds(list) { return list.map(function (o) { return o.id; }); }
  function normalizeHexColor(v, fieldName) {
    if (typeof v !== 'string') throw new Error('字段 ' + fieldName + ' 颜色应为 #RRGGBB 字符串，收到 ' + JSON.stringify(v));
    var s = v.trim();
    if (/^#[0-9a-fA-F]{3}$/.test(s)) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    if (!/^#[0-9a-fA-F]{6}$/.test(s)) throw new Error('字段 ' + fieldName + ' 颜色格式无效（应为 #RRGGBB），收到 ' + JSON.stringify(v));
    return s.toUpperCase();
  }
  function fmtNumVal(v, fmt) {
    if (fmt === 'pct') return Math.round(v * 100) + '%';
    if (fmt === 'deg') return (v > 0 ? '+' : '') + (Math.round(v * 10) / 10) + '°';
    return String(v);
  }

  // 缺失字段用默认值补齐。无效字段或越界数值在应用前报错。
  function sanitizeAppearance(raw, labelPrefix) {
    if (raw === undefined || raw === null) return defaultAppearance();
    if (!isPlainObject(raw)) throw new Error((labelPrefix || 'appearance') + ' 应为对象');
    var out = defaultAppearance(), k;
    var keys = Object.keys(ENUM_FIELDS);
    for (var i = 0; i < keys.length; i++) {
      k = keys[i];
      if (Object.prototype.hasOwnProperty.call(raw, k) && raw[k] !== undefined) {
        var allowed = enumIds(ENUM_FIELDS[k]);
        if (typeof raw[k] !== 'string' || allowed.indexOf(raw[k]) < 0) {
          throw new Error('未知部件 ID：' + (labelPrefix ? labelPrefix + '.' : '') + k + ' = ' + JSON.stringify(raw[k]) + '（可选：' + allowed.join(', ') + '）');
        }
        out[k] = raw[k];
      }
    }
    for (var b = 0; b < BOOL_FIELDS.length; b++) {
      k = BOOL_FIELDS[b];
      if (Object.prototype.hasOwnProperty.call(raw, k) && raw[k] !== undefined) {
        if (typeof raw[k] !== 'boolean') throw new Error('字段 ' + (labelPrefix ? labelPrefix + '.' : '') + k + ' 应为布尔值 true/false');
        out[k] = raw[k];
      }
    }
    for (var ck in COLOR_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(raw, ck) && raw[ck] !== undefined) {
        out[ck] = normalizeHexColor(raw[ck], (labelPrefix ? labelPrefix + '.' : '') + ck);
      }
    }
    for (var nk in NUM_SCHEMA) {
      if (Object.prototype.hasOwnProperty.call(raw, nk) && raw[nk] !== undefined) {
        var v = raw[nk], sc = NUM_SCHEMA[nk];
        if (typeof v !== 'number' || !isFinite(v)) throw new Error('字段 ' + (labelPrefix ? labelPrefix + '.' : '') + nk + ' 应为有限数值，收到 ' + JSON.stringify(v));
        if (v < sc.min || v > sc.max) throw new Error(sc.label + ' 应在 ' + sc.min + '～' + sc.max + ' 之间');
        out[nk] = Math.min(sc.max, Math.max(sc.min, round2(Math.round((v - sc.min) / sc.step) * sc.step + sc.min)));
      }
    }
    return out;
  }

  function sanitizePose(raw, labelPrefix) {
    var out = defaultPose();
    if (raw === undefined || raw === null) return out;
    if (!isPlainObject(raw)) throw new Error((labelPrefix || 'pose') + ' 应为对象');
    for (var i = 0; i < ALL_POSE_KEYS.length; i++) {
      var k = ALL_POSE_KEYS[i];
      if (Object.prototype.hasOwnProperty.call(raw, k) && raw[k] !== undefined) {
        var v = raw[k];
        if (typeof v !== 'number' || !isFinite(v)) throw new Error('姿势字段 ' + (labelPrefix ? labelPrefix + '.' : '') + k + ' 应为有限角度数值');
        var range = POSE_SCHEMA[k];
        if (v < range.min || v > range.max) throw new Error(k + ' 应在 ' + range.min + '°～' + range.max + '° 之间');
        out[k] = Math.round(v);
      }
    }
    return out;
  }

  function collectUnknownKeys(obj, knownSet) {
    var unknown = [];
    if (!isPlainObject(obj)) return unknown;
    for (var k in obj) if (Object.prototype.hasOwnProperty.call(obj, k) && !knownSet.has(k)) unknown.push(k);
    return unknown;
  }

  // 导入结构校验（在修改任何状态前完整执行）
  function validateConfigPayload(parsed) {
    if (!isPlainObject(parsed)) throw new Error('配置根节点应为 JSON 对象，不能是数组或字面量');
    var version = parsed.version === undefined ? 0 : parsed.version;
    if (!Number.isInteger(version) || version < 0) throw new Error('配置版本号 version 无效');
    if (version > VERSION) throw new Error('配置版本 v' + version + ' 高于当前支持的 v' + VERSION + '，请升级定制代码后再导入');

    var hasEnvelope = Object.prototype.hasOwnProperty.call(parsed, 'appearance') || Object.prototype.hasOwnProperty.call(parsed, 'pose');
    var knownTop = new Set(['format', 'version', 'appearance', 'pose']);
    var appearanceRaw = null, poseRaw = null;
    if (parsed.format !== undefined && parsed.format !== CONFIG_FORMAT) throw new Error('无法识别配置格式 format');

    if (hasEnvelope) {
      if (parsed.appearance !== undefined) {
        if (!isPlainObject(parsed.appearance)) throw new Error('appearance 字段应为对象');
        appearanceRaw = parsed.appearance;
      }
      if (parsed.pose !== undefined) {
        if (!isPlainObject(parsed.pose)) throw new Error('pose 字段应为对象');
        poseRaw = parsed.pose;
      }
      var topUnknown = collectUnknownKeys(parsed, knownTop);
      if (topUnknown.length) throw new Error('未定义的配置字段：' + topUnknown.join('、'));
    } else {
      // 旧版平铺人物配置（无 appearance/pose 外层包装）
      appearanceRaw = parsed;
    }

    var knownAppearance = new Set(Object.keys(DEFAULT_APP));
    if (!hasEnvelope) { knownAppearance.add('format'); knownAppearance.add('version'); }
    var unknownApp = appearanceRaw ? collectUnknownKeys(appearanceRaw, knownAppearance) : [];
    if (unknownApp.length) throw new Error('未定义的外观字段：' + unknownApp.slice(0, 6).join('、'));

    var poseWarningKeys = new Set(ALL_POSE_KEYS);
    var unknownPose = poseRaw ? collectUnknownKeys(poseRaw, poseWarningKeys) : [];
    if (unknownPose.length) throw new Error('未定义的姿势字段：' + unknownPose.slice(0, 6).join('、'));

    return {
      hasAppearance: appearanceRaw !== null,
      hasPose: poseRaw !== null,
      appearance: sanitizeAppearance(appearanceRaw, 'appearance'),
      pose: sanitizePose(poseRaw, 'pose')
    };
  }

  /* --------------------------- 本地存储安全读写 --------------------------- */
  var storage = { available: true, lastError: '', lastSavedAt: 0 };

  function probeStorage() {
    try {
      var probeKey = 'jxyz.campus.storage.probe';
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      storage.available = true;
    } catch (e) {
      storage.available = false;
      storage.lastError = (e && e.name) ? e.name : String(e);
    }
    return storage.available;
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, value);
      storage.available = true;
      storage.lastSavedAt = Date.now();
      return true;
    } catch (e) {
      storage.available = false;
      storage.lastError = (e && (e.name || e.message)) ? (e.name || e.message) : String(e);
      return false;
    }
  }

  function readStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      storage.available = false;
      storage.lastError = (e && (e.name || e.message)) ? (e.name || e.message) : String(e);
      return null;
    }
  }

  /* ----------------------- 原人物合并网格切分与部位识别 ----------------------- */
  // 原 putPiece 按建模部件顺序连续写入顶点与三角形索引，且每个三角面只引用本部件顶点。
  // 扫描索引序列即可还原各建模部件，避免把左胸校名贴图（独立 Mesh）或眉毛误当头发。
  function extractPrimitives(geometry) {
    var pos = geometry.attributes.position, col = geometry.attributes.color;
    var idx = geometry.index ? geometry.index.array : null;
    var count = pos.count, indexCount = idx ? idx.length : count;
    var triCount = Math.floor(indexCount / 3);
    var groups = [];
    var iStart = 0, maxSeen = -1, k, a, b, c, triMin, triMax;
    for (k = 0; k < triCount; k++) {
      a = idx ? idx[3 * k] : 3 * k;
      b = idx ? idx[3 * k + 1] : 3 * k + 1;
      c = idx ? idx[3 * k + 2] : 3 * k + 2;
      triMin = a < b ? (a < c ? a : c) : (b < c ? b : c);
      triMax = a > b ? (a > c ? a : c) : (b > c ? b : c);
      if (maxSeen >= 0 && triMin > maxSeen) {
        groups.push({ iStart: iStart, iEnd: 3 * k });
        iStart = 3 * k;
      }
      if (triMax > maxSeen) maxSeen = triMax;
    }
    groups.push({ iStart: iStart, iEnd: indexCount });

    var prims = [];
    for (var g = 0; g < groups.length; g++) {
      var gg = groups[g];
      if (gg.iEnd <= gg.iStart) continue;
      var mark = new Uint8Array(count);
      for (var j = gg.iStart; j < gg.iEnd; j++) mark[idx ? idx[j] : j] = 1;
      var vList = [];
      var minX = 1e9, minY = 1e9, minZ = 1e9, maxX = -1e9, maxY = -1e9, maxZ = -1e9;
      for (var v = 0; v < count; v++) {
        if (!mark[v]) continue;
        vList.push(v);
        var x = pos.array[3 * v], y = pos.array[3 * v + 1], z = pos.array[3 * v + 2];
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      }
      if (!vList.length) continue;
      var mid = vList[vList.length >> 1];
      var lr = col.array[3 * mid], lg = col.array[3 * mid + 1], lb = col.array[3 * mid + 2];
      var srgb = function (val) { return val <= 0.0031308 ? 12.92 * val : 1.055 * Math.pow(val, 1 / 2.4) - 0.055; };
      var hx = ('#' + [srgb(lr), srgb(lg), srgb(lb)].map(function (val) {
        var n = Math.round(clamp(val, 0, 1) * 255);
        return (n < 16 ? '0' : '') + n.toString(16);
      }).join('')).toUpperCase();
      prims.push({
        iStart: gg.iStart, iEnd: gg.iEnd, vList: vList,
        lr: lr, lg: lg, lb: lb, hex: hx,
        minX: minX, minY: minY, minZ: minZ, maxX: maxX, maxY: maxY, maxZ: maxZ,
        cx: (minX + maxX) * 0.5, cy: (minY + maxY) * 0.5, cz: (minZ + maxZ) * 0.5,
        sx: maxX - minX, sy: maxY - minY, sz: maxZ - minZ
      });
    }
    return prims;
  }

  var HEX = {
    navy: '#172339', wrinkle: '#101b2d', trim: '#F7F6ED', scarlet: '#ce2038', hemRed: '#ab1829',
    skin: '#EFBD9D', lip: '#9e4b44', hair: '#191927', shadow: '#0e1320', hair2: '#272734',
    sneaker: '#E9EFF4', sole: '#ccd1d4', skyBlue: '#6b9aba',
    noseShade: '#d8987c', earInner: '#da9880', iris: '#3b2c2a'
  };
  // 规范化调色板为统一大写比较
  var PAL_HEX = {};
  for (var hk in HEX) PAL_HEX[hk] = HEX[hk].toUpperCase();

  function classifyPrim(kind, p) {
    // 返回 { vis, cg, feat }
    // vis: always / origHair / uniformTop / uniformBottom / uniformShoe
    // cg: fixed / skin / hair / brow / topMain / bottom / shoeMain / shoeAccent
    // feat: none / face / nose / ear / neck / eye / brow / hand
    if (kind === 'body') return { vis: 'uniformBottom', cg: 'bottom', feat: 'none' };
    if (kind === 'chest') {
      if (p.hex === PAL_HEX.skin) return { vis: 'always', cg: 'skin', feat: 'neck' };
      var chestCg = p.hex === PAL_HEX.scarlet || p.hex === PAL_HEX.hemRed ? 'topMain' : 'fixed';
      return { vis: 'uniformTop', cg: chestCg, feat: 'none' };
    }
    if (kind === 'head' || kind === 'tail') {
      var hair = p.hex === PAL_HEX.hair || p.hex === PAL_HEX.hair2 || p.hex === PAL_HEX.shadow;
      return { vis: 'always', cg: hair ? 'hair' : 'fixed', feat: kind === 'head' ? 'hair' : 'none' };
    }
    if (kind === 'face') {
      if (p.sx > 0.15 && p.sy > 0.17) return { vis: 'always', cg: 'skin', feat: 'face' };
      if (p.hex === PAL_HEX.skin || p.hex === '#F0BFA5') {
        if (Math.abs(p.cx) > 0.07) return { vis: 'always', cg: 'skin', feat: 'ear' };
        return { vis: 'always', cg: 'skin', feat: 'nose' };
      }
      if (p.hex === PAL_HEX.noseShade) {
        return (p.cy < 0.1 && Math.abs(p.cx) < 0.03)
          ? { vis: 'always', cg: 'skin', feat: 'nose' }
          : { vis: 'always', cg: 'skin', feat: 'ear' };
      }
      if (p.hex === PAL_HEX.earInner) return { vis: 'always', cg: 'skin', feat: 'ear' };
      if (p.hex === PAL_HEX.lip) return { vis: 'always', cg: 'fixed', feat: 'none' };
      if ([PAL_HEX.trim, '#F1E9DE', '#392824', '#684736', '#201918', '#4A302B'].indexOf(p.hex) >= 0) {
        return { vis: 'always', cg: 'fixed', feat: 'eye' };
      }
      if (p.hex === PAL_HEX.hair || p.hex === PAL_HEX.hair2) {
        if (p.cz < -0.085 && p.cy < 0.16 && p.sy < 0.035) {
          return { vis: 'always', cg: 'brow', feat: p.cy > 0.13 ? 'brow' : 'eye' };
        }
        return { vis: 'origHair', cg: 'hair', feat: 'hair' };
      }
      return { vis: 'always', cg: 'fixed', feat: 'none' };
    }
    if (kind === 'thigh' || kind === 'shin') {
      return { vis: 'uniformBottom', cg: p.hex === PAL_HEX.navy ? 'bottom' : 'fixed', feat: 'none' };
    }
    if (kind === 'arm' || kind === 'fore') {
      return { vis: 'uniformTop', cg: p.hex === PAL_HEX.scarlet ? 'topMain' : 'fixed', feat: 'none' };
    }
    if (kind === 'foot') {
      return {
        vis: 'uniformShoe',
        cg: p.hex === PAL_HEX.sneaker ? 'shoeMain' : (p.hex === PAL_HEX.skyBlue ? 'shoeAccent' : 'fixed'),
        feat: 'none'
      };
    }
    if (kind === 'wrist' || kind === 'fingers') return { vis: 'always', cg: 'skin', feat: 'hand' };
    return { vis: 'always', cg: 'fixed', feat: 'none' };
  }

  function findMergedMesh(group) {
    if (!group || !group.children) return null;
    var i, o;
    for (i = 0; i < group.children.length; i++) {
      o = group.children[i];
      if (o && o.isMesh && o.name.endsWith('校服人物') && o.geometry && o.geometry.attributes.color) return o;
    }
    for (i = 0; i < group.children.length; i++) {
      o = group.children[i];
      if (o && o.isMesh && o.material && o.material.vertexColors && o.geometry && o.geometry.index) return o;
    }
    return null;
  }

  /* ------------------------------ 角色变形映射 ------------------------------ */
  var DEFAULT_EYES = { eyeX: 0.0365, eyeY: 0.113, eyeFrontZ: -0.111 };
  var eyesByProfile = { boy: DEFAULT_EYES, girl: DEFAULT_EYES };

  function computeHeadBase(headPrims) {
    var eyeWhites = headPrims.filter(function (p) { return (p.hex === PAL_HEX.trim || p.hex === '#F1E9DE') && p.sx > 0.02 && p.cz < -0.08; });
    if (!eyeWhites.length) return DEFAULT_EYES;
    var sx = 0, sy = 0, sz = 0;
    eyeWhites.forEach(function (p) { sx += Math.abs(p.cx); sy += p.cy; sz += p.minZ; });
    return { eyeX: sx / eyeWhites.length, eyeY: sy / eyeWhites.length, eyeFrontZ: sz / eyeWhites.length };
  }

  // 面部核心形变（不含量眼距/眉形偏移），写入 out[0..2]
  function faceWarpCore(x, y, z, app, out) {
    var jawW = Math.exp(-Math.pow((y - 0.068) / 0.048, 2));
    var cheekW = Math.exp(-Math.pow((y - 0.12) / 0.045, 2));
    var sx = app.faceWidth * (1 + (app.jawWidth - 1) * jawW * 0.9 + (app.faceFullness - 1) * cheekW * 0.18);
    var sz = 1 + (app.faceFullness - 1) * (0.35 + 0.65 * smoothstep(0.04, 0.14, y));
    var x1 = x * sx;
    var zc = -0.004;
    var z1 = zc + (z - zc) * sz;
    var ax = Math.abs(x);
    var frontMask = 1 - smoothstep(-0.105, -0.075, z);
    z1 -= (app.faceFullness - 1) * 0.018 * Math.exp(-Math.pow((ax - 0.055) / 0.03, 2)) * Math.exp(-Math.pow((y - 0.115) / 0.03, 2)) * frontMask;
    var wB = Math.exp(-Math.pow(x / 0.016, 2)) * Math.exp(-Math.pow((y - 0.123) / 0.028, 2)) * frontMask;
    var wT = Math.exp(-Math.pow(x / 0.014, 2)) * Math.exp(-Math.pow((y - 0.093) / 0.016, 2)) * frontMask;
    z1 -= (app.noseBridge - 1) * 0.018 * wB + (app.noseTip - 1) * 0.026 * wT;
    var y1 = y + (app.noseTip - 1) * 0.004 * wT - (app.noseBridge - 1) * 0.002 * wB;
    out[0] = x1; out[1] = y1; out[2] = z1;
  }

  function hairWarpCore(x, y, z, app, out) {
    var jawW = Math.exp(-Math.pow((y - 0.068) / 0.048, 2));
    var sx = app.faceWidth * (1 + (app.jawWidth - 1) * jawW * 0.35);
    var sz = 1 + (app.faceFullness - 1) * 0.55;
    var zc = -0.004;
    out[0] = x * sx; out[1] = y; out[2] = zc + (z - zc) * sz;
  }

  // 完整头部顶点变换（含眼距与眉形，基准计算可逆复现）
  function warpHeadVertex(x, y, z, feat, eyes, app, out) {
    if (feat === 'hair') { hairWarpCore(x, y, z, app, out); return; }
    faceWarpCore(x, y, z, app, out);
    if (feat === 'eye') {
      out[0] += (x < 0 ? -1 : 1) * (app.eyeSpacing - 1) * eyes.eyeX;
    } else if (feat === 'brow') {
      out[0] += (x < 0 ? -1 : 1) * (app.eyeSpacing - 1) * eyes.eyeX;
      out[1] += (Math.abs(x) - 0.018) * Math.tan(app.browTilt * DEG);
    }
  }

  function shoulderScaleAtY(y, app) {
    return 1 + (app.shoulder - 1) * smoothstep(0.05, 0.36, y);
  }

  /* -------------------------- 动态调色板与部件材质 -------------------------- */
  // 角色编码：1..N 为动态角色色，0 表示使用顶点自身的固定线性色。
  var PR = {
    HAIR: 1, HAIR_DARK: 2, HAIR_LIGHT: 3,
    SKIN: 4, SKIN_SHADE: 5,
    TOP: 6, TOP_DARK: 7, TOP_LIGHT: 8, CONTRAST: 9,
    BOTTOM: 10, BOTTOM_DARK: 11, BOTTOM_TRIM: 12,
    SHOE: 13, SHOE_DARK: 14, SHOE_ACCENT: 15,
    SOLE: 16, SOLE_DARK: 17, LACE: 18,
    FRAME_DARK: 19, FRAME_SILVER: 20, ZIPPER: 21, STITCH: 22,
    FRAME_SPORT: 23
  };
  var PR_COUNT = 24;
  var REF_SKIN = new T.Color(PAL_HEX.skin), REF_HAIR = new T.Color(PAL_HEX.hair),
    REF_SCARLET = new T.Color(PAL_HEX.scarlet), REF_NAVY = new T.Color(PAL_HEX.navy),
    REF_SNEAKER = new T.Color(PAL_HEX.sneaker), REF_SKYBLUE = new T.Color(PAL_HEX.skyBlue);
  var COLOR_WHITE = new T.Color('#ffffff'), COLOR_NAVY_DARK = new T.Color('#1d2b3a');

  function contrastColorFor(c) {
    var lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    return lum > 0.23 ? COLOR_NAVY_DARK : new T.Color('#F5F6F2');
  }

  function buildPalette(app) {
    var pal = new Float32Array(PR_COUNT * 3);
    function setC(id, c) { pal[id * 3] = c.r; pal[id * 3 + 1] = c.g; pal[id * 3 + 2] = c.b; }
    function scaled(c, k, floorAdd) {
      return new T.Color(
        Math.min(1, c.r * k + (floorAdd || 0)),
        Math.min(1, c.g * k + (floorAdd || 0)),
        Math.min(1, c.b * k + (floorAdd || 0))
      );
    }
    var hair = new T.Color(app.hairColor), skin = new T.Color(app.skinColor),
      top = new T.Color(app.topColor), bottom = new T.Color(app.bottomColor),
      shoe = new T.Color(app.shoeColor);
    setC(PR.HAIR, hair);
    setC(PR.HAIR_DARK, scaled(hair, 0.62, 0));
    setC(PR.HAIR_LIGHT, scaled(hair, 1.32, 0.014));
    setC(PR.SKIN, skin);
    setC(PR.SKIN_SHADE, new T.Color(Math.min(1, skin.r * 0.86), Math.min(1, skin.g * 0.83), Math.min(1, skin.b * 0.8)));
    setC(PR.TOP, top);
    setC(PR.TOP_DARK, scaled(top, 0.72, 0));
    setC(PR.TOP_LIGHT, top.clone().lerp(COLOR_WHITE, 0.22));
    setC(PR.CONTRAST, contrastColorFor(top));
    setC(PR.BOTTOM, bottom);
    setC(PR.BOTTOM_DARK, scaled(bottom, 0.72, 0));
    setC(PR.BOTTOM_TRIM, contrastColorFor(bottom));
    setC(PR.SHOE, shoe);
    setC(PR.SHOE_DARK, scaled(shoe, 0.62, 0));
    var hsl = { h: 0, s: 0, l: 0 };
    shoe.getHSL(hsl, T.SRGBColorSpace);
    var accent = new T.Color().setHSL((hsl.h + 0.12) % 1, clamp(hsl.s + 0.35, 0.42, 0.85), clamp(hsl.l * 0.9, 0.28, 0.56), T.SRGBColorSpace);
    setC(PR.SHOE_ACCENT, accent);
    setC(PR.SOLE, new T.Color('#F1F2EE'));
    setC(PR.SOLE_DARK, new T.Color('#B7C0C8'));
    setC(PR.LACE, new T.Color('#F8F8F4'));
    setC(PR.FRAME_DARK, new T.Color('#252C38'));
    setC(PR.FRAME_SILVER, new T.Color('#929B9D'));
    setC(PR.ZIPPER, new T.Color('#CFD6DD'));
    setC(PR.STITCH, new T.Color('#F4EFE4'));
    setC(PR.FRAME_SPORT, new T.Color('#1E6F8C'));
    return pal;
  }

  function recolorGeometry(g, palette) {
    var roles = g.userData.jxRole, mul = g.userData.jxMul;
    var col = g.attributes.color;
    if (!roles || !mul || !col) return;
    var arr = col.array;
    for (var i = 0, n = roles.length; i < n; i++) {
      var r = roles[i], j = 3 * i;
      if (r === 0) {
        arr[j] = mul[j]; arr[j + 1] = mul[j + 1]; arr[j + 2] = mul[j + 2];
      } else {
        var p = r * 3;
        arr[j] = Math.min(1, palette[p] * mul[j]);
        arr[j + 1] = Math.min(1, palette[p + 1] * mul[j + 1]);
        arr[j + 2] = Math.min(1, palette[p + 2] * mul[j + 2]);
      }
    }
    col.needsUpdate = true;
  }

  /* ------------------------- 程序化几何构建器 ------------------------- */
  // 纯 JS 面积加权平滑法线（无 GPU 分配、无接缝法线翻转）
  function computeNormalsJS(pos, idx) {
    var nor = new Float32Array(pos.length);
    for (var t = 0; t + 2 < idx.length; t += 3) {
      var a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      var ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
      var vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      nor[a] += nx; nor[a + 1] += ny; nor[a + 2] += nz;
      nor[b] += nx; nor[b + 1] += ny; nor[b + 2] += nz;
      nor[c] += nx; nor[c + 1] += ny; nor[c + 2] += nz;
    }
    for (var i = 0; i < nor.length; i += 3) {
      var x = nor[i], y = nor[i + 1], z = nor[i + 2], l = Math.sqrt(x * x + y * y + z * z);
      if (l > 1e-10) { nor[i] = x / l; nor[i + 1] = y / l; nor[i + 2] = z / l; }
      else { nor[i] = 0; nor[i + 1] = 1; nor[i + 2] = 0; }
    }
    return nor;
  }

  function Builder() {
    this.pos = [];
    this.nor = [];
    this.idx = [];
    this.role = [];
    this.mul = [];
    this.vCount = 0;
  }

  // 将带索引（或无索引）几何体按矩阵与可选形变并入构建器；直接变换其原始平滑法线
  Builder.prototype.addGeometry = function (geom, matrix, roleId, shadeOrColor, warpFn) {
    var pa = geom.attributes.position.array, na = geom && geom.attributes.normal ? geom.attributes.normal.array : null;
    if (!na) { geom.computeVertexNormals(); na = geom.attributes.normal.array; }
    var base = this.vCount, e = matrix ? matrix.elements : null;
    var nm = matrix ? new T.Matrix3().getNormalMatrix(matrix).elements : null;
    var i, x, y, z, nx, ny, nz, jx, jy, jz, len, tmp;
    var isFixed = (roleId === 0);
    var fixedCol = isFixed
      ? (shadeOrColor && shadeOrColor.isColor
        ? [shadeOrColor.r, shadeOrColor.g, shadeOrColor.b]
        : (Array.isArray(shadeOrColor) ? shadeOrColor : [0.8, 0.8, 0.8]))
      : null;
    var sh = (!isFixed && typeof shadeOrColor === 'number') ? shadeOrColor : 1;
    var shArr = (!isFixed && Array.isArray(shadeOrColor)) ? shadeOrColor : null;
    var wOut = [0, 0, 0];

    for (i = 0; i < pa.length; i += 3) {
      x = pa[i]; y = pa[i + 1]; z = pa[i + 2];
      if (e) {
        tmp = e[0] * x + e[4] * y + e[8] * z + e[12]; y = e[1] * x + e[5] * y + e[9] * z + e[13]; z = e[2] * x + e[6] * y + e[10] * z + e[14]; x = tmp;
      }
      if (warpFn) { warpFn(x, y, z, wOut); x = wOut[0]; y = wOut[1]; z = wOut[2]; }
      this.pos.push(x, y, z);
      nx = na[i]; ny = na[i + 1]; nz = na[i + 2];
      if (nm) {
        jx = nm[0] * nx + nm[3] * ny + nm[6] * nz;
        jy = nm[1] * nx + nm[4] * ny + nm[7] * nz;
        jz = nm[2] * nx + nm[5] * ny + nm[8] * nz;
        len = Math.sqrt(jx * jx + jy * jy + jz * jz) || 1;
        nx = jx / len; ny = jy / len; nz = jz / len;
      }
      this.nor.push(nx, ny, nz);
      this.role.push(roleId);
      if (isFixed) this.mul.push(fixedCol[0], fixedCol[1], fixedCol[2]);
      else if (shArr) this.mul.push(shArr[0], shArr[1], shArr[2]);
      else this.mul.push(sh, sh, sh);
    }
    if (geom.index) {
      var ia = geom.index.array;
      for (var k = 0; k < ia.length; k++) this.idx.push(base + ia[k]);
    } else {
      for (var v = 0; v < pa.length / 3; v++) this.idx.push(base + v);
    }
    this.vCount += pa.length / 3;
  };

  // 直接并入已计算好位置/法线/索引和逐顶点 meta 的原始网格
  Builder.prototype.addRaw = function (pos, idx, nor, metaRoles, metaMul) {
    var base = this.vCount, i;
    for (i = 0; i < pos.length; i++) this.pos.push(pos[i]);
    for (i = 0; i < nor.length; i++) this.nor.push(nor[i]);
    for (i = 0; i < idx.length; i++) this.idx.push(base + idx[i]);
    for (i = 0; i < metaRoles.length; i++) this.role.push(metaRoles[i]);
    for (i = 0; i < metaMul.length; i++) this.mul.push(metaMul[i]);
    this.vCount += pos.length / 3;
  };

  Builder.prototype.build = function () {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(this.vCount * 3), 3));
    g.setIndex(this.vCount > 65535 ? new T.Uint32BufferAttribute(this.idx, 1) : new T.Uint16BufferAttribute(this.idx, 1));
    g.userData.jxRole = new Uint8Array(this.role);
    g.userData.jxMul = new Float32Array(this.mul);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  };

  // 共享模板几何（仅创建一次，反复复用，从不 dispose）
  var TPL = null;
  function templates() {
    if (TPL) return TPL;
    var cone = new T.ConeGeometry(1, 1, 5, 1);
    cone.translate(0, 0.5, 0); // 底面在原点、尖端沿 +Y，便于沿发束方向摆放
    TPL = {
      sphere: new T.SphereGeometry(1, 16, 11),
      sphereLow: new T.SphereGeometry(1, 10, 8),
      box: new T.BoxGeometry(1, 1, 1),
      cyl: new T.CylinderGeometry(1, 1, 1, 10),
      cone: cone
    };
    return TPL;
  }

  var _m4 = null, _q = null, _vPos = null, _vScale = null, _euler = null;
  function scratch() {
    if (!_m4) { _m4 = new T.Matrix4(); _q = new T.Quaternion(); _vPos = new T.Vector3(); _vScale = new T.Vector3(); _euler = new T.Euler(); }
  }

  function addEllipsoid(b, x, y, z, rx, ry, rz, role, opts) {
    opts = opts || {};
    scratch();
    _euler.set(opts.rx || 0, opts.ry || 0, opts.rz || 0);
    if (opts.quat) _q.copy(opts.quat); else _q.setFromEuler(_euler);
    _m4.compose(_vPos.set(x, y, z), _q, _vScale.set(rx, ry, rz));
    var spec = specArgs(role, opts);
    b.addGeometry(opts.low ? templates().sphereLow : templates().sphere, _m4, spec[0], spec[1], opts.warp || null);
  }

  function addBox(b, x, y, z, sx, sy, sz, role, opts) {
    opts = opts || {};
    scratch();
    _euler.set(opts.rx || 0, opts.ry || 0, opts.rz || 0);
    if (opts.quat) _q.copy(opts.quat); else _q.setFromEuler(_euler);
    _m4.compose(_vPos.set(x, y, z), _q, _vScale.set(sx, sy, sz));
    var spec = specArgs(role, opts);
    b.addGeometry(templates().box, _m4, spec[0], spec[1], opts.warp || null);
  }

  function specArgs(role, opts) {
    if (opts && opts.isColor) {
      if (role !== 0) return [role, 1];
      return [0, opts];
    }
    if (Array.isArray(opts)) return [0, new T.Color(opts[0], opts[1], opts[2])];
    if (typeof opts === 'number') opts = { shade: opts };
    opts = opts || {};
    if (opts.fixedColor) {
      var c = opts.fixedColor.isColor ? opts.fixedColor : new T.Color(opts.fixedColor);
      return [0, c];
    }
    return [role, opts.shade !== undefined ? opts.shade : 1];
  }

  // 线段圆柱（可两端不同半径，使用自定义圆台模板缓存）
  var _frustumCache = {};
  function frustumTemplate(ratioKey) {
    var key = Math.round(ratioKey * 100) / 100;
    if (_frustumCache[key]) return _frustumCache[key];
    // 单位高 1，底半径 1、顶半径 key，平移到 y∈[0,1]
    var g = new T.CylinderGeometry(key, 1, 1, 10, 1, false);
    g.translate(0, 0.5, 0);
    _frustumCache[key] = g;
    return g;
  }

  function addWire(b, ax, ay, az, bx, by, bz, r0, r1, role, opts) {
    opts = opts || {};
    scratch();
    var dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len < 1e-5) return;
    var dir = new T.Vector3(dx / len, dy / len, dz / len);
    _q.setFromUnitVectors(UP_Y, dir);
    var ratio = r1 !== undefined && r0 > 1e-6 ? r1 / r0 : 1;
    ratio = clamp(ratio, 0.05, 4);
    _m4.compose(_vPos.set(ax, ay, az), _q, _vScale.set(r0, len, r0));
    var spec = specArgs(role, opts);
    b.addGeometry(frustumTemplate(ratio), _m4, spec[0], spec[1], opts.warp || null);
  }

  // 通用放样管壳：rows 支持 [y,w,d,z,v,x] 或 {y,w,d,z,v,x,role,shade,fixedColor}
  function loftIntoBuilder(b, rows, opts) {
    opts = opts || {};
    var R = rows.map(function (r) {
      if (Array.isArray(r)) return { y: r[0], w: r[1], d: r[2], z: r[3] || 0, v: r[4] || 0, x: r[5] || 0 };
      return { y: r.y, w: r.w, d: r.d, z: r.z || 0, v: r.v || 0, x: r.x || 0, round: r.round, role: r.role, shade: r.shade, fixedColor: r.fixedColor };
    });
    var n = opts.n || 28, a = opts.a !== undefined ? opts.a : 0, endA = opts.b !== undefined ? opts.b : TAU;
    var closed = (endA - a) >= TAU - 1e-4;
    var cols = closed ? n : n + 1, gap = opts.gap || 0, sq = opts.square || 1;
    var pos = [], idx = [], roles = [], muls = [], rowVertexStart = [];
    var j, i, row, t, st, ct, xs, zs, px, py, pz, spec, shade, warpOut = [0, 0, 0];
    var yFn = opts.yFn || null, warpFn = opts.warp || null, relief = opts.relief || null;

    function pushVert(x, y, z, rSpec, sh, fixedC) {
      if (warpFn) { warpFn(x, y, z, warpOut); x = warpOut[0]; y = warpOut[1]; z = warpOut[2]; }
      pos.push(x, y, z);
      if (fixedC !== null && fixedC !== undefined) {
        var fc = fixedC.isColor ? fixedC : new T.Color(fixedC);
        roles.push(0); muls.push(fc.r, fc.g, fc.b);
      } else {
        roles.push(rSpec); muls.push(sh, sh, sh);
      }
    }

    for (j = 0; j < R.length; j++) {
      row = R[j]; rowVertexStart.push(pos.length / 3);
      spec = row.role !== undefined ? row.role : (opts.role !== undefined ? opts.role : PR.TOP);
      shade = row.shade !== undefined ? row.shade : (opts.shade !== undefined ? opts.shade : 1);
      for (i = 0; i < cols; i++) {
        t = a + (endA - a) * (i / n);
        st = Math.sin(t); ct = Math.cos(t);
        var round = row.round || sq;
        if (round !== 1) {
          xs = Math.sign(st) * Math.pow(Math.abs(st), round);
          zs = -Math.sign(ct) * Math.pow(Math.abs(ct), round);
        } else { xs = st; zs = -ct; }
        var offset = gap + (relief ? relief(t, row.y) : 0);
        px = row.x + (row.w + offset) * xs;
        py = row.y - row.v * (1 - Math.abs(xs)) + (yFn ? yFn(t, j, R.length > 1 ? j / (R.length - 1) : 0) : 0);
        pz = row.z + (row.d + offset) * zs;
        pushVert(px, py, pz, spec, shade, row.fixedColor !== undefined ? row.fixedColor : opts.fixedColor);
      }
    }
    for (j = 1; j < R.length; j++) {
      for (i = 0; i < n; i++) {
        var h = j * cols + i, l = j * cols + ((i + 1) % cols);
        var p = (j - 1) * cols + i, pl = (j - 1) * cols + ((i + 1) % cols);
        idx.push(p, h, l, p, l, pl);
      }
    }
    // 独立封口环（复制一圈顶点，使底/顶盖法线平整、侧壁法线不受影响）
    function addCap(rowIdx, isBottom) {
      var row2 = R[rowIdx], start = pos.length / 3;
      var centerX = row2.x, centerY = row2.y + (yFn ? yFn(0, rowIdx, rowIdx / Math.max(1, R.length - 1)) : 0), centerZ = row2.z;
      pushVert(centerX, centerY, centerZ, row2.role !== undefined ? row2.role : (opts.role !== undefined ? opts.role : PR.TOP), row2.shade !== undefined ? row2.shade : 1, row2.fixedColor);
      var spec2 = row2.role !== undefined ? row2.role : (opts.role !== undefined ? opts.role : PR.TOP);
      var shade2 = row2.shade !== undefined ? row2.shade : 1;
      for (var ci = 0; ci < cols; ci++) {
        var src = (rowVertexStart[rowIdx] + ci) * 3;
        pushVert(pos[src], pos[src + 1], pos[src + 2], spec2, shade2, row2.fixedColor !== undefined ? row2.fixedColor : opts.fixedColor);
      }
      for (var k = 0; k < n; k++) {
        var v0 = start + 1 + k, v1 = start + 1 + ((k + 1) % cols);
        if (isBottom) idx.push(start, v0, v1);
        else idx.push(start, v1, v0);
      }
    }
    if (opts.capBottom && closed) addCap(0, true);
    if (opts.capTop && closed) addCap(R.length - 1, false);
    var idxArr = new Uint32Array(idx);
    var posArr = new Float32Array(pos);
    var norArr = computeNormalsJS(posArr, idxArr);
    b.addRaw(posArr, idx, norArr, new Uint8Array(roles), new Float32Array(muls));
  }

  // 有真实壁厚的袖口 / 领口 / 下摆包边环（外壁向上、内壁向下闭合截面）
  function addBandInto(b, opts) {
    var y0 = opts.y0, y1 = opts.y1, w0 = opts.w0, d0 = opts.d0, w1 = opts.w1 !== undefined ? opts.w1 : opts.w0, d1 = opts.d1 !== undefined ? opts.d1 : opts.d0;
    var th = opts.thickness !== undefined ? opts.thickness : 0.004, z = opts.z || 0;
    var rows = [
      { y: y0, w: w0, d: d0, z: z, role: opts.role, shade: opts.shade, fixedColor: opts.fixedColor },
      { y: y1, w: w1, d: d1, z: z, role: opts.role, shade: opts.shade, fixedColor: opts.fixedColor },
      { y: y1 - (opts.bevel || 0.0015), w: Math.max(0.002, w1 - th), d: Math.max(0.002, d1 - th), z: z, role: opts.innerRole !== undefined ? opts.innerRole : opts.role, shade: opts.shade },
      { y: y0 + (opts.bevel || 0.0015), w: Math.max(0.002, w0 - th), d: Math.max(0.002, d0 - th), z: z, role: opts.innerRole !== undefined ? opts.innerRole : opts.role, shade: opts.shade }
    ];
    // 截面闭环：最后一行连回第一行（额外加一行闭合点使法线环绕平滑）
    rows.push({ y: y0, w: w0, d: d0, z: z, role: opts.role, shade: opts.shade, fixedColor: opts.fixedColor });
    loftIntoBuilder(b, rows, { n: opts.n || 32, a: opts.a, b: opts.b !== undefined ? opts.b : TAU, yFn: opts.yFn, warp: opts.warp, square: opts.square });
  }

  // 稳定的平行传输标架管道（双肩包扁肩带、马尾、抽绳、镜腿、鞋带、帽绳等）
  function tubeInto(b, points, opts) {
    opts = opts || {};
    var vecs = points.map(function (p) { return p && p.isVector3 ? p.clone() : new T.Vector3(p[0], p[1], p[2]); });
    if (vecs.length < 2) return;
    var closed = !!opts.closed;
    var curve = new T.CatmullRomCurve3(vecs, closed, 'centripetal', 0.5);
    var steps = opts.steps || 16, radial = opts.radial || 8;
    var ringCount = closed ? steps : steps + 1;
    var cols = radial, pos = [], idx = [], roles = [], muls = [];
    var prevT = null, prevN = null, i, j, u, pt, tg, q, nrm, bin, tmp;
    var fixedC = opts.fixedColor !== undefined ? (opts.fixedColor.isColor ? opts.fixedColor : new T.Color(opts.fixedColor)) : null;
    var baseRole = opts.role !== undefined ? opts.role : PR.TOP;
    var warpFn = opts.warp || null, wOut = [0, 0, 0];

    for (i = 0; i < ringCount; i++) {
      u = closed ? (i / ringCount) : (i / steps);
      pt = curve.getPointAt(clamp(u, 0, 1));
      tg = curve.getTangentAt(clamp(u, 0, 1)).normalize();
      if (!prevT) {
        var ref = opts.refDir ? new T.Vector3(opts.refDir[0], opts.refDir[1], opts.refDir[2]) : new T.Vector3(1, 0, 0);
        nrm = ref.addScaledVector(tg, -ref.dot(tg));
        if (nrm.lengthSq() < 1e-6) nrm = new T.Vector3(0, 0, 1).addScaledVector(tg, -tg.z);
        nrm.normalize();
      } else {
        q = new T.Quaternion().setFromUnitVectors(prevT, tg);
        nrm = prevN.clone().applyQuaternion(q);
        nrm.addScaledVector(tg, -nrm.dot(tg)).normalize();
      }
      prevT = tg.clone(); prevN = nrm.clone();
      bin = new T.Vector3().crossVectors(tg, nrm).normalize();
      var rA = opts.radiusFn ? opts.radiusFn(u) : (opts.radius || 0.01);
      var rB = opts.thicknessFn ? opts.thicknessFn(u) : (opts.thickness !== undefined ? opts.thickness : rA);
      for (j = 0; j < cols; j++) {
        var th = TAU * j / cols, cs = Math.cos(th), sn = Math.sin(th);
        var x = pt.x + nrm.x * cs * rA + bin.x * sn * rB;
        var y = pt.y + nrm.y * cs * rA + bin.y * sn * rB;
        var z = pt.z + nrm.z * cs * rA + bin.z * sn * rB;
        if (warpFn) { warpFn(x, y, z, wOut); x = wOut[0]; y = wOut[1]; z = wOut[2]; }
        pos.push(x, y, z);
        if (fixedC) { roles.push(0); muls.push(fixedC.r, fixedC.g, fixedC.b); }
        else {
          var rRole = opts.roleFn ? opts.roleFn(u) : baseRole;
          var sh = opts.shadeFn ? opts.shadeFn(u, j / cols) : (opts.shade !== undefined ? opts.shade : 1);
          roles.push(rRole); muls.push(sh, sh, sh);
        }
      }
    }
    var limit = closed ? ringCount : ringCount - 1;
    for (i = 0; i < limit; i++) {
      var ni = (i + 1) % ringCount;
      for (j = 0; j < cols; j++) {
        var j1 = (j + 1) % cols;
        var a0 = i * cols + j, b0 = i * cols + j1, c0 = ni * cols + j, d0 = ni * cols + j1;
        // 平行传输环朝外绕序
        idx.push(a0, b0, c0, b0, d0, c0);
      }
    }
    var posArr = new Float32Array(pos), idxArr = new Uint32Array(idx);
    var norArr = computeNormalsJS(posArr, idxArr);
    b.addRaw(posArr, idx, norArr, new Uint8Array(roles), new Float32Array(muls));
  }

  // 参数曲面补片（衣片贴花、斜条纹、鞋面饰片、护目镜片、发片）
  function patchInto(b, fn, nu, nv, opts) {
    opts = opts || {};
    var closedU = !!opts.closedU, cols = closedU ? nu : nu + 1;
    var pos = [], idx = [], roles = [], muls = [], out = [0, 0, 0], i, j;
    var warpFn = opts.warp || null;
    var fixedC = opts.fixedColor !== undefined ? (opts.fixedColor.isColor ? opts.fixedColor : new T.Color(opts.fixedColor)) : null;
    for (j = 0; j <= nv; j++) {
      var v = j / nv;
      for (i = 0; i < cols; i++) {
        var u = closedU ? i / nu : i / nu;
        fn(closedU ? (i / nu) : u, v, out);
        var x = out[0], y = out[1], z = out[2];
        if (warpFn) { warpFn(x, y, z, out); x = out[0]; y = out[1]; z = out[2]; }
        pos.push(x, y, z);
        if (fixedC) { roles.push(0); muls.push(fixedC.r, fixedC.g, fixedC.b); }
        else {
          var rRole = opts.roleFn ? opts.roleFn(u, v) : opts.role;
          var sh = opts.shadeFn ? opts.shadeFn(u, v) : (opts.shade !== undefined ? opts.shade : 1);
          roles.push(rRole); muls.push(sh, sh, sh);
        }
      }
    }
    for (j = 1; j <= nv; j++) {
      for (i = 0; i < nu; i++) {
        var p = (j - 1) * cols + i, p1 = (j - 1) * cols + ((i + 1) % cols);
        var h = j * cols + i, h1 = j * cols + ((i + 1) % cols);
        idx.push(p, h, p1, p1, h, h1);
      }
    }
    var posArr = new Float32Array(pos), idxArr = new Uint32Array(idx);
    var norArr = computeNormalsJS(posArr, idxArr);
    b.addRaw(posArr, idx, norArr, new Uint8Array(roles), new Float32Array(muls));
  }

  /* --------------------- 曲面采样辅助（用于贴面饰片/拉链/鞋带） --------------------- */
  function normRowObj(r) {
    if (Array.isArray(r)) return { y: r[0], w: r[1], d: r[2], z: r[3] || 0, v: r[4] || 0, x: r[5] || 0, round: 1 };
    return { y: r.y, w: r.w, d: r.d, z: r.z || 0, v: r.v || 0, x: r.x || 0, round: r.round || 1 };
  }

  function sampleRow(rows, y) {
    var R = rows.map(normRowObj);
    if (y <= R[0].y) return Object.assign({}, R[0], { y: y });
    var last = R[R.length - 1];
    if (y >= last.y) return Object.assign({}, last, { y: y });
    for (var i = 1; i < R.length; i++) {
      if (y <= R[i].y) {
        var a = R[i - 1], b = R[i], f = (y - a.y) / Math.max(1e-6, b.y - a.y);
        return {
          y: y, w: a.w + (b.w - a.w) * f, d: a.d + (b.d - a.d) * f,
          z: a.z + (b.z - a.z) * f, v: (a.v || 0) + ((b.v || 0) - (a.v || 0)) * f,
          x: (a.x || 0) + ((b.x || 0) - (a.x || 0)) * f,
          round: a.round + (b.round - a.round) * f
        };
      }
    }
    return Object.assign({}, last, { y: y });
  }

  function sampleRows(rows, y0, y1, count) {
    var out = [], i;
    for (i = 0; i <= count; i++) out.push(sampleRow(rows, y0 + (y1 - y0) * (i / count)));
    return out;
  }

  // 椭球环横截面外表面点 + 沿外法线偏移（防止与底布共面闪烁）
  function surfacePoint(rows, tAngle, y, offset, out) {
    var s = sampleRow(rows, y);
    var st = Math.sin(tAngle), ct = Math.cos(tAngle);
    var x = s.x + s.w * Math.sign(st) * Math.pow(Math.abs(st), s.round);
    var z = s.z - s.d * Math.sign(ct) * Math.pow(Math.abs(ct), s.round);
    var nx = st / Math.max(1e-4, s.w), nz = -ct / Math.max(1e-4, s.d);
    var nl = Math.sqrt(nx * nx + nz * nz) || 1;
    out[0] = x + (nx / nl) * offset;
    out[1] = y - (s.v || 0) * (1 - Math.abs(st));
    out[2] = z + (nz / nl) * offset;
    return out;
  }

  // 侧条：在左右外侧角度放置对称贴合细条
  function sideStripes(b, rows, y0, y1, outerSign, offsets, widths, role, gap) {
    offsets.forEach(function (off, idx) {
      var center = outerSign * PI * 0.5 + (off || 0) * outerSign;
      var hw = widths[idx] * 0.5;
      loftIntoBuilder(b, sampleRows(rows, y0, y1, 5), { n: 3, a: center - hw, b: center + hw, gap: gap || 0.0022, role: role });
    });
  }

  /* ------------------------------- 发型建模 ------------------------------- */
  // 参数化发帽：按方位角控制发际线高度（前 -Z、后 +Z），包裹颅顶与后脑。
  function addHairCap(b, cfg, app) {
    var n = cfg.n || 40, rings = cfg.rings || 9;
    var cx = cfg.cx || 0, cy = cfg.cy, cz = cfg.cz;
    var rx = cfg.rx, ry = cfg.ry, rz = cfg.rz;
    var rowsOut = [];
    var i, j, a, u, yHair, cosT, theta, sinT;
    var posRings = [];
    for (j = 0; j < rings; j++) {
      u = j / (rings - 1);
      var row = [];
      for (i = 0; i < n; i++) {
        a = TAU * i / n; // a=0 -> -Z 正面
        var frontness = Math.max(0, Math.cos(a)); // 正面权重
        var backness = Math.max(0, -Math.cos(a)); // 背面权重
        var sideness = Math.abs(Math.sin(a));
        yHair = cfg.frontY * frontness * frontness + cfg.backY * backness * backness + cfg.sideY * sideness * sideness;
        if (cfg.customHairY) yHair = cfg.customHairY(a, yHair);
        var thetaHair = Math.acos(clamp((yHair - cy) / ry, -0.96, 0.96));
        var th = thetaHair * (1 - u * 0.985);
        // 底部微外翻或内扣（bob 轮廓）
        var flare = cfg.flare ? cfg.flare * Math.pow(1 - u, 3) : 0;
        sinT = Math.sin(th);
        var flow = a + u * (0.16 + 0.10 * Math.sin(a));
        var grain = (cfg.grain || 0) * (0.64 * Math.cos(18 * flow) + 0.36 * Math.cos(27 * flow)) * (1 - u);
        var rr = 1 + flare + 0.012 * Math.sin(u * PI) + grain;
        var x = cx + (rx * sinT * rr) * Math.sin(a);
        var y = cy + ry * Math.cos(th) + (j === 0 ? (cfg.hemDrop || -0.003) : 0);
        var z = cz - (rz * sinT * rr) * Math.cos(a);
        // 方回渐变的双环发际线唇边
        if (j === 1) y += 0.005;
        row.push([x, y, z]);
      }
      posRings.push(row);
    }
    // 直接用稳定四边形环索引构建并做头部宽度贴合形变
    var pos = [], idx = [], roles = [], muls = [], warpOut = [0, 0, 0];
    var wFn = function (x, y, z, out) {
      hairWarpCore(x, y, z, app, out);
    };
    var shadeAt = function (jIdx, iIdx) {
      var baseShade = cfg.shade !== undefined ? cfg.shade : 1;
      if (cfg.highlightFn) return cfg.highlightFn(iIdx / n, jIdx / (rings - 1), baseShade);
      return baseShade;
    };
    for (j = 0; j < rings; j++) {
      for (i = 0; i < n; i++) {
        var p = posRings[j][i];
        wFn(p[0], p[1], p[2], warpOut);
        pos.push(warpOut[0], warpOut[1], warpOut[2]);
        var roleId = (cfg.roleFn ? cfg.roleFn(i / n, j / (rings - 1)) : (j === 0 && cfg.hemRole !== undefined ? cfg.hemRole : PR.HAIR));
        roles.push(roleId);
        var sh = shadeAt(j, i);
        muls.push(sh, sh, sh);
      }
    }
    for (j = 1; j < rings; j++) {
      for (i = 0; i < n; i++) {
        var i1 = (i + 1) % n;
        var p0 = (j - 1) * n + i, p1 = (j - 1) * n + i1, q0 = j * n + i, q1 = j * n + i1;
        idx.push(p0, q0, p1, p1, q0, q1); // 环面外侧法线
      }
    }
    // 颅顶封口扇
    var capC = pos.length / 3;
    wFn(cx, cy + ry * 1.01, cz, warpOut);
    pos.push(warpOut[0], warpOut[1], warpOut[2]); roles.push(PR.HAIR); muls.push(1, 1, 1);
    var lastRing = (rings - 1) * n;
    for (i = 0; i < n; i++) idx.push(capC, lastRing + ((i + 1) % n), lastRing + i);

    var posArr = new Float32Array(pos), idxArr = new Uint32Array(idx);
    var norArr = computeNormalsJS(posArr, idxArr);
    b.addRaw(posArr, idx, norArr, new Uint8Array(roles), new Float32Array(muls));
  }

  // 在椭球发帽表面放置发束尖片（短碎发）
  function hairSurfacePoint(a, th, cfg, out) {
    var sinT = Math.sin(th), ct = Math.cos(th);
    out[0] = (cfg.cx || 0) + cfg.rx * sinT * Math.sin(a);
    out[1] = cfg.cy + cfg.ry * ct;
    out[2] = (cfg.cz || 0) - cfg.rz * sinT * Math.cos(a);
    return out;
  }

  function addHairSpike(b, basePt, dirVec, width, height, role, shade, warpFn) {
    scratch();
    var d = dirVec.clone().normalize();
    var q = new T.Quaternion().setFromUnitVectors(UP_Y, d);
    _m4.compose(new T.Vector3(basePt[0], basePt[1], basePt[2]), q, new T.Vector3(width, height, width * 0.62));
    b.addGeometry(templates().cone, _m4, role, shade !== undefined ? shade : 1, warpFn || null);
  }

  function buildHairGeometry(style, app) {
    if (style === 'orig') return null;
    var b = new Builder();
    var i, j, a, pt = [0, 0, 0];
    function warpHair(x, y, z, out) { hairWarpCore(x, y, z, app, out); }

    if (style === 'crop') {
      // 短碎发：贴合短碎发帽 + 多层交错立体碎发尖束，正面碎刘海、背面利落碎尾
      var cap = { cx: 0, cy: 0.155, cz: 0.006, rx: 0.113, ry: 0.142, rz: 0.128, frontY: 0.175, sideY: 0.139, backY: 0.083, hemRole: PR.HAIR_DARK };
      addHairCap(b, Object.assign({}, cap, {
        highlightFn: function (u, v, base) { return base * (0.97 + 0.06 * Math.sin(u * 50.0 + v * 7.0)); }
      }), app);

      // 3 圈碎发束 + 前额碎刘海束
      var ringDefs = [
        { th: 0.42, count: 11, h: 0.029, w: 0.022, tiltOut: 0.45, sweep: -0.19 },
        { th: 0.72, count: 15, h: 0.031, w: 0.026, tiltOut: 0.62, sweep: -0.12 },
        { th: 1.02, count: 18, h: 0.027, w: 0.023, tiltOut: 0.78, sweep: 0.05 }
      ];
      ringDefs.forEach(function (rd, ri) {
        for (i = 0; i < rd.count; i++) {
          a = TAU * (i + (ri % 2) * 0.5) / rd.count;
          hairSurfacePoint(a, rd.th, cap, pt);
          var bp = [pt[0], pt[1] - 0.004, pt[2]];
          // 法向向外上 + 前倾流向，后脑发束朝后下方形成层次
          var nx = Math.sin(a) * Math.sin(rd.th), ny = Math.cos(rd.th) * 0.85, nz = -Math.cos(a) * Math.sin(rd.th);
          var dir = new T.Vector3(nx, ny, nz).normalize();
          dir.y += rd.tiltOut * 0.45 - 0.22; // 尖端向外挑但不过度竖直
          dir.z -= 0.18 + 0.12 * Math.max(0, Math.cos(a)); // 前额略向前碎垂
          dir.x += Math.cos(a) * rd.sweep;
          addHairSpike(b, bp, dir, rd.w, rd.h * (0.88 + 0.24 * ((i * 7 + ri * 3) % 5) / 4), i % 4 === 0 ? PR.HAIR_LIGHT : PR.HAIR, 0.94 + 0.1 * ((i * 3) % 4) / 3, warpHair);
        }
      });
      // 前额不规则短碎刘海（位于眉毛上方 y≈0.158，保留眉眼清晰）
      for (i = -5; i <= 5; i++) {
        var fx = i * 0.0165;
        var fy = 0.192 - Math.abs(i) * 0.0025, fz = -0.096 + 0.16 * fx * fx * 4;
        var fdir = new T.Vector3(fx * 2.2, -0.42 - 0.03 * Math.abs(i % 3), -0.9).normalize();
        addHairSpike(b, [fx, fy, fz], fdir, 0.017, 0.028 + 0.004 * ((i + 6) % 3), Math.abs(i) % 3 === 0 ? PR.HAIR_LIGHT : PR.HAIR, 1, warpHair);
      }
      // 两侧鬓角短发束（耳前）
      [-1, 1].forEach(function (s) {
        for (var k = 0; k < 3; k++) {
          addEllipsoid(b, s * (0.096 + k * 0.002), 0.146 - k * 0.014, -0.032 + k * 0.004, 0.012, 0.026, 0.018, PR.HAIR, { shade: 0.96, warp: warpHair });
        }
      });
      return b.build();
    }

    if (style === 'side') {
      // 侧分短发：明显三七分线 + 大弧度横扫刘海 + 一侧饱满蓬松、另一侧收服帖 + 干净后颈
      var capS = { cx: 0, cy: 0.154, cz: 0.008, rx: 0.114, ry: 0.144, rz: 0.129, frontY: 0.181, sideY: 0.135, backY: 0.079, hemRole: PR.HAIR_DARK };
      addHairCap(b, capS, app);
      var warpH = warpHair;

      // 分缝细暗线（从额顶向左后延伸）
      tubeInto(b, [
        [-0.031, 0.258, -0.068], [-0.035, 0.272, -0.03], [-0.033, 0.268, 0.012], [-0.027, 0.252, 0.048]
      ], { radius: 0.0032, radial: 6, steps: 10, role: PR.HAIR_DARK, refDir: [0, 0, 1], warp: warpH });

      // 从分缝向左上/右侧横扫的 7 片弧形刘海带（扁平椭圆截面，层叠出流向）
      for (i = 0; i < 7; i++) {
        var f = i / 6;
        var pts = [
          [-0.03 + 0.008 * f, 0.244 - 0.004 * f, -0.075 - 0.012 * f],
          [-0.006 + 0.012 * f, 0.248 - 0.008 * f, -0.106 - 0.006 * f],
          [0.028 + 0.008 * f, 0.232 - 0.014 * f, -0.118 + 0.004 * f],
          [0.064 + 0.005 * f, 0.206 - 0.012 * f, -0.104 + 0.008 * f],
          [0.083 - 0.004 * f, 0.182 - 0.006 * f, -0.072 + 0.012 * f]
        ];
        tubeInto(b, pts, {
          radiusFn: function (u) { return 0.013 * (1 - 0.45 * u); },
          thicknessFn: function (u) { return 0.0065 * (1 - 0.4 * u); },
          radial: 8, steps: 18, role: i % 3 === 2 ? PR.HAIR_LIGHT : PR.HAIR, refDir: [0, 1, 0], warp: warpH
        });
      }
      // 分缝另一侧（角色左侧 -X）压服后向上拢起的侧发片
      for (i = 0; i < 5; i++) {
        var z0 = -0.06 + i * 0.032;
        tubeInto(b, [
          [-0.032, 0.256 - i * 0.002, z0 * 0.6],
          [-0.072, 0.244 - i * 0.003, z0],
          [-0.098, 0.21 - i * 0.003, z0 + 0.012],
          [-0.103, 0.165 - i * 0.004, z0 + 0.02]
        ], { radius: 0.013, thickness: 0.007, radial: 8, steps: 12, role: PR.HAIR, refDir: [0, 1, 0], warp: warpH });
      }
      // 后脑整齐弧形收束发片（背面看轮廓完整、发流向下汇聚）
      for (i = -4; i <= 4; i++) {
        var ba = PI + i * 0.24;
        tubeInto(b, [
          [0.045 * Math.sin(ba), 0.23, 0.012 - 0.075 * Math.cos(ba)],
          [0.085 * Math.sin(ba), 0.17, 0.012 - 0.092 * Math.cos(ba)],
          [0.08 * Math.sin(ba), 0.105, 0.014 - 0.086 * Math.cos(ba)],
          [0.06 * Math.sin(ba), 0.08, 0.014 - 0.072 * Math.cos(ba)]
        ], { radius: 0.013, thickness: 0.008, radial: 8, steps: 12, role: i % 2 === 0 ? PR.HAIR : PR.HAIR_DARK, refDir: [0, 0, 1], warp: warpH });
      }
      // 干净鬓角
      [-1, 1].forEach(function (s) {
        addEllipsoid(b, s * 0.1, 0.138, -0.028, 0.012, 0.03, 0.019, PR.HAIR, { rz: -s * 0.08, warp: warpH });
      });
      return b.build();
    }

    if (style === 'ponytail') {
      // 收束到原骨架的马尾根部。垂落的发束由独立马尾节点驱动。
      addHairCap(b, {
        cx: 0, cy: 0.162, cz: 0.009, rx: 0.115, ry: 0.123, rz: 0.133,
        frontY: 0.173, sideY: 0.130, backY: 0.092, n: 96, rings: 19, grain: 0.013,
        customHairY: function (angle, y) { return y + 0.006 * (1 - Math.cos(3 * angle)) * Math.max(0, Math.cos(angle)); },
        highlightFn: function (u, v, base) {
          return base * (0.99 + (0.15 * Math.cos(TAU * (18 * u + 0.46 * v)) + 0.06 * Math.cos(TAU * 7 * u)) * (1 - v));
        }
      }, app);
      return b.build();
    }

    // ponytail 已提前返回；以下为齐耳短发 bob
    var capB = {
      cx: 0, cy: 0.154, cz: 0.012, rx: 0.123, ry: 0.145, rz: 0.134,
      frontY: 0.157, sideY: 0.062, backY: 0.056, hemRole: PR.HAIR_DARK,
      flare: 0.045,
      customHairY: function (ang, base) {
        // 前额平刘海边缘平直，颞部平滑下落至耳下，后颈齐平内收
        var frontW = Math.exp(-Math.pow(ang > PI ? (TAU - ang) : ang, 2) / 0.42);
        return base * (1 - frontW) + 0.157 * frontW;
      }
    };
    addHairCap(b, capB, app);
    var warpB = warpHair;

    // 齐刘海片（整齐落在眉毛上方 y≈0.156，独立弧形发片塑造清晰 blunt bangs）
    var bangRows = [
      { y: 0.154, w: 0.092, d: 0.112, z: 0.002 },
      { y: 0.168, w: 0.096, d: 0.115, z: 0.004 },
      { y: 0.19, w: 0.098, d: 0.114, z: 0.008 }
    ];
    loftIntoBuilder(b, bangRows, {
      n: 14, a: -0.86, b: 0.86, gap: 0.004, role: PR.HAIR,
      warp: warpB
    });
    // 刘海竖向细发束纹理条（明暗交替，清楚的发片层次）
    for (i = -5; i <= 5; i++) {
      var bt = i * 0.145;
      loftIntoBuilder(b, sampleRows(bangRows, 0.156, 0.188, 3), {
        n: 2, a: bt - 0.035, b: bt + 0.035, gap: 0.0055,
        role: i % 2 === 0 ? PR.HAIR_LIGHT : PR.HAIR_DARK, shade: i % 2 === 0 ? 0.72 : 1, warp: warpB
      });
    }
    // 两侧内扣包脸发束（从颧骨外侧延伸到下颌/颈侧，突出 bob 轮廓且收在耳外侧）
    [-1, 1].forEach(function (s) {
      for (var k = 0; k < 3; k++) {
        addEllipsoid(b, s * (0.111 + k * 0.004), 0.103 - k * 0.012, -0.036 + k * 0.03, 0.021, 0.062, 0.03, k === 1 ? PR.HAIR_DARK : PR.HAIR, {
          rz: s * (0.06 + k * 0.03), warp: warpB
        });
      }
    });
    return b.build();
  }

  function buildPonytail() {
    var b = new Builder();
    var points = [[0, 0.002, -0.010], [0, -0.010, 0.033], [0.002, -0.055, 0.068],
      [0.005, -0.13, 0.083], [0.002, -0.215, 0.082], [-0.007, -0.28, 0.070]];
    tubeInto(b, points, {
      steps: 28, radial: 16, refDir: [1, 0, 0], role: PR.HAIR,
      radiusFn: function (u) { return 0.005 + (0.027 + 0.022 * Math.sin(PI * u)) * Math.pow(1 - u, 0.67); },
      thicknessFn: function (u) { return 0.004 + 0.026 * Math.pow(1 - u, 0.72); },
      shadeFn: function (u, v) { return 0.98 + 0.07 * Math.cos(TAU * (4 * v - 0.23 * u)); }
    });
    scratch();
    var tie = new T.TorusGeometry(0.031, 0.004, 8, 24);
    var direction = new T.Vector3(0, -0.63, 0.78).normalize();
    _m4.compose(new T.Vector3(0, -0.011, 0.030),
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), direction),
      new T.Vector3(1, 0.86, 1));
    b.addGeometry(tie, _m4, 0, new T.Color('#622C38'));
    tie.dispose();
    return b.build();
  }

  /* ------------------------------- 眼镜建模 ------------------------------- */
  function eyeCenterInfo(side, app) {
    var out = [0, 0, 0];
    var eyes = eyesByProfile[app.profile] || DEFAULT_EYES;
    faceWarpCore(side * eyes.eyeX, eyes.eyeY, eyes.eyeFrontZ, app, out);
    out[0] += side * (app.eyeSpacing - 1) * eyes.eyeX;
    return { x: out[0], y: out[1], eyeZ: out[2], fz: out[2] - 0.014 };
  }

  function roundedRectPoints(cx, cy, cz, w, h, r, segPerCorner) {
    var pts = [], hw = w * 0.5, hh = h * 0.5;
    var corners = [[hw - r, hh - r, 0], [-hw + r, hh - r, PI * 0.5], [-hw + r, -hh + r, PI], [hw - r, -hh + r, PI * 1.5]];
    for (var c = 0; c < 4; c++) {
      var cc = corners[c];
      for (var k = 0; k <= segPerCorner; k++) {
        var a = cc[2] + (PI * 0.5) * (k / segPerCorner);
        pts.push([cx + cc[0] + r * Math.cos(a), cy + cc[1] + r * Math.sin(a), cz]);
      }
    }
    return pts;
  }

  function buildGlassesGeometry(style, app) {
    scratch();
    var b = new Builder();
    var L = eyeCenterInfo(-1, app), R = eyeCenterInfo(1, app);
    var exL = L.x, exR = R.x, fy = (L.y + R.y) * 0.5, fz = (L.fz + R.fz) * 0.5;
    var absEx = Math.max(0.02, (Math.abs(exL) + Math.abs(exR)) * 0.5);
    var lw = Math.max(0.017, Math.min(0.026, absEx - 0.0075)), lh = 0.018;
    var innerAbs = Math.max(0.008, absEx - lw);

    // 鼻梁点（考虑鼻梁调高，确保镜桥不插进鼻梁）
    var nosePt = [0, 0, 0];
    faceWarpCore(0, fy - 0.004, -0.108, app, nosePt);
    var bridgeZ = Math.min(fz, nosePt[2] - 0.004);

    function templeArms(hingeXAbs, role, armR) {
      [-1, 1].forEach(function (s) {
        var earP = [0, 0, 0];
        faceWarpCore(s * 0.102, 0.104, -0.004, app, earP);
        var hx = s * hingeXAbs;
        var p0 = [hx, fy + 0.005, fz];
        var p1 = [earP[0] + s * 0.004, fy + 0.008, (fz + earP[2]) * 0.5];
        var p2 = [earP[0] + s * 0.002, earP[1] + 0.002, earP[2] + 0.012];
        tubeInto(b, [p0, p1, p2], { radius: armR, radial: 6, steps: 10, role: role, refDir: [0, 1, 0] });
      });
    }

    if (style === 'round') {
      var rr = Math.min(0.019, absEx - 0.009);
      [-1, 1].forEach(function (s) {
        var cx = s > 0 ? exR : exL;
        var torus = new T.TorusGeometry(rr, 0.0017, 6, 24);
        _m4.identity();
        _m4.makeTranslation(cx, fy, fz);
        b.addGeometry(torus, _m4, PR.FRAME_SILVER, 1, null);
        torus.dispose();
      });
      tubeInto(b, [[-innerAbs, fy + 0.004, fz], [0, fy + 0.008, bridgeZ], [innerAbs, fy + 0.004, fz]], { radius: 0.0015, radial: 6, steps: 8, role: PR.FRAME_SILVER, refDir: [0, 1, 0] });
      templeArms(absEx + rr, PR.FRAME_SILVER, 0.0016);
    } else if (style === 'square') {
      [-1, 1].forEach(function (s) {
        var cx = s < 0 ? exL : exR;
        var pts = roundedRectPoints(cx, fy, fz, lw * 2, lh * 2, 0.0055, 3);
        tubeInto(b, pts, { closed: true, steps: pts.length, radius: 0.0019, radial: 6, role: PR.FRAME_DARK, refDir: [0, 0, 1] });
      });
      tubeInto(b, [[-innerAbs, fy + 0.004, fz], [0, fy + 0.007, bridgeZ], [innerAbs, fy + 0.004, fz]], { radius: 0.0023, radial: 6, steps: 10, role: PR.FRAME_DARK, refDir: [0, 1, 0] });
      templeArms(absEx + lw - 0.001, PR.FRAME_DARK, 0.0024);
    } else {
      // 运动护目：加粗上扬眉条 + 半框下圈 + 防滑鼻托 + 加宽运动镜腿（不遮挡眼睛本体）
      [-1, 1].forEach(function (s) {
        var cx = s < 0 ? exL : exR;
        var pts = roundedRectPoints(cx, fy - 0.001, fz, lw * 2 + 0.004, lh * 1.85, 0.007, 3);
        tubeInto(b, pts, { closed: true, steps: pts.length, radius: 0.0017, radial: 6, role: PR.FRAME_DARK, refDir: [0, 0, 1] });
        var browPts = [
          [cx - s * (lw + 0.002), fy + lh - 0.002, fz - 0.001],
          [cx, fy + lh + 0.002, fz - 0.002],
          [cx + s * (lw + 0.002), fy + lh + 0.002, fz - 0.001]
        ];
        tubeInto(b, browPts, { radius: 0.0042, thickness: 0.0034, radial: 8, steps: 10, role: PR.FRAME_SPORT, refDir: [0, 1, 0] });
      });
      tubeInto(b, [[-innerAbs - 0.003, fy + 0.005, fz], [0, fy + 0.007, bridgeZ], [innerAbs + 0.003, fy + 0.005, fz]], { radius: 0.003, radial: 6, steps: 10, role: PR.FRAME_DARK, refDir: [0, 1, 0] });
      templeArms(absEx + lw + 0.001, PR.FRAME_SPORT, 0.0036);
    }

    // 硅胶鼻托（贴鼻梁两侧，不沉入皮肤）
    [-1, 1].forEach(function (s) {
      addEllipsoid(b, s * innerAbs * 0.52, fy - 0.008, Math.max(fz + 0.005, nosePt[2] + 0.002), 0.0014, 0.0027, 0.0014, PR.FRAME_SILVER, { shade: 0.59 });
    });
    return b.build();
  }

  /* ------------------------------- 上衣建模 ------------------------------- */
  function getTorsoRows(app, style) {
    var raw = style === 'uniform' ? [
      [-0.042, 0.154, 0.1], [0.02, 0.182, 0.109], [0.058, 0.192, 0.12],
      [0.18, 0.194, 0.116, -0.003], [0.29, 0.2, 0.128, -0.004], [0.41, 0.208, 0.125, -0.004],
      [0.454, 0.209, 0.11], [0.482, 0.191, 0.098], [0.506, 0.104, 0.088]
    ] : style === 'sport' ? [
      [-0.042, 0.177, 0.104, -0.004], [-0.018, 0.183, 0.109, -0.004], [0.08, 0.194, 0.117, -0.006],
      [0.20, 0.202, 0.121, -0.006], [0.32, 0.207, 0.122, -0.005], [0.42, 0.207, 0.119, -0.004],
      [0.464, 0.184, 0.107, -0.003], [0.499, 0.108, 0.082, -0.008], [0.523, 0.066, 0.062, -0.012]
    ] : [
      [-0.042, 0.184, 0.11, -0.004], [-0.015, 0.188, 0.113, -0.004], [0.08, 0.199, 0.12, -0.005],
      [0.20, 0.207, 0.124, -0.005], [0.33, 0.211, 0.123, -0.004], [0.42, 0.208, 0.119, -0.004],
      [0.467, 0.182, 0.108, -0.003], [0.504, 0.104, 0.081, -0.008], [0.525, 0.067, 0.062, -0.012]
    ];
    var pelvis = sampleRow(getHipRows(app, app.bottom), 0.04);
    var chestWidthScale = app.profile === 'girl' ? 0.92 : 1;
    return raw.map(function (r) {
      var s = shoulderScaleAtY(r[0], app);
      var hem = style === 'uniform' ? 0 : 1 - smoothstep(0.065, 0.190, r[0]);
      var w = r[1] * s, d = r[2] * app.torsoDepth;
      return {
        y: r[0],
        w: w + hem * Math.max(0, (pelvis.w + 0.023) / chestWidthScale - w),
        d: d + hem * Math.max(0, pelvis.d + 0.030 - d),
        z: (r[3] || 0) * app.torsoDepth,
        round: 1 - hem * 0.28
      };
    });
  }

  var DIGIT_FONT = {
    '1': ['010', '110', '010', '010', '111'],
    '5': ['111', '100', '111', '001', '111'],
    '7': ['111', '001', '010', '010', '010']
  };

  function shirtDrape(angle, y) {
    var hem = Math.exp(-Math.pow((y - 0.035) / 0.097, 2));
    var underarm = Math.exp(-Math.pow((y - 0.33) / 0.081, 2)) * Math.pow(Math.abs(Math.sin(angle)), 4);
    return hem * (0.0017 * Math.sin(83 * y + 2.4 * Math.sin(angle)) + 0.0008 * Math.cos(4 * angle))
      + underarm * 0.0018 * Math.sin(64 * y - 2.7 * Math.cos(angle));
  }

  function sleeveDrape(angle, y) {
    var nearElbow = Math.exp(-Math.pow((y + 0.025) / 0.094, 2));
    var cuff = Math.exp(-Math.pow((y + 0.214) / 0.051, 2));
    return 0.0019 * nearElbow * Math.sin(93 * y + 1.6 * Math.cos(angle))
      + 0.0015 * cuff * Math.sin(112 * y - Math.sin(angle));
  }

  function trouserDrape(angle, y) {
    var front = Math.max(0, Math.cos(angle));
    var knee = Math.exp(-Math.pow((y + 0.024) / 0.105, 2));
    var ankle = Math.exp(-Math.pow((y + 0.328) / 0.061, 2));
    return 0.0015 * Math.cos(2 * angle) + 0.0022 * knee * front * Math.sin(70 * y + 2.2 * Math.sin(angle))
      + 0.0014 * ankle * Math.cos(94 * y + Math.sin(angle));
  }

  function addBackNumber(b, rows, text, role) {
    var str = String(text || '15'), digits = str.split('');
    var totalCols = digits.length * 3 + (digits.length - 1);
    var colPitch = 0.052, yTop = 0.372, rowPitch = 0.0165;
    var p = [0, 0, 0];
    for (var d = 0; d < digits.length; d++) {
      var glyph = DIGIT_FONT[digits[d]] || DIGIT_FONT['7'];
      for (var r = 0; r < 5; r++) {
        for (var c = 0; c < 3; c++) {
          if (glyph[r][c] !== '1') continue;
          var colIndex = d * 4 + c;
          var aCenter = PI + (colIndex - (totalCols - 1) * 0.5) * colPitch; // 背面 t≈π
          var py = yTop - r * rowPitch;
          surfacePoint(rows, aCenter, py, 0.0022, p);
          addBox(b, p[0], p[1], p[2], 0.0105, 0.014, 0.0026, role, { ry: PI - aCenter });
        }
      }
    }
  }

  function buildChestTop(style, app) {
    if (style === 'uniform') return null;
    var b = new Builder(), R = getTorsoRows(app, style);
    var i, p = [0, 0, 0];
    var tailoredRows = sampleRows(R, R[0].y, R[R.length - 1].y, 43);

    if (style === 'sport') {
      loftIntoBuilder(b, tailoredRows, { n: 44, role: PR.TOP, relief: shirtDrape });
      // 下摆松紧包边（有真实厚度）
      var hemS = sampleRow(R, -0.038);
      addBandInto(b, { y0: -0.046, y1: -0.022, w0: hemS.w + 0.003, d0: hemS.d + 0.003, w1: hemS.w + 0.002, d1: hemS.d + 0.002, thickness: 0.006, z: hemS.z, square: hemS.round, role: PR.TOP_DARK, n: 36 });
      // 撞色圆领
      addBandInto(b, { y0: 0.518, y1: 0.531, w0: 0.074, d0: 0.069, w1: 0.065, d1: 0.062, thickness: 0.005, z: -0.012, role: PR.CONTRAST, n: 36 });
      // 侧身撞色拼接条与细条纹
      [-1, 1].forEach(function (s) {
        loftIntoBuilder(b, sampleRows(R, -0.03, 0.43, 8), { n: 4, a: s * PI * 0.5 - 0.16, b: s * PI * 0.5 + 0.16, gap: 0.0022, role: PR.CONTRAST });
        loftIntoBuilder(b, sampleRows(R, -0.03, 0.44, 8), { n: 2, a: s * PI * 0.5 - 0.24, b: s * PI * 0.5 - 0.19, gap: 0.003, role: PR.TOP_LIGHT });
        loftIntoBuilder(b, sampleRows(R, -0.03, 0.44, 8), { n: 2, a: s * PI * 0.5 + 0.19, b: s * PI * 0.5 + 0.24, gap: 0.003, role: PR.TOP_LIGHT });
      });
      // 胸前横贯速度条纹与胸章（位于前侧 t∈[-1,1]）
      loftIntoBuilder(b, sampleRows(R, 0.262, 0.292, 3), { n: 20, a: -0.88, b: 0.88, gap: 0.0022, role: PR.CONTRAST });
      loftIntoBuilder(b, sampleRows(R, 0.238, 0.25, 2), { n: 20, a: -0.76, b: 0.76, gap: 0.0024, role: PR.CONTRAST });
      // 左胸小徽标（角色左侧 x<0 对应负角度）
      loftIntoBuilder(b, sampleRows(R, 0.345, 0.395, 4), { n: 5, a: -0.52, b: -0.31, gap: 0.0026, role: PR.CONTRAST });
      loftIntoBuilder(b, sampleRows(R, 0.363, 0.374, 1), { n: 4, a: -0.49, b: -0.34, gap: 0.0036, role: PR.TOP });
      // 后背大号球衣号码 15（独立像素块沿背部曲率排布）
      addBackNumber(b, R, '15', PR.CONTRAST);
      return b.build();
    }

    // 休闲连帽外套 hoodie
    loftIntoBuilder(b, tailoredRows, { n: 44, role: PR.TOP, relief: shirtDrape });
    // 罗纹收腰下摆
    var hb = sampleRow(R, -0.032);
    addBandInto(b, { y0: -0.048, y1: -0.012, w0: hb.w + 0.004, d0: hb.d + 0.004, w1: hb.w + 0.002, d1: hb.d + 0.002, thickness: 0.007, z: hb.z, square: hb.round, role: PR.TOP_DARK, n: 36 });
    // 拉链两侧门襟织带
    loftIntoBuilder(b, sampleRows(R, -0.03, 0.517, 12), { n: 3, a: -0.105, b: -0.032, gap: 0.0024, role: PR.TOP_DARK });
    loftIntoBuilder(b, sampleRows(R, -0.03, 0.517, 12), { n: 3, a: 0.032, b: 0.105, gap: 0.0024, role: PR.TOP_DARK });
    // 前中拉链齿与拉头
    var zipPts = [];
    for (i = 0; i <= 12; i++) {
      var zy = -0.026 + (0.518 + 0.026) * (i / 12);
      surfacePoint(R, 0, zy, 0.0042, p);
      zipPts.push([p[0], p[1], p[2]]);
    }
    tubeInto(b, zipPts, { radius: 0.003, radial: 6, steps: 24, role: PR.ZIPPER, refDir: [1, 0, 0] });
    surfacePoint(R, 0, 0.37, 0.006, p);
    addBox(b, p[0], p[1], p[2], 0.008, 0.018, 0.004, PR.ZIPPER, { rx: 0.12 });

    // 袋鼠兜（曲面梯形贴袋 + 两侧斜开口滚边）
    patchInto(b, function (u, v, out) {
      var py = 0.058 + (0.205 - 0.058) * v;
      var hw = 0.92 + (0.66 - 0.92) * v;
      var t = (u * 2 - 1) * hw;
      surfacePoint(R, t, py, 0.004, out);
    }, 18, 8, { role: PR.TOP, shade: 0.93 });
    [-1, 1].forEach(function (s) {
      var welt = [];
      for (var k = 0; k <= 5; k++) {
        var v = k / 5;
        var py = 0.065 + (0.2 - 0.065) * v;
        var hw = 0.91 + (0.67 - 0.91) * v;
        surfacePoint(R, s * hw, py, 0.0052, p);
        welt.push([p[0], p[1], p[2]]);
      }
      tubeInto(b, welt, { radius: 0.0028, radial: 5, steps: 8, role: PR.TOP_DARK, refDir: [0, 0, 1] });
    });

    // 后背折叠帽子本体与内衬（位于颈后肩背处，不遮下颌）
    var hoodW = 0.112 * shoulderScaleAtY(0.42, app), hoodD = 0.052;
    var hoodZ = 0.106 * app.torsoDepth + 0.032;
    addEllipsoid(b, 0, 0.442, hoodZ, hoodW, 0.08, hoodD, PR.TOP, { rx: -0.2 });
    addEllipsoid(b, 0, 0.472, hoodZ + 0.024, hoodW * 0.76, 0.038, hoodD * 0.72, PR.TOP_DARK, { rx: -0.26 });
    // U 形饱满帽檐圈
    var rimPts = [
      [-0.071, 0.496, -0.044], [-0.082, 0.517, 0.019], [-0.093, 0.518, 0.078],
      [-0.052, 0.520, 0.116], [0, 0.516, 0.132], [0.052, 0.520, 0.116],
      [0.093, 0.518, 0.078], [0.082, 0.517, 0.019], [0.071, 0.496, -0.044]
    ].map(function (pt) {
      var sx = 1 + (app.shoulder - 1) * 0.55;
      return [pt[0] * sx, pt[1], pt[2] * (0.6 + 0.4 * app.torsoDepth)];
    });
    tubeInto(b, rimPts, { radius: 0.0105, thickness: 0.008, radial: 10, steps: 28, role: PR.TOP, refDir: [0, 1, 0] });

    // 帽绳（沿胸前曲面悬挂，带金属绳头）
    [-1, 1].forEach(function (s) {
      var cPts = [], off = [0, 0, 0];
      [[0.21, 0.478], [0.23, 0.445], [0.245, 0.405], [0.255, 0.382]].forEach(function (q2, qi) {
        surfacePoint(R, s * q2[0], q2[1], 0.009 + qi * 0.0015, off);
        cPts.push([off[0], off[1], off[2]]);
      });
      tubeInto(b, cPts, { radius: 0.0023, radial: 6, steps: 10, role: PR.STITCH, refDir: [0, 0, 1] });
      var end = cPts[cPts.length - 1];
      addWire(b, end[0], end[1] + 0.003, end[2], end[0], end[1] - 0.009, end[2] - 0.001, 0.0027, 0.0027, PR.ZIPPER);
    });

    // 领口内侧罗纹领圈
    addBandInto(b, { y0: 0.517, y1: 0.531, w0: 0.074, d0: 0.069, w1: 0.066, d1: 0.064, thickness: 0.0045, z: -0.012, role: PR.TOP_DARK, n: 36 });
    return b.build();
  }

  // 上臂衣袖 / 短袖内裸臂（挂在 arm 节点）
  function buildArmTop(style, app, sideT) {
    if (style === 'uniform') return null;
    var b = new Builder(), t = sideT;
    // 与原版肩部袖山内倾一致的局部行（x 偏移朝躯干内侧）
    function armRows(yBot, yHemMid) {
      var L = app.limb;
      return [
        { y: -0.346, w: 0.048 * L, d: 0.056 * L, z: 0, x: 0 },
        { y: -0.26, w: 0.064 * L, d: 0.07 * L, z: 0, x: 0 },
        { y: yHemMid || -0.16, w: 0.071 * L, d: 0.079 * L, z: 0, x: 0 },
        { y: -0.04, w: 0.071 * L, d: 0.081 * L, z: 0, x: 0 },
        { y: 0.02, w: 0.065 * L, d: 0.077 * L, z: 0, x: -t * 0.014 },
        { y: 0.044, w: 0.056 * L, d: 0.07 * L, z: 0, x: -t * 0.048 },
        { y: 0.06, w: 0.032 * L, d: 0.05 * L, z: 0, x: -t * 0.1 }
      ];
    }

    if (style === 'sport') {
      // 短袖袖身（下缘 y≈-0.158）+ 撞色袖口条 + 外侧双条纹
      var shortRows = armRows().filter(function (r) { return r.y >= -0.14; });
      shortRows.unshift({ y: -0.158, w: 0.067 * app.limb, d: 0.075 * app.limb, z: 0, x: 0 });
      shortRows.sort(function (a, b2) { return a.y - b2.y; });
      loftIntoBuilder(b, shortRows, { n: 28, role: PR.TOP, capTop: true });
      addBandInto(b, { y0: -0.165, y1: -0.148, w0: 0.068 * app.limb, d0: 0.076 * app.limb, w1: 0.069 * app.limb, d1: 0.077 * app.limb, thickness: 0.005, role: PR.CONTRAST, n: 28 });
      sideStripes(b, shortRows, -0.142, -0.02, t, [-0.1, 0.1], [0.045, 0.035], PR.CONTRAST, 0.002);

      // 上臂裸露皮肤（藏入短袖内，下端过肘关节与 fore 裸臂重叠）
      var L2 = app.limb;
      loftIntoBuilder(b, [
        { y: -0.314, w: 0.039 * L2, d: 0.04 * L2 },
        { y: -0.26, w: 0.043 * L2, d: 0.044 * L2 },
        { y: -0.17, w: 0.046 * L2, d: 0.047 * L2 },
        { y: -0.12, w: 0.048 * L2, d: 0.049 * L2 }
      ], { n: 24, role: PR.SKIN, capTop: true });
      return b.build();
    }

    // 连帽卫衣长袖
    var fullRows = armRows();
    loftIntoBuilder(b, fullRows, { n: 32, role: PR.TOP, capTop: true, relief: sleeveDrape });
    // 肩线袖窿细缝装饰圈（让肩宽调整后视觉衔接清楚）
    addBandInto(b, { y0: -0.022, y1: -0.006, w0: 0.0715 * app.limb, d0: 0.0795 * app.limb, thickness: 0.0025, role: PR.TOP_DARK, n: 28 });
    return b.build();
  }

  // 前臂袖 / 裸前臂（挂在 fore 节点，长度与腕关节枢轴严格兼容）
  function buildForeTop(style, app) {
    if (style === 'uniform') return null;
    var b = new Builder(), L = app.limb;
    if (style === 'sport') {
      // 前臂皮肤：上端藏入上臂皮肤重叠区，下端插入腕部皮肤
      addEllipsoid(b, 0, 0, 0.002, 0.039 * L, 0.045, 0.041 * L, PR.SKIN);
      loftIntoBuilder(b, [
        { y: -0.278, w: 0.031 * L, d: 0.033 * L, z: -0.001 },
        { y: -0.2, w: 0.036 * L, d: 0.037 * L },
        { y: -0.1, w: 0.041 * L, d: 0.042 * L, z: 0.002 },
        { y: 0.03, w: 0.04 * L, d: 0.041 * L }
      ], { n: 24, role: PR.SKIN, capTop: true });
      return b.build();
    }
    // 卫衣前臂袖 + 罗纹袖口（袖口内径大于手腕外侧，衔接自然）
    addEllipsoid(b, 0, -0.006, 0.002, 0.062 * L, 0.064, 0.066 * L, PR.TOP, { shade: 0.98 });
    var foreRows = [
      { y: -0.242, w: 0.052 * L, d: 0.054 * L },
      { y: -0.13, w: 0.059 * L, d: 0.061 * L },
      { y: 0.046, w: 0.064 * L, d: 0.068 * L }
    ];
    loftIntoBuilder(b, sampleRows(foreRows, -0.242, 0.046, 21), { n: 32, role: PR.TOP, relief: sleeveDrape });
    addBandInto(b, { y0: -0.286, y1: -0.238, w0: 0.047 * L, d0: 0.049 * L, w1: 0.052 * L, d1: 0.054 * L, thickness: 0.006, role: PR.TOP_DARK, n: 28 });
    return b.build();
  }

  /* ------------------------------- 下装建模 ------------------------------- */
  function getHipRows(app, bottom) {
    var pw = bottom === 'casual' ? 0.176 : 0.184;
    var hipL = 1 + (app.limb - 1) * 0.4;
    return [
      { y: -0.118, w: (pw - 0.008) * hipL, d: 0.11 * app.torsoDepth * hipL, z: 0.002 },
      { y: -0.04, w: pw * hipL, d: 0.116 * app.torsoDepth * hipL, z: 0.002 },
      { y: 0.04, w: (pw - 0.01) * hipL, d: 0.104 * app.torsoDepth, z: 0.0 },
      { y: 0.074, w: (pw - 0.015) * hipL, d: 0.097 * app.torsoDepth, z: -0.002 }
    ];
  }

  function buildPelvisBottom(bottom, app) {
    if (bottom === 'uniform') return null;
    var b = new Builder(), R = getHipRows(app, bottom), p = [0, 0, 0];
    loftIntoBuilder(b, R, { n: 36, role: PR.BOTTOM });
    var s0 = sampleRow(R, 0.06);
    addBandInto(b, {
      y0: 0.05, y1: 0.075, w0: s0.w + 0.002, d0: s0.d + 0.002, w1: s0.w + 0.001, d1: s0.d + 0.001,
      thickness: 0.006, z: s0.z, role: PR.BOTTOM_DARK, n: 32
    });

    if (bottom === 'shorts') {
      // 运动短裤腰绳（两段小结自然垂在前腹）
      [-1, 1].forEach(function (sgn) {
        var q1 = surfacePoint(R, sgn * 0.14, 0.06, 0.006, [0, 0, 0]);
        var q2 = surfacePoint(R, sgn * 0.16, 0.03, 0.008, [0, 0, 0]);
        var q3 = surfacePoint(R, sgn * 0.18, 0.01, 0.007, [0, 0, 0]);
        tubeInto(b, [[q1[0], q1[1], q1[2]], [q2[0], q2[1], q2[2]], [q3[0], q3[1], q3[2]]], { radius: 0.0025, radial: 5, steps: 8, role: PR.BOTTOM_TRIM, refDir: [0, 0, 1] });
      });
    } else {
      // 休闲裤腰带金属扣与前斜插袋滚边
      surfacePoint(R, 0, 0.062, 0.004, p);
      addBox(b, p[0], p[1], p[2], 0.024, 0.018, 0.004, PR.FRAME_SILVER, { ry: PI });
      [-1, 1].forEach(function (sgn) {
        var line = [], a, y, q;
        for (var k = 0; k <= 4; k++) {
          var f = k / 4;
          a = sgn * (0.42 + 0.34 * f); y = 0.042 - 0.08 * f;
          q = surfacePoint(R, a, y, 0.0025, [0, 0, 0]);
          line.push(q);
        }
        tubeInto(b, line, { radius: 0.0022, radial: 5, steps: 6, role: PR.BOTTOM_DARK, refDir: [0, 0, 1] });
      });
    }
    return b.build();
  }

  // 大腿裤管（挂在 thigh 节点；短裤额外生成至膝下的腿部皮肤）
  function buildThighBottom(bottom, app, sideT) {
    if (bottom === 'uniform') return null;
    var b = new Builder(), L = app.limb, pl = 1 + (L - 1) * 0.75;
    if (bottom === 'shorts') {
      var sRows = [
        { y: -0.282, w: 0.095 * pl, d: 0.103 * pl, z: 0.003 },
        { y: -0.218, w: 0.099 * pl, d: 0.108 * pl, z: 0.002 },
        { y: -0.12, w: 0.104 * pl, d: 0.113 * pl },
        { y: -0.014, w: 0.090 * pl, d: 0.092 * pl },
        { y: 0.044, w: 0.076 * pl, d: 0.075 * pl }
      ];
      loftIntoBuilder(b, sRows, { n: 30, role: PR.BOTTOM });
      addBandInto(b, { y0: -0.285, y1: -0.268, w0: 0.096 * pl, d0: 0.104 * pl, z: 0.003, thickness: 0.005, role: PR.BOTTOM_DARK, n: 30 });
      sideStripes(b, sRows, -0.26, -0.005, sideT, [-0.09, 0.09], [0.036, 0.025], PR.BOTTOM_TRIM, 0.002);

      // 短裤下的裸大腿皮肤（下段越过膝枢轴与小腿皮肤重叠）
      loftIntoBuilder(b, [
        { y: -0.442, w: 0.041 * L, d: 0.042 * L },
        { y: -0.36, w: 0.046 * L, d: 0.047 * L },
        { y: -0.26, w: 0.05 * L, d: 0.051 * L },
        { y: -0.228, w: 0.052 * L, d: 0.053 * L }
      ], { n: 24, role: PR.SKIN });
      return b.build();
    }

    // 休闲直筒裤大腿段 + 外侧工装立体贴袋与袋盖
    var tRows = [
      { y: -0.452, w: 0.086 * pl, d: 0.095 * pl },
      { y: -0.26, w: 0.09 * pl, d: 0.1 * pl },
      { y: -0.06, w: 0.095 * pl, d: 0.106 * pl },
      { y: 0.05, w: 0.078 * pl, d: 0.081 * pl }
    ];
    loftIntoBuilder(b, sampleRows(tRows, -0.452, 0.05, 28), { n: 32, role: PR.BOTTOM, relief: trouserDrape });
    var pocketCenter = sideT * PI * 0.5;
    loftIntoBuilder(b, sampleRows(tRows, -0.248, -0.125, 4), { n: 6, a: pocketCenter - 0.34, b: pocketCenter + 0.34, gap: 0.0045, role: PR.BOTTOM, shade: 0.92 });
    loftIntoBuilder(b, sampleRows(tRows, -0.148, -0.118, 2), { n: 6, a: pocketCenter - 0.37, b: pocketCenter + 0.37, gap: 0.0075, role: PR.BOTTOM_DARK });
    // 袋盖小按扣
    var bp = surfacePoint(tRows, pocketCenter, -0.134, 0.009, [0, 0, 0]);
    addEllipsoid(b, bp[0], bp[1], bp[2], 0.0045, 0.0045, 0.0045, PR.FRAME_SILVER, { low: true });
    return b.build();
  }

  // 小腿裤管或裸小腿（挂在 shin 节点，底部伸入鞋领内）
  function buildShinBottom(bottom, app) {
    if (bottom === 'uniform') return null;
    var b = new Builder(), L = app.limb, pl = 1 + (L - 1) * 0.75;
    if (bottom === 'shorts') {
      // 裸小腿皮肤（膝上起点伸入大腿皮肤重叠区）
      addEllipsoid(b, 0, -0.008, -0.003, 0.04 * L, 0.048, 0.042 * L, PR.SKIN);
      loftIntoBuilder(b, [
        { y: -0.384, w: 0.03 * L, d: 0.031 * L },
        { y: -0.28, w: 0.036 * L, d: 0.038 * L },
        { y: -0.12, w: 0.044 * L, d: 0.045 * L, z: 0.002 },
        { y: -0.01, w: 0.041 * L, d: 0.042 * L },
        { y: 0.032, w: 0.04 * L, d: 0.041 * L }
      ], { n: 24, role: PR.SKIN });
      // 篮球中筒白袜 + 双道主题色袜纹（盖住踝部接缝，配短裤/球衣完整）
      loftIntoBuilder(b, [
        { y: -0.384, w: 0.0325 * L, d: 0.0335 * L },
        { y: -0.33, w: 0.0345 * L, d: 0.036 * L }
      ], { n: 24, role: PR.SOLE });
      loftIntoBuilder(b, [
        { y: -0.346, w: 0.035 * L, d: 0.0365 * L },
        { y: -0.338, w: 0.0352 * L, d: 0.0367 * L }
      ], { n: 24, role: PR.TOP });
      loftIntoBuilder(b, [
        { y: -0.36, w: 0.0345 * L, d: 0.036 * L },
        { y: -0.353, w: 0.0347 * L, d: 0.0362 * L }
      ], { n: 24, role: PR.TOP });
      return b.build();
    }
    // 休闲直筒裤小腿段 + 卷边裤脚 + 露出的干净袜口（避免裤鞋之间露缝）
    addEllipsoid(b, 0, -0.006, -0.007, 0.081 * pl, 0.084, 0.087 * pl, PR.BOTTOM, { shade: 0.97 });
    var calfRows = [
      { y: -0.358, w: 0.077 * pl, d: 0.084 * pl },
      { y: -0.16, w: 0.081 * pl, d: 0.089 * pl },
      { y: 0.035, w: 0.084 * pl, d: 0.092 * pl }
    ];
    loftIntoBuilder(b, sampleRows(calfRows, -0.358, 0.035, 25), { n: 32, role: PR.BOTTOM, relief: trouserDrape });
    addBandInto(b, { y0: -0.366, y1: -0.344, w0: 0.078 * pl, d0: 0.085 * pl, w1: 0.08 * pl, d1: 0.087 * pl, thickness: 0.005, role: PR.BOTTOM_DARK, n: 28 });
    loftIntoBuilder(b, [
      { y: -0.385, w: 0.033 * L, d: 0.034 * L },
      { y: -0.35, w: 0.035 * L, d: 0.036 * L }
    ], { n: 20, role: PR.SOLE });
    return b.build();
  }

  /* ------------------------------- 鞋履建模 ------------------------------- */
  // 鞋底基础：深色外底中底层位于 y=-0.0765，防滑凸齿下探到精确 y=-0.08 接触地面。
  // 这样鞋底视角可见立体鞋齿纹路，同时整鞋最低点严格保持原鞋底线标 -0.08。
  function addShoeBottom(b, app, midTopY) {
    var fw = 1 + (app.limb - 1) * 0.65, fd = 1 + (app.limb - 1) * 0.45;
    // z 缩放以鞋底纵向中心 -0.061 为中心
    function Z(zc) { return -0.061 + (zc + 0.061) * fd; }
    loftIntoBuilder(b, [
      { y: -0.0765, w: 0.058 * fw, d: 0.122 * fd, z: Z(-0.061) },
      { y: -0.068, w: 0.061 * fw, d: 0.126 * fd, z: Z(-0.061) }
    ], { n: 28, role: PR.SOLE, capBottom: true });

    // 7 道横向防滑齿（底面精确 y=-0.08）
    var lugZ = [-0.162, -0.124, -0.087, -0.05, -0.013, 0.024, 0.048];
    for (var i = 0; i < lugZ.length; i++) {
      var taper = i === 0 ? 0.72 : (i === 1 ? 0.88 : 1);
      addBox(b, 0, -0.07825, Z(lugZ[i]), 0.088 * fw * taper, 0.0035, 0.009 * fd, PR.SOLE_DARK);
    }
    // 足弓稳定片中段（深色，断开前掌后掌齿纹层次）
    addBox(b, 0, -0.078, Z(-0.025), 0.03 * fw, 0.003, 0.11 * fd, PR.SOLE_DARK);

    // 中底泡棉主体
    loftIntoBuilder(b, [
      { y: -0.0755, w: 0.059 * fw, d: 0.123 * fd, z: Z(-0.061) },
      { y: -0.06, w: 0.062 * fw, d: 0.127 * fd, z: Z(-0.061) },
      { y: midTopY, w: 0.06 * fw, d: 0.124 * fd, z: Z(-0.061) }
    ], { n: 28, role: PR.SOLE });
  }

  function shoeUpperRows(app, style) {
    var fw = 1 + (app.limb - 1) * 0.65, fd = 1 + (app.limb - 1) * 0.45;
    function Z(zc) { return -0.061 + (zc + 0.061) * fd; }
    if (style === 'low') {
      return [
        { y: -0.051, w: 0.057 * fw, d: 0.12 * fd, z: Z(-0.061) },
        { y: -0.03, w: 0.059 * fw, d: 0.117 * fd, z: Z(-0.06) },
        { y: -0.01, w: 0.055 * fw, d: 0.102 * fd, z: Z(-0.052) },
        { y: 0.008, w: 0.05 * fw, d: 0.08 * fd, z: Z(-0.034) },
        { y: 0.023, w: 0.046 * fw, d: 0.059 * fd, z: Z(-0.011) }
      ];
    }
    if (style === 'high') {
      return [
        { y: -0.045, w: 0.057 * fw, d: 0.119 * fd, z: Z(-0.061) },
        { y: -0.024, w: 0.058 * fw, d: 0.113 * fd, z: Z(-0.057) },
        { y: -0.002, w: 0.054 * fw, d: 0.095 * fd, z: Z(-0.047) },
        { y: 0.02, w: 0.05 * fw, d: 0.075 * fd, z: Z(-0.03) },
        { y: 0.042, w: 0.05 * fw, d: 0.066 * fd, z: Z(-0.016) },
        { y: 0.062, w: 0.05 * fw, d: 0.063 * fd, z: Z(-0.006) }
      ];
    }
    // canvas
    return [
      { y: -0.059, w: 0.055 * fw, d: 0.118 * fd, z: Z(-0.061) },
      { y: -0.034, w: 0.056 * fw, d: 0.114 * fd, z: Z(-0.059) },
      { y: -0.01, w: 0.052 * fw, d: 0.098 * fd, z: Z(-0.05) },
      { y: 0.012, w: 0.048 * fw, d: 0.074 * fd, z: Z(-0.028) },
      { y: 0.026, w: 0.045 * fw, d: 0.056 * fd, z: Z(-0.01) }
    ];
  }

  function shoeSideAccent(b, U, sideT, yBase, slope, spread, bandH, offset, role, shapePow) {
    var center = sideT * PI * 0.5;
    patchInto(b, function (u, v, out) {
      var uu = (u - 0.5) * 2;
      var curveU = shapePow ? Math.pow(Math.abs(uu), shapePow) * (uu < 0 ? -1 : 1) : uu;
      var a = center + curveU * spread;
      var yc = yBase + slope * (u - 0.5);
      var py = yc + (v - 0.5) * bandH;
      surfacePoint(U, a, py, offset, out);
    }, 12, 3, { role: role, shade: 1 });
  }

  function addLacesOnSlope(b, U, count, y0, y1, tSpread, zLift, role) {
    for (var i = 0; i < count; i++) {
      var f = count > 1 ? i / (count - 1) : 0;
      var y = y0 + (y1 - y0) * f;
      var L = surfacePoint(U, -tSpread, y, 0.004, [0, 0, 0]);
      var R = surfacePoint(U, tSpread, y, 0.004, [0, 0, 0]);
      var M = [(L[0] + R[0]) * 0.5, (L[1] + R[1]) * 0.5 + 0.003, (L[2] + R[2]) * 0.5 - zLift];
      tubeInto(b, [L, M, R], { radius: 0.0026, radial: 5, steps: 6, role: role || PR.LACE, refDir: [0, 1, 0] });
    }
  }

  function buildShoeGeometry(style, app, sideT) {
    var b = new Builder(), fw = 1 + (app.limb - 1) * 0.65, fd = 1 + (app.limb - 1) * 0.45;
    function Z(zc) { return -0.061 + (zc + 0.061) * fd; }

    if (style === 'uniform') {
      // 原鞋仅补一个极小鞋底中心封口（位于 -0.0797，不拉低 -0.08 鞋底基准，消除鞋底微孔）
      loftIntoBuilder(b, [
        { y: -0.0797, w: 0.013 * fw, d: 0.014 * fd, z: Z(-0.061) },
        { y: -0.0775, w: 0.015 * fw, d: 0.016 * fd, z: Z(-0.061) }
      ], { n: 16, role: PR.SOLE_DARK, capBottom: true, capTop: true });
      return b.build();
    }

    if (style === 'low') {
      addShoeBottom(b, app, -0.05);
      var U = shoeUpperRows(app, 'low');
      loftIntoBuilder(b, U, {
        n: 32, role: PR.SHOE,
        yFn: function (t, j) { return j === U.length - 1 ? Math.max(0, -Math.cos(t)) * 0.018 : 0; }
      });
      // 鞋领包边
      addBandInto(b, {
        y0: 0.019, y1: 0.028, w0: 0.047 * fw, d0: 0.06 * fd, w1: 0.046 * fw, d1: 0.059 * fd, thickness: 0.006,
        z: Z(-0.011), role: PR.SHOE_DARK, n: 32,
        yFn: function (t) { return Math.max(0, -Math.cos(t)) * 0.018; }
      });
      // 鞋头防撞层与后跟稳定片
      loftIntoBuilder(b, sampleRows(U, -0.05, 0.006, 4), { n: 12, a: -0.95, b: 0.95, gap: 0.002, role: PR.SHOE, shade: 0.85 });
      loftIntoBuilder(b, sampleRows(U, -0.048, 0.024, 4), { n: 10, a: PI - 0.85, b: PI + 0.85, gap: 0.0024, role: PR.SHOE_DARK });
      // 外侧斜向速度条纹与中底腰线
      shoeSideAccent(b, U, sideT, -0.01, 0.048, 0.85, 0.018, 0.003, PR.SHOE_ACCENT, 1.2);
      shoeSideAccent(b, U, sideT, -0.022, 0.036, 0.68, 0.009, 0.0036, PR.SHOE_DARK, 1.1);
      loftIntoBuilder(b, sampleRows(U, -0.066, -0.058, 2), { n: 8, a: sideT * PI * 0.5 - 1.0, b: sideT * PI * 0.5 + 1.0, gap: 0.003, role: PR.SHOE_ACCENT });
      addLacesOnSlope(b, U, 4, 0.0, 0.024, 0.5, 0.003, PR.LACE);
      // 后跟提拉环
      tubeInto(b, [[-0.009, 0.034, Z(0.052)], [0, 0.047, Z(0.062)], [0.009, 0.034, Z(0.052)]], { radius: 0.0032, radial: 5, steps: 8, role: PR.SHOE_ACCENT, refDir: [1, 0, 0] });
      return b.build();
    }

    if (style === 'high') {
      addShoeBottom(b, app, -0.044);
      var U2 = shoeUpperRows(app, 'high');
      loftIntoBuilder(b, U2, {
        n: 32, role: PR.SHOE,
        yFn: function (t, j) {
          if (j < U2.length - 2) return 0;
          return Math.max(0, -Math.cos(t)) * 0.009 + Math.pow(Math.max(0, Math.cos(t)), 4) * 0.007;
        }
      });
      // 鞋舌垫（前踝上方微凸）与加厚护踝鞋领
      addEllipsoid(b, 0, 0.052, Z(-0.05), 0.034 * fw, 0.04, 0.014 * fd, PR.SHOE_DARK, { rx: 0.32 });
      addEllipsoid(b, 0, 0.068, Z(-0.052), 0.018 * fw, 0.012, 0.006 * fd, PR.SHOE_ACCENT, { rx: 0.32, low: true });
      addBandInto(b, {
        y0: 0.056, y1: 0.07, w0: 0.051 * fw, d0: 0.064 * fd, w1: 0.05 * fw, d1: 0.063 * fd, thickness: 0.0065,
        z: Z(-0.006), role: PR.SHOE_DARK, n: 32,
        yFn: function (t) { return Math.max(0, -Math.cos(t)) * 0.009 + Math.pow(Math.max(0, Math.cos(t)), 4) * 0.007; }
      });
      // 高帮护踝绑带与魔术贴尾端
      addBandInto(b, { y0: 0.03, y1: 0.046, w0: 0.052 * fw, d0: 0.069 * fd, w1: 0.051 * fw, d1: 0.068 * fd, thickness: 0.004, z: Z(-0.016), role: PR.SHOE_ACCENT, n: 32 });
      var outerA = sideT * PI * 0.5;
      var tabP = surfacePoint(U2, outerA, 0.038, 0.007, [0, 0, 0]);
      addBox(b, tabP[0], tabP[1], tabP[2], 0.012, 0.014, 0.024, PR.SHOE_DARK, { ry: PI - outerA });
      // 两侧高帮飞翼饰片
      shoeSideAccent(b, U2, sideT, 0.006, 0.07, 0.92, 0.036, 0.0026, PR.SHOE_DARK, 1.3);
      shoeSideAccent(b, U2, sideT, -0.012, 0.05, 0.7, 0.012, 0.004, PR.SHOE_ACCENT, 1.1);
      // 前掌鞋头包边与中底气垫窗
      loftIntoBuilder(b, sampleRows(U2, -0.044, 0.002, 4), { n: 12, a: -0.92, b: 0.92, gap: 0.002, role: PR.SHOE, shade: 0.86 });
      loftIntoBuilder(b, sampleRows(U2, -0.065, -0.053, 2), { n: 8, a: outerA - 0.85, b: outerA + 0.85, gap: 0.003, role: PR.SHOE_ACCENT });
      addLacesOnSlope(b, U2, 5, -0.002, 0.048, 0.52, 0.004, PR.LACE);
      // 后跟提拉袢
      tubeInto(b, [[-0.01, 0.066, Z(0.048)], [0, 0.085, Z(0.058)], [0.01, 0.066, Z(0.048)]], { radius: 0.0034, radial: 5, steps: 8, role: PR.SHOE_DARK, refDir: [1, 0, 0] });
      return b.build();
    }

    // canvas 休闲帆布鞋：生胶细外底 + 白鞋头壳 + 侧边圆标 + 金属气眼系带
    addShoeBottom(b, app, -0.058);
    // 覆盖上一条标准厚中底的外层细狐条（视觉收窄成帆布硫化鞋底比例）
    loftIntoBuilder(b, [
      { y: -0.078, w: 0.057 * fw, d: 0.121 * fd, z: Z(-0.061) },
      { y: -0.058, w: 0.059 * fw, d: 0.124 * fd, z: Z(-0.061) }
    ], { n: 28, role: PR.SOLE });
    // 生胶底缘细圈（最低仍在 -0.078 层内）
    addBandInto(b, { y0: -0.0785, y1: -0.072, w0: 0.0585 * fw, d0: 0.1225 * fd, thickness: 0.004, z: Z(-0.061), fixedColor: new T.Color('#B98B58'), n: 28 });
    // 细胶圈暗线（极窄带环绕中底上沿）
    addBandInto(b, { y0: -0.063, y1: -0.0605, w0: 0.0595 * fw, d0: 0.1245 * fd, thickness: 0.003, z: Z(-0.061), fixedColor: new T.Color('#3C4652'), n: 28 });

    var U3 = shoeUpperRows(app, 'canvas');
    loftIntoBuilder(b, U3, {
      n: 32, role: PR.SHOE,
      yFn: function (t, j) { return j === U3.length - 1 ? Math.max(0, -Math.cos(t)) * 0.012 : 0; }
    });
    addBandInto(b, {
      y0: 0.022, y1: 0.03, w0: 0.046 * fw, d0: 0.057 * fd, thickness: 0.005, z: Z(-0.01), role: PR.SHOE_DARK, n: 32,
      yFn: function (t) { return Math.max(0, -Math.cos(t)) * 0.012; }
    });
    // 白色橡胶贝壳鞋头与圆润包边
    loftIntoBuilder(b, sampleRows(U3, -0.058, 0.01, 4), { n: 12, a: -1.02, b: 1.02, gap: 0.0025, role: PR.SOLE });
    var toeRim = [];
    for (var ti = -6; ti <= 6; ti++) {
      var ta = ti * 0.16;
      var tp = surfacePoint(U3, ta, 0.01 - 0.002 * Math.abs(ti), 0.004, [0, 0, 0]);
      toeRim.push(tp);
    }
    tubeInto(b, toeRim, { radius: 0.0032, radial: 6, steps: 14, role: PR.SOLE, refDir: [0, 1, 0] });
    // 鞋跟布标竖条
    loftIntoBuilder(b, sampleRows(U3, -0.055, 0.018, 4), { n: 3, a: PI - 0.2, b: PI + 0.2, gap: 0.0025, role: PR.SOLE });
    // 外侧圆形胶章与中心点
    var op = surfacePoint(U3, sideT * PI * 0.5, 0.004, 0.003, [0, 0, 0]);
    addEllipsoid(b, op[0], op[1], op[2], 0.004, 0.015, 0.015, PR.SOLE, { low: true });
    var ip = surfacePoint(U3, sideT * PI * 0.5, 0.004, 0.0055, [0, 0, 0]);
    addEllipsoid(b, ip[0], ip[1], ip[2], 0.003, 0.005, 0.005, PR.SHOE, { low: true });
    // 气眼织带与鞋眼
    loftIntoBuilder(b, sampleRows(U3, -0.012, 0.027, 3), { n: 2, a: -0.62, b: -0.48, gap: 0.002, role: PR.SHOE_DARK });
    loftIntoBuilder(b, sampleRows(U3, -0.012, 0.027, 3), { n: 2, a: 0.48, b: 0.62, gap: 0.002, role: PR.SHOE_DARK });
    addLacesOnSlope(b, U3, 4, -0.004, 0.023, 0.5, 0.002, PR.LACE);
    for (var ei = 0; ei < 4; ei++) {
      var ey = -0.004 + 0.027 * (ei / 3);
      [-0.55, 0.55].forEach(function (ea) {
        var ep = surfacePoint(U3, ea, ey, 0.0035, [0, 0, 0]);
        addEllipsoid(b, ep[0], ep[1], ep[2], 0.003, 0.003, 0.003, PR.FRAME_SILVER, { low: true });
      });
    }
    return b.build();
  }

  /* ------------------------------- 双肩包建模 ------------------------------- */
  var PACK_PALETTE = {
    school: { main: '#27364A', accent: '#714554', dark: '#202B3B', strap: '#283242' },
    sport: { main: '#353E46', accent: '#5D7783', dark: '#262D35', strap: '#343B41' },
    canvas: { main: '#B59B72', accent: '#8A6B46', dark: '#6B4C32', strap: '#7C5E40' }
  };

  function buildBackpackGeometry(style, app, top) {
    var cfg = PACK_PALETTE[style] || PACK_PALETTE.school;
    var C = function (hex) { return new T.Color(hex); };
    var b = new Builder();
    var shW = 0.9 + 0.1 * app.shoulder;
    var pw = (style === 'sport' ? 0.125 : 0.13) * shW;
    var pd = style === 'sport' ? 0.048 : (style === 'canvas' ? 0.046 : 0.054);
    var depthOffset = top === 'hoodie' ? 0.011 : (top === 'sport' ? 0.004 : 0);
    var zBackBody = 0.116 * app.torsoDepth + depthOffset;
    var zFront = zBackBody - 0.008; // 贴入背部衣料 8mm，消除悬空
    var zcP = zFront + pd, zOuter = zFront + 2 * pd;

    // 主包体（圆角方截面，柔和包角）
    var mainRows = [
      { y: 0.1, w: pw * 0.88, d: pd * 0.86, z: zcP },
      { y: 0.135, w: pw, d: pd, z: zcP },
      { y: 0.37, w: pw, d: pd, z: zcP },
      { y: 0.432, w: pw * 0.86, d: pd * 0.86, z: zcP }
    ].map(function (r) { return { y: r.y, w: r.w, d: r.d, z: r.z, fixedColor: cfg.main }; });
    loftIntoBuilder(b, mainRows, { n: 32, square: 0.68, capTop: true, capBottom: true });

    // 底部耐磨包底圈
    addBandInto(b, {
      y0: 0.098, y1: 0.138, w0: pw * 0.91 + 0.002, d0: pd * 0.9 + 0.002, w1: pw + 0.002, d1: pd + 0.002,
      thickness: 0.006, z: zcP, fixedColor: C(cfg.dark), n: 32
    });

    // 外置前袋（面向角色背后外侧 +Z，第三方视角清晰可见）
    var pRows = [
      { y: 0.145, w: pw * 0.74, d: 0.022, z: zOuter + 0.016 },
      { y: 0.17, w: pw * 0.8, d: 0.026, z: zOuter + 0.018 },
      { y: 0.285, w: pw * 0.8, d: 0.026, z: zOuter + 0.018 },
      { y: 0.308, w: pw * 0.72, d: 0.022, z: zOuter + 0.016 }
    ].map(function (r) { return { y: r.y, w: r.w, d: r.d, z: r.z, fixedColor: cfg.accent }; });
    loftIntoBuilder(b, pRows, { n: 28, square: 0.65, capTop: true, capBottom: true });

    // 前袋弧形拉链与拉片、主仓顶拉链
    var zipP = [];
    for (var i = -5; i <= 5; i++) {
      var a = (i / 5) * 0.9;
      zipP.push([Math.sin(a) * pw * 0.76, 0.292 + 0.006 * Math.cos(a), zOuter + 0.044 - 0.004 * a * a]);
    }
    tubeInto(b, zipP, { radius: 0.0024, radial: 5, steps: 12, role: PR.ZIPPER, refDir: [0, 1, 0] });
    addBox(b, zipP[zipP.length - 1][0], zipP[zipP.length - 1][1] - 0.009, zipP[zipP.length - 1][2] + 0.001, 0.006, 0.014, 0.003, PR.ZIPPER);
    var topZip = [];
    for (var k = -8; k <= 8; k++) {
      var at = PI + (k / 8) * 1.15;
      var sp = surfacePoint(mainRows.map(function (r) { return { y: r.y, w: r.w, d: r.d, z: r.z }; }), at, 0.405, 0.002, [0, 0, 0]);
      topZip.push(sp);
    }
    tubeInto(b, topZip, { radius: 0.002, radial: 5, steps: 16, role: PR.ZIPPER, refDir: [0, 0, 1] });

    // 侧袋（左右水壶袋）
    [-1, 1].forEach(function (s) {
      addEllipsoid(b, s * (pw + 0.008), 0.19, zcP, 0.026, 0.068, 0.042, 0, C(cfg.dark), null);
    });

    if (style === 'canvas') {
      // 帆布款顶部翻盖与双皮带扣带（背面辨识度强）
      loftIntoBuilder(b, [
        { y: 0.365, w: pw * 0.95, d: 0.032, z: zOuter + 0.008, fixedColor: C(cfg.dark) },
        { y: 0.405, w: pw * 0.98, d: 0.035, z: zOuter + 0.012, fixedColor: C(cfg.dark) },
        { y: 0.436, w: pw * 0.88, d: 0.03, z: zcP + pd * 0.5, fixedColor: C(cfg.dark) }
      ], { n: 24, square: 0.7 });
      [-1, 1].forEach(function (s) {
        addBox(b, s * pw * 0.45, 0.31, zOuter + 0.052, 0.016, 0.12, 0.006, 0, C(cfg.dark));
        addBox(b, s * pw * 0.45, 0.27, zOuter + 0.057, 0.024, 0.022, 0.005, PR.FRAME_SILVER, null);
      });
    } else if (style === 'sport') {
      // 运动包反光斜条与侧网袋装饰线
      [-1, 1].forEach(function (s) {
        tubeInto(b, [
          [s * pw * 0.62, 0.38, zOuter + 0.01], [s * pw * 0.25, 0.33, zOuter + 0.04], [-s * pw * 0.1, 0.3, zOuter + 0.045]
        ], { radius: 0.004, thickness: 0.002, radial: 5, steps: 8, role: PR.STITCH, refDir: [0, 0, 1] });
      });
    } else {
      // 学院款红白小标贴
      addBox(b, 0, 0.37, zOuter + 0.004, 0.052, 0.026, 0.006, 0, C('#F7F6ED'));
      addBox(b, 0, 0.37, zOuter + 0.008, 0.04, 0.006, 0.002, 0, C(cfg.accent));
    }

    // 顶部提手
    tubeInto(b, [[-0.035, 0.43, zcP], [-0.02, 0.466, zcP], [0.02, 0.466, zcP], [0.035, 0.43, zcP]], {
      radius: 0.0058, radial: 6, steps: 12, fixedColor: C(cfg.strap), refDir: [0, 0, 1]
    });

    // 加厚扁平双肩带 + 胸前调节带：固定位于胸廓局部，手臂摆动走廊（|x|>0.14）留空
    var chestSurfaceRows = getTorsoRows(app, top);
    function contactZ(y, x, side, clearance) {
      var row = sampleRow(chestSurfaceRows, y);
      var chord = Math.pow(Math.max(0, 1 - Math.pow(x / row.w, 2 / row.round)), row.round / 2);
      return row.z + side * (row.d * chord + (clearance || 0.008));
    }
    var sX = 0.106 * (1 + (app.shoulder - 1) * 0.6);
    [-1, 1].forEach(function (s) {
      var pts = [
        [s * pw * 0.72, 0.16, zFront + 0.006], // 包体底部固定点（藏入包侧）
        [s * sX, 0.24, contactZ(0.24, sX, 1)],
        [s * sX, 0.43, contactZ(0.43, sX, 1)],
        [s * (sX + 0.004), 0.497, 0.065],
        [s * (sX + 0.006), 0.511, -0.006]
      ];
      for (var step = 0; step <= 10; step++) {
        var u = step / 10, sy = 0.489 - 0.215 * u;
        var sx = sX - 0.006 * Math.sin(u * PI * 0.5);
        pts.push([s * sx, sy, contactZ(sy, sx, -1, 0.013)]);
      }
      pts.push(
        [s * 0.148, 0.205, contactZ(0.205, 0.148, -1)],
        [s * (sampleRow(chestSurfaceRows, 0.175).w + 0.006), 0.175, 0.002],
        [s * 0.151, 0.16, contactZ(0.16, 0.151, 1)],
        [s * (pw * 0.78), 0.16, zFront + 0.008] // 回到包体底侧
      );
      tubeInto(b, pts, {
        steps: 34, radial: 8,
        radiusFn: function (u) { return 0.0148 - 0.008 * smoothstep(0.67, 0.9, u); },
        thicknessFn: function (u) { return 0.0048 - 0.002 * smoothstep(0.67, 0.9, u); },
        fixedColor: C(cfg.strap), refDir: [1, 0, 0]
      });
      // 胸前织带调节扣（小细节提升真实度）
      var adjZ = contactZ(0.3, sX - 0.006, -1, 0.018);
      addBox(b, s * (sX - 0.006), 0.3, adjZ, 0.021, 0.015, 0.004, PR.FRAME_DARK, null);
    });

    return b.build();
  }

  /* --------------------- 部件槽位蓝图与角色外观实例 --------------------- */
  var DEFAULT_APP = defaultAppearance();

  function primVisibleByRule(visRule, app) {
    if (visRule === 'always') return true;
    if (visRule === 'origHair') return app.hairStyle === 'orig';
    if (visRule === 'uniformTop') return app.top === 'uniform';
    if (visRule === 'uniformBottom') return app.bottom === 'uniform';
    if (visRule === 'uniformShoe') return app.shoes === 'uniform';
    return true;
  }

  // 为每类关节槽位预计算签名、分类与基准副本；origGeom 永远只读不改
  function createSlotBlueprint(id, kind, sideT, liveNode) {
    var origMesh = findMergedMesh(liveNode);
    if (!origMesh) return null;
    var g = origMesh.geometry;
    if (!g || !g.attributes.position || !g.attributes.color || !g.attributes.normal) return null;
    var vc = g.attributes.position.count;
    var baseIdx = g.index ? new Uint32Array(g.index.array.length) : new Uint32Array(vc);
    if (g.index) baseIdx.set(g.index.array);
    else for (var ii = 0; ii < vc; ii++) baseIdx[ii] = ii;

    var rawPrims = extractPrimitives(g), prims = [], cgCounts = {};
    rawPrims.forEach(function (p) {
      var c = classifyPrim(kind, p);
      cgCounts[c.cg] = (cgCounts[c.cg] || 0) + 1;
      prims.push({
        iStart: p.iStart, iEnd: p.iEnd, vList: p.vList,
        vis: c.vis, cg: c.cg, feat: c.feat, hex: p.hex,
        cx: p.cx, cy: p.cy, cz: p.cz, sx: p.sx, sy: p.sy, sz: p.sz, minZ: p.minZ,
        vCount: p.vList.length
      });
    });

    return {
      id: id, kind: kind, sideT: sideT, liveNode: liveNode, origMesh: origMesh,
      origGeom: g, origMat: origMesh.material,
      basePos: new Float32Array(g.attributes.position.array),
      baseNor: new Float32Array(g.attributes.normal.array),
      baseCol: new Float32Array(g.attributes.color.array),
      baseIdx: baseIdx,
      prims: prims, cgCounts: cgCounts, vertexCount: vc,
      fp: null
    };
  }

  function slotPosKey(kind, app) {
    if (kind === 'face') return [app.faceWidth, app.jawWidth, app.faceFullness, app.noseBridge, app.noseTip, app.eyeSpacing, app.browTilt].join(',');
    if (kind === 'head') return [app.faceWidth, app.jawWidth, app.faceFullness].join(',');
    if (kind === 'tail') return '';
    if (kind === 'chest') return [app.shoulder, app.torsoDepth].join(',');
    if (kind === 'body') return [app.limb, app.torsoDepth].join(',');
    if (kind === 'wrist' || kind === 'fingers') return String(app.limb);
    return String(app.limb); // arm / fore / thigh / shin / foot 均只随四肢粗细改变截面
  }

  function slotColKey(kind, app) {
    if (kind === 'face') return app.skinColor + '|' + app.hairColor;
    if (kind === 'head' || kind === 'tail') return app.hairColor;
    if (kind === 'chest') return app.skinColor + '|' + app.topColor;
    if (kind === 'arm' || kind === 'fore') return String(app.topColor);
    if (kind === 'wrist' || kind === 'fingers') return String(app.skinColor);
    if (kind === 'body' || kind === 'thigh' || kind === 'shin') return String(app.bottomColor);
    if (kind === 'foot') return String(app.shoeColor);
    return '';
  }

  function slotVisKey(kind, app) {
    if (kind === 'face') return app.hairStyle === 'orig' ? '1' : '0';
    if (kind === 'chest' || kind === 'arm' || kind === 'fore') return app.top;
    if (kind === 'body' || kind === 'thigh' || kind === 'shin') return app.bottom;
    if (kind === 'foot') return app.shoes;
    return 'all';
  }

  function ratioMul(target, ref) {
    return [
      ref.r > 1e-6 ? target.r / ref.r : 1,
      ref.g > 1e-6 ? target.g / ref.g : 1,
      ref.b > 1e-6 ? target.b / ref.b : 1
    ];
  }

  function computeColorMuls(app) {
    var skinT = new T.Color(app.skinColor), hairT = new T.Color(app.hairColor),
      topT = new T.Color(app.topColor), botT = new T.Color(app.bottomColor),
      shoeT = new T.Color(app.shoeColor);
    var hairMul = ratioMul(hairT, REF_HAIR);
    var browMul = [
      1 + (hairMul[0] - 1) * 0.6,
      1 + (hairMul[1] - 1) * 0.6,
      1 + (hairMul[2] - 1) * 0.6
    ];
    // 鞋侧饰色：默认鞋色时严格回到原天蓝饰条；鞋色改变后派生协调撞色
    var hsl = { h: 0, s: 0, l: 0 };
    shoeT.getHSL(hsl, T.SRGBColorSpace);
    var derived = new T.Color().setHSL((hsl.h + 0.12) % 1, clamp(hsl.s + 0.35, 0.42, 0.85), clamp(hsl.l * 0.9, 0.28, 0.56), T.SRGBColorSpace);
    var dist = Math.sqrt(Math.pow(shoeT.r - REF_SNEAKER.r, 2) + Math.pow(shoeT.g - REF_SNEAKER.g, 2) + Math.pow(shoeT.b - REF_SNEAKER.b, 2));
    var accT = REF_SKYBLUE.clone().lerp(derived, clamp(dist * 3, 0, 1));
    return {
      skin: ratioMul(skinT, REF_SKIN),
      hair: hairMul,
      brow: browMul,
      topMain: ratioMul(topT, REF_SCARLET),
      bottom: ratioMul(botT, REF_NAVY),
      shoeMain: ratioMul(shoeT, REF_SNEAKER),
      shoeAccent: ratioMul(accT, REF_SKYBLUE),
      fixed: [1, 1, 1]
    };
  }

  var ownedHosts = new WeakMap();
  function makeOwnedGroup(label, hostNode) {
    if (!hostNode) return null;
    var g = new T.Group();
    g.name = '定制层 · ' + label;
    g.userData.jxOwned = true;
    ownedHosts.set(g, hostNode);
    g.userData.jxLabel = label;
    g.userData.jxKey = null;
    g.userData.jxColSig = null;
    g.visible = false;
    return g;
  }

  var partMaterials = new Map();
  function getProcMat(label) {
    var finish = label === '眼镜' ? '镜架'
      : label === '发型' || label === '动态马尾' ? '发丝'
      : label === '鞋履' ? '鞋面' : '布料';
    if (!partMaterials.has(finish)) {
      var roughness = { 镜架: 0.39, 发丝: 0.74, 鞋面: 0.76, 布料: 0.88 };
      partMaterials.set(finish, new T.MeshStandardMaterial({
        name: '人物定制 · ' + finish, vertexColors: true, roughness: roughness[finish],
        metalness: finish === '镜架' ? 0.13 : 0, side: T.DoubleSide
      }));
    }
    return partMaterials.get(finish);
  }

  function clearOwnedGroup(g) {
    if (!g) return;
    for (var i = g.children.length - 1; i >= 0; i--) {
      var ch = g.children[i];
      if (ch.isMesh && ch.geometry) ch.geometry.dispose();
      g.remove(ch);
    }
    if (g.parent) g.parent.remove(g);
    g.visible = false;
    g.userData.jxKey = null;
    g.userData.jxColSig = null;
  }

  function applyOwnedGroup(g, active, key, buildFn, palette, palSig, rig) {
    var host = g && ownedHosts.get(g);
    if (!host) return;
    if (!active) {
      if (g.children.length || g.parent) clearOwnedGroup(g);
      return;
    }
    if (g.userData.jxKey !== key) {
      clearOwnedGroup(g);
      var geom = null;
      try { geom = buildFn(); } catch (err) {
        if (!rig.buildErrors) rig.buildErrors = [];
        rig.buildErrors.push(g.userData.jxLabel + ': ' + (err && err.message ? err.message : String(err)));
        return;
      }
      if (!geom) { g.userData.jxKey = key; return; }
      var mesh = new T.Mesh(geom, getProcMat(g.userData.jxLabel));
      mesh.name = '人物定制 · ' + g.userData.jxLabel;
      mesh.userData.jxOwned = true;
      mesh.userData.jxPart = g.userData.jxLabel;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
      g.userData.jxKey = key;
      g.userData.jxColSig = null;
    }
    if (g.parent !== host) host.add(g);
    g.visible = true;
    if (g.userData.jxColSig !== palSig) {
      for (var i = 0; i < g.children.length; i++) {
        if (g.children[i].isMesh) recolorGeometry(g.children[i].geometry, palette);
      }
      g.userData.jxColSig = palSig;
    }
  }

  function RigInstance(nodeMap, options) {
    options = options || {};
    this.isPreview = !!options.isPreview;
    this.syncHands = !!options.syncHands;
    this.nodeMap = nodeMap;
    this.buildErrors = [];
    this.lastApp = null;
    this.lastPalSig = '';
    this.palette = null;

    this.bodyNode = nodeMap.body || null;
    this.chestNode = nodeMap.chest || null;
    this.headNode = nodeMap.head || null;
    this.variants = nodeMap.variants;
    this.stockHair = findMergedMesh(this.headNode);
    this.stockTail = findMergedMesh(this.variants.ponytail);
    this.badge = nodeMap.badge || null;

    this.slots = [];
    for (var i = 0; i < masterBlueprints.length; i++) {
      var bp = masterBlueprints[i], node = bp.liveNode;
      // 将蓝图中的原场景节点映射到当前实例的对应节点
      var instNode = mapLiveNodeToInstance(nodeMap, node);
      if (!instNode) continue;
      var mesh = findMergedMesh(instNode);
      if (!mesh) continue;
      var wg = bp.origGeom.clone();
      var wIdx;
      if (wg.index) wIdx = wg.index;
      else { wg.setIndex(Array.from(bp.baseIdx)); wIdx = wg.index; }
      this.slots.push({
        bp: bp, node: instNode, origMesh: mesh, workGeom: wg,
        posAttr: wg.attributes.position, norAttr: wg.attributes.normal, colAttr: wg.attributes.color,
        workPos: wg.attributes.position.array, workNor: wg.attributes.normal.array, workCol: wg.attributes.color.array,
        workIdx: wIdx.array, workIdxAttr: wIdx,
        posSig: null, colSig: null, visSig: null
      });
    }

    // 肩峰枢轴横向位置基准（用于肩宽视觉变化保持袖口衔接，长度不变）
    this.legNodes = nodeMap.legs || [];
    this.armBaseX = liveNodeRefs.legs.map(function (l) { return l.armBaseX; });

    // 程序化部件组：未激活时从骨骼树上完全摘除并释放其几何
    this.gHair = makeOwnedGroup('发型', this.headNode);
    this.gTail = makeOwnedGroup('动态马尾', this.variants.ponytail);
    this.gGlasses = makeOwnedGroup('眼镜', this.headNode);
    this.gTop = makeOwnedGroup('上衣', this.chestNode);
    this.gBackpack = makeOwnedGroup('书包与肩带', this.chestNode);
    this.gPelvis = makeOwnedGroup('下装腰胯', this.bodyNode);
    this.gLegs = this.legNodes.map(function (l) {
      return {
        thigh: makeOwnedGroup('大腿裤装', l.thigh),
        shin: makeOwnedGroup('小腿裤装', l.shin),
        arm: makeOwnedGroup('上臂衣袖', l.arm),
        fore: makeOwnedGroup('前臂衣袖', l.fore),
        shoe: makeOwnedGroup('鞋履', l.foot)
      };
    });

    if (this.isPreview) {
      // 恢复第一人称会隐藏的骨架节点，保留男女脸部的独立可见状态。
      if (this.bodyNode) this.bodyNode.visible = true;
      if (this.chestNode) this.chestNode.visible = true;
      if (this.headNode) this.headNode.visible = true;
      if (this.headNode) this.headNode.rotation.order = 'YXZ';
      this.legNodes.forEach(function (l) {
        if (l.arm) { l.arm.visible = true; l.arm.rotation.order = 'ZXY'; }
        ['thigh', 'shin', 'foot', 'fore', 'wrist', 'fingers'].forEach(function (k) {
          if (l[k]) l[k].rotation.order = 'XYZ';
        });
      });
      var hScale = this.bodyNode ? (this.bodyNode.scale.y || 1) : 1;
      this.restBodyY = 0.901 * hScale;
      this.groundY = 0;
      this.groundMeasured = false;
    }
  }

  // 将原场景关节节点映射到实例对应节点（蓝图的 liveNode 本身是节点引用）
  function mapLiveNodeToInstance(nodeMap, liveNode) {
    if (!nodeMap || !nodeMap.cloneMap) return liveNode;
    return nodeMap.cloneMap.get(liveNode) || null;
  }

  function deformSlot(s, app) {
    var bp = s.bp, baseP = bp.basePos, baseN = bp.baseNor, outP = s.workPos, outN = s.workNor;
    var tmp = [0, 0, 0], i, v, bx, by, bz, nx, ny, nz, x, y, z, l, sx, sz, L, fw, fd, k;

    for (var pIdx = 0; pIdx < bp.prims.length; pIdx++) {
      var p = bp.prims[pIdx], vl = p.vList, feat = p.feat;
      for (i = 0; i < vl.length; i++) {
        v = vl[i]; k = 3 * v;
        bx = baseP[k]; by = baseP[k + 1]; bz = baseP[k + 2];
        nx = baseN[k]; ny = baseN[k + 1]; nz = baseN[k + 2];

        if (bp.kind === 'head' || bp.kind === 'face') {
          warpHeadVertex(bx, by, bz, feat, bp.eyes || DEFAULT_EYES, app, tmp);
          x = tmp[0]; y = tmp[1]; z = tmp[2];
          if (feat === 'hair') {
            sx = app.faceWidth; sz = 1 + (app.faceFullness - 1) * 0.55;
          } else {
            sx = app.faceWidth; sz = app.faceFullness;
          }
          nx = nx / sx; nz = nz / sz;
        } else if (bp.kind === 'tail') {
          x = bx; y = by; z = bz;
        } else if (bp.kind === 'chest') {
          if (feat === 'neck') {
            var bl = 1 - smoothstep(0.44, 0.54, by);
            var sNeck = 1 + (shoulderScaleAtY(by, app) - 1) * bl;
            var dNeck = 1 + (app.torsoDepth - 1) * bl;
            x = bx * sNeck; y = by; z = bz * dNeck;
            nx = nx / sNeck; nz = nz / dNeck;
          } else {
            sx = shoulderScaleAtY(by, app); sz = app.torsoDepth;
            x = bx * sx; y = by; z = bz * sz;
            nx = nx / sx; nz = nz / sz;
          }
        } else if (bp.kind === 'body') {
          sx = 1 + (app.limb - 1) * 0.35; sz = app.torsoDepth;
          x = bx * sx; y = by; z = bz * sz;
          nx = nx / sx; nz = nz / sz;
        } else if (bp.kind === 'wrist' || bp.kind === 'fingers') {
          var hs = 1 + (app.limb - 1) * 0.45;
          x = bx * hs; y = by; z = bz * hs;
          nx = nx / hs; nz = nz / hs;
        } else if (bp.kind === 'foot') {
          fw = 1 + (app.limb - 1) * 0.65; fd = 1 + (app.limb - 1) * 0.45;
          x = bx * fw; y = by; z = -0.055 + (bz + 0.055) * fd;
          nx = nx / fw; nz = nz / fd;
        } else {
          // arm / fore / thigh / shin：围绕骨骼局部轴均匀缩放横截面，条纹层相对位置不变
          L = app.limb;
          x = bx * L; y = by; z = bz * L;
          nx = nx / L; nz = nz / L;
        }
        l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        outP[k] = x; outP[k + 1] = y; outP[k + 2] = z;
        outN[k] = nx / l; outN[k + 1] = ny / l; outN[k + 2] = nz / l;
      }
    }
    s.posAttr.needsUpdate = true;
    s.norAttr.needsUpdate = true;
    s.workGeom.computeBoundingBox();
    s.workGeom.computeBoundingSphere();
  }

  function recolorSlot(s, muls) {
    var bp = s.bp, baseC = bp.baseCol, outC = s.workCol;
    for (var pIdx = 0; pIdx < bp.prims.length; pIdx++) {
      var p = bp.prims[pIdx], m = muls[p.cg] || muls.fixed, mr = m[0], mg = m[1], mb = m[2];
      var vl = p.vList;
      for (var i = 0; i < vl.length; i++) {
        var k = 3 * vl[i];
        var r = baseC[k] * mr, g = baseC[k + 1] * mg, b = baseC[k + 2] * mb;
        outC[k] = r > 1 ? 1 : r; outC[k + 1] = g > 1 ? 1 : g; outC[k + 2] = b > 1 ? 1 : b;
      }
    }
    s.colAttr.needsUpdate = true;
  }

  function rebuildSlotIndex(s, app) {
    var bp = s.bp, out = s.workIdx, offset = 0;
    for (var i = 0; i < bp.prims.length; i++) {
      var p = bp.prims[i];
      if (!primVisibleByRule(p.vis, app)) continue;
      var sub = bp.baseIdx.subarray(p.iStart, p.iEnd);
      out.set(sub, offset);
      offset += sub.length;
    }
    s.workIdxAttr.needsUpdate = true;
    s.workGeom.setDrawRange(0, offset);
    s.lastDrawCount = offset;
  }

  // 同步篮球第一人称手部副本（basketball.js 的 copyPart 克隆网格）：
  // 同时更新 position 与 userData.rest，保证篮球接触形变 contactSkin 从定制后的基础形变出发；
  // 不在每帧覆写 position，避免干扰持球接触计算。
  function syncFirstPersonHandsForSlot(s) {
    var fp = s.bp.fp;
    if (!fp || !fp.mesh || !fp.mesh.geometry) return;
    var g = fp.mesh.geometry;
    if (fp.posSig !== s.posSig) {
      var pa = g.attributes.position;
      if (pa && pa.array.length === s.workPos.length) {
        pa.array.set(s.workPos);
        pa.needsUpdate = true;
        if (fp.rest && fp.rest.length === s.workPos.length) fp.rest.set(s.workPos);
        if (g.attributes.normal) { g.attributes.normal.array.set(s.workNor); g.attributes.normal.needsUpdate = true; }
      }
      fp.posSig = s.posSig;
    }
    if (fp.colSig !== s.colSig) {
      var ca = g.attributes.color;
      if (ca && ca.array.length === s.workCol.length) { ca.array.set(s.workCol); ca.needsUpdate = true; }
      fp.colSig = s.colSig;
    }
  }

  function syncFirstPersonSleeve(joint, group) {
    var fp = liveNodeRefs.firstPerson.get(joint);
    if (!fp) return;
    var sleeve = group && group.children[0];
    if (!sleeve) {
      if (fp.sleeve) fp.mesh.remove(fp.sleeve);
      fp.sleeve = null;
      fp.mesh.geometry.setDrawRange(fp.drawStart, fp.drawCount);
      return;
    }
    if (!fp.sleeve) {
      fp.sleeve = new T.Mesh(sleeve.geometry, sleeve.material);
      fp.sleeve.name = '第一人称 · 定制衣袖';
      fp.sleeve.frustumCulled = false;
      fp.mesh.add(fp.sleeve);
    }
    fp.sleeve.geometry = sleeve.geometry;
    fp.mesh.geometry.setDrawRange(0, 0);
  }

  RigInstance.prototype.update = function (app) {
    this.lastApp = app;
    var isGirl = app.profile === 'girl';
    if (this.isPreview) {
      this.bodyNode.scale.copy(liveNodeRefs.body.scale);
      this.chestNode.scale.copy(liveNodeRefs.chest.scale);
      this.headNode.scale.copy(liveNodeRefs.head.scale);
      this.restBodyY = 0.901 * this.bodyNode.scale.y;
      this.variants.ponytail.rotation.set(-0.19, 0, 0);
    }
    this.variants.maleFace.visible = !isGirl;
    this.variants.femaleFace.visible = isGirl;
    this.variants.ponytail.visible = app.hairStyle === 'ponytail' || (isGirl && app.hairStyle === 'orig');
    if (this.stockHair) this.stockHair.visible = app.hairStyle === 'orig';
    if (this.stockTail) this.stockTail.visible = app.hairStyle === 'orig';

    var palSig = [app.hairColor, app.skinColor, app.topColor, app.bottomColor, app.shoeColor].join('|');
    if (this.lastPalSig !== palSig) {
      this.palette = buildPalette(app);
      this.lastPalSig = palSig;
    }
    var pal = this.palette, self = this;

    // 肩宽调整时同步肩枢轴横向偏移（不改高度/臂长/腿长，IK 与持球枢轴自动从新肩点解算）
    for (var li = 0; li < this.legNodes.length; li++) {
      var armNode = this.legNodes[li].arm;
      if (armNode) armNode.position.x = this.armBaseX[li] * (1 + (app.shoulder - 1) * 0.85);
    }

    var muls = null;
    this.buildErrors.length = 0;
    for (var i = 0; i < this.slots.length; i++) {
      var s = this.slots[i], bp = s.bp;
      var pk = slotPosKey(bp.kind, app), ck = slotColKey(bp.kind, app), vk = slotVisKey(bp.kind, app);
      if (s.posSig !== pk) { deformSlot(s, app); s.posSig = pk; }
      if (s.colSig !== ck) { recolorSlot(s, muls || (muls = computeColorMuls(app))); s.colSig = ck; }
      if (s.visSig !== vk) { rebuildSlotIndex(s, app); s.visSig = vk; }

      var origOK = pk === defaultSlotKeys(bp.kind).pk && ck === defaultSlotKeys(bp.kind).ck && vk === defaultSlotKeys(bp.kind).vk;
      var targetGeom = origOK ? bp.origGeom : s.workGeom;
      if (s.origMesh.geometry !== targetGeom) s.origMesh.geometry = targetGeom;
      if (s.origMesh.material !== bp.origMat) s.origMesh.material = bp.origMat;
      if (this.syncHands && bp.fp) syncFirstPersonHandsForSlot(s);
    }

    if (this.badge) this.badge.visible = app.top === 'uniform';

    var shoeKey = app.shoes + '|' + app.limb;

    applyOwnedGroup(this.gHair, app.hairStyle !== 'orig', [app.hairStyle, app.faceWidth, app.jawWidth, app.faceFullness].join('|'),
      function () { return buildHairGeometry(app.hairStyle, app); }, pal, palSig, this);
    applyOwnedGroup(this.gTail, app.hairStyle === 'ponytail', 'tail',
      buildPonytail, pal, palSig, this);
    applyOwnedGroup(this.gGlasses, !!app.glassesOn, [app.profile, app.glassesStyle, app.faceWidth, app.jawWidth, app.faceFullness, app.noseBridge, app.noseTip, app.eyeSpacing].join('|'),
      function () { return buildGlassesGeometry(app.glassesStyle, app); }, pal, palSig, this);
    applyOwnedGroup(this.gBackpack, !!app.backpackOn, [app.backpackStyle, app.profile, app.top, app.bottom, app.shoulder, app.torsoDepth, app.limb].join('|'),
      function () { return buildBackpackGeometry(app.backpackStyle, app, app.top); }, pal, palSig, this);
    applyOwnedGroup(this.gTop, app.top !== 'uniform', [app.profile, app.top, app.bottom, app.shoulder, app.torsoDepth, app.limb].join('|'),
      function () { return buildChestTop(app.top, app); }, pal, palSig, this);
    applyOwnedGroup(this.gPelvis, app.bottom !== 'uniform', [app.bottom, app.torsoDepth, app.limb].join('|'),
      function () { return buildPelvisBottom(app.bottom, app); }, pal, palSig, this);

    this.legNodes.forEach(function (l, idx) {
      var g = self.gLegs[idx];
      if (!g) return;
      var t = l.t;
      applyOwnedGroup(g.thigh, app.bottom !== 'uniform', app.bottom + '|' + app.limb + '|' + t,
        function () { return buildThighBottom(app.bottom, app, t); }, pal, palSig, self);
      applyOwnedGroup(g.shin, app.bottom !== 'uniform', app.bottom + '|' + app.limb,
        function () { return buildShinBottom(app.bottom, app); }, pal, palSig, self);
      applyOwnedGroup(g.arm, app.top !== 'uniform', app.top + '|' + app.limb + '|' + t,
        function () { return buildArmTop(app.top, app, t); }, pal, palSig, self);
      applyOwnedGroup(g.fore, app.top !== 'uniform', app.top + '|' + app.limb,
        function () { return buildForeTop(app.top, app); }, pal, palSig, self);
      applyOwnedGroup(g.shoe, app.shoes !== 'uniform', shoeKey + '|' + t,
        function () { return buildShoeGeometry(app.shoes, app, t); }, pal, palSig, self);
      if (self.syncHands) {
        syncFirstPersonSleeve(l.fore, g.fore);
      }
    });
  };

  var defaultKeyMemo = {};
  function defaultSlotKeys(kind) {
    if (!defaultKeyMemo[kind]) {
      defaultKeyMemo[kind] = { pk: slotPosKey(kind, DEFAULT_APP), ck: slotColKey(kind, DEFAULT_APP), vk: slotVisKey(kind, DEFAULT_APP) };
    }
    return defaultKeyMemo[kind];
  }

  RigInstance.prototype.dispose = function () {
    var self = this;
    [this.gHair, this.gTail, this.gGlasses, this.gTop, this.gBackpack, this.gPelvis].forEach(clearOwnedGroup);
    this.gLegs.forEach(function (gl) { Object.values(gl).forEach(clearOwnedGroup); });
    this.legNodes.forEach(function (l, i) { if (l.arm) l.arm.position.x = self.armBaseX[i]; });
    var syncF = this.syncHands;
    this.slots.forEach(function (s) {
      s.origMesh.geometry = s.bp.origGeom;
      s.origMesh.material = s.bp.origMat;
      s.workGeom.dispose();
      if (s.bp.fp && syncF) restoreFpHand(s.bp.fp);
    });
    if (this.badge) this.badge.visible = true;
    if (this.stockHair) this.stockHair.visible = true;
    if (this.stockTail) this.stockTail.visible = true;
  };

  function restoreFpHand(fp) {
    var g = fp.mesh.geometry;
    if (fp.sleeve) fp.mesh.remove(fp.sleeve);
    fp.sleeve = null;
    g.setDrawRange(fp.drawStart, fp.drawCount);
    if (g.attributes.position && fp.basePos.length === g.attributes.position.array.length) {
      g.attributes.position.array.set(fp.basePos); g.attributes.position.needsUpdate = true;
    }
    if (fp.rest && fp.baseRest.length === fp.rest.length) fp.rest.set(fp.baseRest);
    if (g.attributes.normal && fp.baseNor.length === g.attributes.normal.array.length) {
      g.attributes.normal.array.set(fp.baseNor); g.attributes.normal.needsUpdate = true;
    }
    if (g.attributes.color && fp.baseCol && fp.baseCol.length === g.attributes.color.array.length) {
      g.attributes.color.array.set(fp.baseCol); g.attributes.color.needsUpdate = true;
    }
  }

  /* --------------------- 独立预览副本克隆（不复制实时状态） --------------------- */
  function cloneSubtreeForPreview(src, cloneMap) {
    if (!src || (src.userData && src.userData.jxOwned)) return null;
    var dst;
    if (src.isMesh) {
      dst = new T.Mesh(src.geometry, src.material); // 几何基准共享只读；RigInstance 使用自己的 workGeom 副本
    } else {
      dst = new T.Group();
    }
    dst.name = src.name;
    dst.position.copy(src.position);
    dst.quaternion.copy(src.quaternion);
    dst.scale.copy(src.scale);
    dst.rotation.order = src.rotation.order;
    dst.visible = src.visible;
    dst.castShadow = src.castShadow;
    dst.receiveShadow = src.receiveShadow;
    if (src.frustumCulled !== undefined) dst.frustumCulled = src.frustumCulled;
    cloneMap.set(src, dst);
    for (var i = 0; i < src.children.length; i++) {
      var child = cloneSubtreeForPreview(src.children[i], cloneMap);
      if (child) dst.add(child);
    }
    return dst;
  }

  function buildPreviewNodeMap(liveRefs) {
    var cloneMap = new Map();
    var previewBody = cloneSubtreeForPreview(liveRefs.body, cloneMap);
    var legs = liveRefs.legs.map(function (l) {
      return {
        t: l.t,
        thigh: cloneMap.get(l.thigh) || null, shin: cloneMap.get(l.shin) || null, foot: cloneMap.get(l.foot) || null,
        arm: cloneMap.get(l.arm) || null, fore: cloneMap.get(l.fore) || null,
        wrist: l.wrist ? (cloneMap.get(l.wrist) || null) : null,
        fingers: l.fingers ? (cloneMap.get(l.fingers) || null) : null
      };
    });
    return {
      body: previewBody,
      chest: cloneMap.get(liveRefs.chest) || null,
      head: cloneMap.get(liveRefs.head) || null,
      badge: liveRefs.badge ? (cloneMap.get(liveRefs.badge) || null) : null,
      variants: {
        maleFace: cloneMap.get(liveRefs.variants.maleFace),
        femaleFace: cloneMap.get(liveRefs.variants.femaleFace),
        ponytail: cloneMap.get(liveRefs.variants.ponytail)
      },
      legs: legs,
      cloneMap: cloneMap
    };
  }

  /* ------------------------------- 姿势引擎 ------------------------------- */
  var REST_IK = (function () {
    var pelvis = 0.901, ay = 0.08, dy = pelvis - ay, d = clamp(Math.hypot(dy, 0), 0.14, 0.824999), a = 0.428, b = 0.397;
    var knee = -Math.acos(clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1));
    var hip = Math.acos(clamp((d * d + a * a - b * b) / (2 * d * a), -1, 1));
    return { hip: hip, knee: knee, foot: -hip - knee };
  })();
  var ARM_RX0 = -0.079, ARM_RY0 = 0.03, ARM_RZ0 = 0.099, FORE_RX0 = 0.175, FORE_RZ0 = -0.163, HEAD_RX0 = 0.027;

  // 镜像（左右矢状面 S=diag(-1,1,1) 共轭：X 轴角不变、Y 轴角反号；外展 UI 角已带侧向因子故交换后不变）
  function mirrorPose(pose) {
    var out = Object.assign({}, pose);
    out.headYaw = -pose.headYaw; out.torsoTwist = -pose.torsoTwist;
    out.headPitch = pose.headPitch; out.torsoLean = pose.torsoLean;
    SIDE_POSE_DEFS.forEach(function (d) {
      var suf = d.suffix;
      var lVal = pose['l' + suf], rVal = pose['r' + suf];
      var isYawAxis = suf === 'Twist' || suf === 'Wrist';
      out['l' + suf] = isYawAxis ? -rVal : rVal;
      out['r' + suf] = isYawAxis ? -lVal : lVal;
    });
    return out;
  }

  function applyPoseToPreviewRig(previewRig, pose) {
    if (!previewRig || !previewRig.bodyNode) return;
    var bodyN = previewRig.bodyNode, chestN = previewRig.chestNode, headN = previewRig.headNode;
    bodyN.rotation.set(0, 0, 0);
    bodyN.position.set(0, previewRig.restBodyY, 0);
    if (chestN) chestN.rotation.set(-pose.torsoLean * DEG, pose.torsoTwist * DEG, 0);
    if (headN) {
      headN.rotation.order = 'YXZ';
      headN.rotation.set(HEAD_RX0 + pose.headPitch * DEG, pose.headYaw * DEG, 0);
    }
    previewRig.legNodes.forEach(function (l) {
      var k = l.t < 0 ? 'l' : 'r';
      if (l.arm) l.arm.rotation.set(ARM_RX0 + pose[k + 'Shoulder'] * DEG, l.t * ARM_RY0 + pose[k + 'Twist'] * DEG, l.t * (ARM_RZ0 + pose[k + 'Abduct'] * DEG), 'ZXY');
      if (l.fore) l.fore.rotation.set(FORE_RX0 + pose[k + 'Elbow'] * DEG, 0, l.t * FORE_RZ0);
      if (l.wrist) l.wrist.rotation.set(0, pose[k + 'Wrist'] * DEG, 0);
      if (l.fingers) l.fingers.rotation.set(0, 0, 0);
      if (l.thigh) l.thigh.rotation.set(REST_IK.hip + pose[k + 'Hip'] * DEG, 0, 0);
      if (l.shin) l.shin.rotation.set(REST_IK.knee - pose[k + 'Knee'] * DEG, 0, 0);
      if (l.foot) l.foot.rotation.set(-(l.thigh ? l.thigh.rotation.x : 0) - (l.shin ? l.shin.rotation.x : 0) + pose[k + 'Ankle'] * DEG, 0, 0);
    });
    bodyN.updateMatrixWorld(true);

    // 采样双脚鞋底平面点，接地校正让蹲姿/坐姿鞋底贴地而不悬空（站姿仍保持原基准）
    var minY = Infinity, sx = [-0.052, 0, 0.052], sz = [-0.17, -0.11, -0.05, 0.04];
    var tmp = new T.Vector3();
    previewRig.legNodes.forEach(function (l) {
      if (!l.foot) return;
      l.foot.updateWorldMatrix(true, false);
      for (var i = 0; i < sx.length; i++) {
        for (var j = 0; j < sz.length; j++) {
          tmp.set(sx[i], -0.08, sz[j]).applyMatrix4(l.foot.matrixWorld);
          if (tmp.y < minY) minY = tmp.y;
        }
      }
    });
    if (isFinite(minY)) {
      if (!previewRig.groundMeasured) {
        previewRig.groundY = minY;
        previewRig.groundMeasured = true;
      } else {
        bodyN.position.y += (previewRig.groundY - minY);
        bodyN.updateMatrixWorld(true);
      }
    }
  }

  /* ------------------------------ 全局运行状态 ------------------------------ */
  var state = {
    appearance: defaultAppearance(),
    pose: defaultPose(),
    previewBallOn: false
  };
  var masterBlueprints = [];
  var liveRig = null;
  var liveNodeRefs = null;
  var capabilities = { missing: [], notes: [], fpHandsLinked: 0 };

  var preview = {
    renderer: null, scene: null, camera: null, root: null, rig: null,
    canvas: null, host: null, pedestal: null, stool: null, ball: null,
    failed: false, errorText: '', lostContext: false, built: false,
    resizeObs: null, disposables: []
  };
  var previewActive = false, previewRaf = 0, previewDirty = true, previewTween = null;
  var orbit = { az: 0, el: 0.03, radius: 3.2, tx: 0, ty: 0.68, tz: 0, fov: 34 };
  var orbitPointers = new Map(), lastPinchDist = 0;

  function ensurePreviewLoop() {
    if (!previewActive || previewRaf || document.hidden || preview.failed || preview.lostContext) return;
    previewRaf = window.requestAnimationFrame(previewTick);
  }

  function markPreviewDirty() {
    previewDirty = true;
    ensurePreviewLoop();
  }

  function stopPreviewLoop() {
    previewActive = false;
    if (previewRaf) { try { window.cancelAnimationFrame(previewRaf); } catch (e) {} previewRaf = 0; }
    previewRaf = 0;
    previewTween = null;
    orbitPointers.clear();
    lastPinchDist = 0;
  }

  function previewTick(now) {
    previewRaf = 0;
    if (!previewActive || document.hidden || preview.failed || preview.lostContext || !preview.renderer) return;

    if (previewTween) {
      var tw = previewTween;
      var t = tw.dur <= 0 ? 1 : clamp((now - tw.t0) / tw.dur, 0, 1);
      var e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      for (var k in tw.to) orbit[k] = tw.from[k] + (tw.to[k] - tw.from[k]) * e;
      previewDirty = true;
      if (t >= 1) previewTween = null;
    }

    if (previewDirty) {
      var cosEl = Math.cos(orbit.el);
      if (Math.abs(preview.camera.fov - orbit.fov) > 0.001) {
        preview.camera.fov = orbit.fov;
        preview.camera.updateProjectionMatrix();
      }
      preview.camera.position.set(
        orbit.tx + Math.sin(orbit.az) * cosEl * orbit.radius,
        orbit.ty + Math.sin(orbit.el) * orbit.radius,
        orbit.tz - Math.cos(orbit.az) * cosEl * orbit.radius
      );
      preview.camera.lookAt(orbit.tx, orbit.ty, orbit.tz);
      if (preview.pedestal) preview.pedestal.visible = orbit.el > -0.22; // 低于地台时自动隐藏以免挡住鞋底
      preview.renderer.render(preview.scene, preview.camera);
      previewDirty = false;
    }

    if (previewActive && (previewDirty || previewTween)) ensurePreviewLoop();
  }

  function resizePreview() {
    if (!preview.renderer || !preview.host || !preview.camera) return;
    var w = preview.host.clientWidth, h = preview.host.clientHeight;
    if (w < 2 || h < 2) return;
    var scale = preview.host.getBoundingClientRect().width / w;
    var pr = Math.min((window.devicePixelRatio || 1) * scale, 1.65);
    var maxPixels = 1000000; // 限制高分屏/手机预览总像素，照顾普通笔记本与手机
    if (w * h * pr * pr > maxPixels) pr = Math.max(0.75, Math.sqrt(maxPixels / (w * h)));
    preview.renderer.setPixelRatio(pr);
    preview.renderer.setSize(w, h, false);
    preview.canvas.style.width = '100%';
    preview.canvas.style.height = '100%';
    preview.camera.aspect = w / h;
    preview.camera.updateProjectionMatrix();
    markPreviewDirty();
  }

  function makePreviewBall() {
    var g = new T.Group();
    var mat = new T.MeshStandardMaterial({ color: 0xDF6823, roughness: 0.76, metalness: 0 });
    var seamMat = new T.MeshStandardMaterial({ color: 0x2A1B14, roughness: 0.85 });
    var sphereGeo = new T.SphereGeometry(0.114, 24, 16);
    var sp = new T.Mesh(sphereGeo, mat); sp.castShadow = true; sp.receiveShadow = true; g.add(sp);
    var ringGeo = new T.TorusGeometry(0.1142, 0.0022, 4, 32);
    for (var i = 0; i < 3; i++) {
      var r = new T.Mesh(ringGeo, seamMat);
      if (i === 1) r.rotation.x = PI * 0.5;
      if (i === 2) r.rotation.y = PI * 0.5;
      g.add(r);
    }
    preview.disposables.push(mat, seamMat, sphereGeo, ringGeo);
    g.visible = false;
    return g;
  }

  function makePreviewStool() {
    var g = new T.Group();
    var woodMat = new T.MeshStandardMaterial({ color: 0xC4D5E0, roughness: 0.72 });
    var topMat = new T.MeshStandardMaterial({ color: 0x8FB3CA, roughness: 0.78 });
    // 局部高度 0..1，缩放 group.scale.y 即得到目标凳高且凳脚恒在 y=0
    var seat = new T.Mesh(new T.BoxGeometry(0.42, 0.045, 0.36), topMat);
    seat.position.set(0, 0.9775, 0); seat.castShadow = true; seat.receiveShadow = true; g.add(seat);
    var legGeo = new T.BoxGeometry(0.034, 0.955, 0.034);
    [[-0.165, -0.135], [0.165, -0.135], [-0.165, 0.135], [0.165, 0.135]].forEach(function (p) {
      var leg = new T.Mesh(legGeo, woodMat);
      leg.position.set(p[0], 0.4775, p[1]); leg.castShadow = true; leg.receiveShadow = true; g.add(leg);
    });
    preview.disposables.push(woodMat, topMat, seat.geometry, legGeo);
    g.visible = false;
    return g;
  }

  function updatePreviewProps(pose) {
    if (!preview.rig || !preview.rig.headNode) return;
    preview.root.updateMatrixWorld(true);
    var hScale = preview.rig.bodyNode ? preview.rig.bodyNode.scale.y : 0.8;

    // 预览篮球：球心放在左右掌心中心之间，纯预览场景道具，不影响场景真实篮球
    if (preview.ball) {
      preview.ball.visible = !!state.previewBallOn;
      if (preview.ball.visible) {
        var ws = preview.rig.legNodes.map(function (l) { return l.wrist; }).filter(Boolean);
        if (ws.length >= 2) {
          var pA = ws[0].localToWorld(new T.Vector3(0, -0.055, 0));
          var pB = ws[1].localToWorld(new T.Vector3(0, -0.055, 0));
          preview.ball.position.copy(pA).add(pB).multiplyScalar(0.5);
          preview.ball.position.y += 0.015 * hScale;
          preview.ball.position.z -= 0.012 * hScale;
        } else {
          preview.ball.visible = false;
        }
      }
    }

    // 坐姿检测：双髋与双膝均明显弯曲时自动在骨盆下方放置坐凳
    var avgHip = (pose.lHip + pose.rHip) * 0.5, avgKnee = (pose.lKnee + pose.rKnee) * 0.5;
    if (preview.stool) {
      var sitting = avgHip > 52 && avgKnee > 52;
      preview.stool.visible = sitting;
      if (sitting) {
        var bp = preview.rig.bodyNode.getWorldPosition(new T.Vector3());
        var seatTop = bp.y - 0.088 * hScale; // 骨盆下沿略陷入凳面
        var h = Math.max(0.08, seatTop - preview.rig.groundY);
        preview.stool.position.set(bp.x, preview.rig.groundY, bp.z + 0.03 * hScale);
        preview.stool.scale.set(Math.max(0.7, hScale / 0.8), h, Math.max(0.7, hScale / 0.8));
      }
    }
  }

  function applyPreviewAppearanceAndPose() {
    if (!preview.rig || !preview.built) return;
    if (preview.rig.lastApp !== state.appearance) preview.rig.update(state.appearance);
    applyPoseToPreviewRig(preview.rig, state.pose);
    preview.root.updateMatrixWorld(true);
    updatePreviewProps(state.pose);
    markPreviewDirty();
  }

  function ensurePreviewStage() {
    if (preview.built || preview.failed) {
      resizePreview();
      applyPreviewAppearanceAndPose();
      return preview.built;
    }
    var host = preview.host || document.getElementById('jxPreviewHost');
    if (!host) { preview.failed = true; preview.errorText = '预览容器尚未就绪'; return false; }
    preview.host = host;
    try {
      var scene = new T.Scene();
      scene.background = null;
      var camera = new T.PerspectiveCamera(34, 1, 0.03, 40);

      // 柔和三点布光 + 半球环境光，颜色与轮廓在浅色背景下清楚可读
      scene.add(new T.HemisphereLight(0xF1F4FA, 0xB4A89C, 1.32));
      var key = new T.DirectionalLight(0xFFF6E9, 2.15);
      key.position.set(-2.3, 4.2, -3.6);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = -1.4; key.shadow.camera.right = 1.4;
      key.shadow.camera.top = 1.8; key.shadow.camera.bottom = -1.2;
      key.shadow.camera.near = 0.2; key.shadow.camera.far = 12;
      key.shadow.bias = -0.0004; key.shadow.normalBias = 0.015;
      scene.add(key);
      var fill = new T.DirectionalLight(0xE4EDFB, 0.84);
      fill.position.set(3.2, 2.2, -2.4); scene.add(fill);
      var rim = new T.DirectionalLight(0xFFFFFF, 1.35);
      rim.position.set(1.4, 3.2, 3.4); scene.add(rim);

      var renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'default' });
      if (T.SRGBColorSpace) renderer.outputColorSpace = T.SRGBColorSpace;
      if (T.ACESFilmicToneMapping !== undefined) renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.02;
      if (renderer.shadowMap) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; }

      preview.scene = scene; preview.camera = camera; preview.renderer = renderer;
      preview.canvas = renderer.domElement;
      preview.canvas.id = 'jxPreviewCanvas';
      preview.canvas.tabIndex = 0;
      preview.canvas.setAttribute('aria-label', '人物 360 度实时预览画布：拖动旋转，滚轮或双指缩放，方向键也可旋转');
      preview.canvas.style.touchAction = 'none';
      preview.canvas.style.cursor = 'grab';
      preview.canvas.style.outline = 'none';
      host.insertBefore(preview.canvas, host.firstChild);

      preview.canvas.addEventListener('webglcontextlost', function (e) {
        e.preventDefault();
        preview.lostContext = true;
        stopPreviewLoop();
        setPreviewOverlayNote('预览图形上下文暂时丢失，恢复后自动继续；其他定制功能不受影响。');
      });
      preview.canvas.addEventListener('webglcontextrestored', function () {
        preview.lostContext = false;
        setPreviewOverlayNote('');
        previewActive = modalOpen;
        applyPreviewAppearanceAndPose();
        markPreviewDirty();
        ensurePreviewLoop();
      });

      // 独立骨骼副本（剔除原场景上的定制层，节点与几何相互独立）
      var pNodeMap = buildPreviewNodeMap(liveNodeRefs);
      preview.rig = new RigInstance(pNodeMap, { isPreview: true, syncHands: false });
      preview.root = new T.Group();
      preview.root.name = '预览角色根';
      preview.root.add(preview.rig.bodyNode);
      scene.add(preview.root);

      // 先用自然站姿测量鞋底平面基准高度
      applyPoseToPreviewRig(preview.rig, defaultPose());
      preview.root.updateMatrixWorld(true);

      // 展示地台（顶面精确等于鞋底基准标高）
      var pedMat = new T.MeshStandardMaterial({ color: 0xD5E6F6, roughness: 0.88, metalness: 0 });
      var pedGeo = new T.CylinderGeometry(0.56, 0.6, 0.05, 48);
      var ped = new T.Mesh(pedGeo, pedMat);
      ped.position.set(0, preview.rig.groundY - 0.025, 0);
      ped.receiveShadow = true; ped.castShadow = false;
      scene.add(ped);
      preview.pedestal = ped;
      preview.disposables.push(pedMat, pedGeo);

      preview.stool = makePreviewStool(); scene.add(preview.stool);
      preview.ball = makePreviewBall(); scene.add(preview.ball);

      bindPreviewControls(preview.canvas);
      preview.built = true;
      applyPreviewAppearanceAndPose();

      if (typeof ResizeObserver !== 'undefined') {
        preview.resizeObs = new ResizeObserver(function () { resizePreview(); });
        preview.resizeObs.observe(host);
      } else {
        window.addEventListener('resize', resizePreview);
      }
      resizePreview();
      framePreviewView('front', true);
      return true;
    } catch (err) {
      preview.failed = true;
      preview.errorText = err && err.message ? err.message : String(err);
      if (preview.renderer) { try { preview.renderer.dispose(); } catch (e2) {} preview.renderer = null; }
      setPreviewOverlayNote('实时预览渲染器初始化失败（' + preview.errorText + '），外观仍可应用到校园人物。');
      return false;
    }
  }

  function setPreviewOverlayNote(text) {
    var el = document.getElementById('jxPreviewNote');
    if (!el) return;
    el.textContent = text || '';
    el.style.display = text ? 'block' : 'none';
  }

  function framePreviewView(mode, instant) {
    if (!preview.built || !preview.rig) return;
    preview.root.updateMatrixWorld(true);
    var gy = preview.rig.groundY;
    var hScale = preview.rig.bodyNode ? (preview.rig.bodyNode.scale.y || 1) : 0.8;
    var headN = preview.rig.headNode;
    var headTopW = headN ? headN.localToWorld(new T.Vector3(0, 0.3, 0)) : new T.Vector3(0, gy + 1.38, 0);
    var spanH = Math.max(0.35, headTopW.y - gy);
    var box = new T.Box3().setFromObject(preview.rig.bodyNode);
    var spanW = clamp(box.getSize(new T.Vector3()).x, 0.42, 2.4);
    var tanHalf = Math.tan(34 * DEG * 0.5), aspect = (preview.camera && preview.camera.aspect) || 1;

    var goal = { az: orbit.az, el: orbit.el, radius: orbit.radius, tx: 0, ty: orbit.ty, tz: orbit.tz, fov: 34 };
    function fullBodyRadius(extra) {
      return Math.max(spanH * (extra || 0.62), (spanW * 0.62) / Math.max(0.35, aspect)) / tanHalf;
    }

    if (mode === 'front') {
      goal.az = 0; goal.el = 0.02;
      goal.ty = gy + spanH * 0.5 + 0.012; goal.tx = 0; goal.tz = 0;
      goal.radius = fullBodyRadius(0.62);
    } else if (mode === 'body') {
      goal.el = clamp(goal.el, -0.15, 0.25);
      goal.ty = gy + spanH * 0.5 + 0.012; goal.tx = 0; goal.tz = 0;
      goal.radius = fullBodyRadius(0.62);
    } else if (mode === 'side') {
      goal.az = PI * 0.5; goal.el = 0.02;
      goal.ty = gy + spanH * 0.5 + 0.012; goal.tx = 0; goal.tz = 0;
      goal.radius = fullBodyRadius(0.62);
    } else if (mode === 'back') {
      goal.az = PI; goal.el = 0.03;
      goal.ty = gy + spanH * 0.5 + 0.012; goal.tx = 0; goal.tz = 0;
      goal.radius = fullBodyRadius(0.62);
    } else if (mode === 'face' || mode === 'hair') {
      var centerW = headN ? headN.localToWorld(new T.Vector3(0, mode === 'face' ? 0.125 : 0.13, mode === 'face' ? -0.015 : 0.01)) : new T.Vector3(0, gy + spanH * 0.86, 0);
      goal.az = 0; goal.el = mode === 'face' ? 0.03 : 0.04;
      goal.fov = 24;
      goal.tx = centerW.x; goal.ty = centerW.y; goal.tz = centerW.z;
      var headSpan = 0.36 * hScale;
      goal.radius = (headSpan * (mode === 'face' ? 0.78 : 1.12)) / Math.tan(goal.fov * DEG * 0.5);
      goal.radius = Math.max(0.28, goal.radius);
    } else if (mode === 'sole') {
      goal.az = 0.32; goal.el = -1.08; // 从地面以下仰视鞋底，同时不裁切双脚
      goal.tx = 0; goal.ty = gy + 0.03; goal.tz = -0.02;
      goal.radius = Math.max(0.62, (0.31 * hScale * 1.4) / tanHalf);
    }
    goal.radius = clamp(goal.radius, 0.24, 8);
    previewTween = {
      from: Object.assign({}, orbit),
      to: goal,
      t0: (typeof performance !== 'undefined' ? performance.now() : Date.now()),
      dur: instant ? 0 : 250
    };
    markPreviewDirty();
    ensurePreviewLoop();
  }

  function bindPreviewControls(canvas) {
    function onDown(e) {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      previewTween = null;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      orbitPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (orbitPointers.size >= 2) {
        var arr = Array.from(orbitPointers.values());
        lastPinchDist = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
      }
      canvas.style.cursor = 'grabbing';
      markPreviewDirty();
    }
    function onMove(e) {
      if (!orbitPointers.has(e.pointerId)) return;
      e.preventDefault();
      previewTween = null;
      var prev = orbitPointers.get(e.pointerId);
      var dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      orbitPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (orbitPointers.size === 1) {
        orbit.az += dx * 0.0085;
        orbit.el = clamp(orbit.el + dy * 0.007, -1.35, 1.35);
      } else if (orbitPointers.size >= 2) {
        var arr = Array.from(orbitPointers.values());
        var d = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
        if (lastPinchDist > 4 && d > 4) orbit.radius = clamp(orbit.radius * (lastPinchDist / d), 0.24, 8);
        lastPinchDist = d;
      }
      markPreviewDirty();
    }
    function onUp(e) {
      if (!orbitPointers.has(e.pointerId)) return;
      orbitPointers.delete(e.pointerId);
      try { if (canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId); } catch (err) {}
      if (orbitPointers.size >= 2) {
        var arr = Array.from(orbitPointers.values());
        lastPinchDist = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
      } else lastPinchDist = 0;
      canvas.style.cursor = 'grab';
    }
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('lostpointercapture', onUp);
    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      previewTween = null;
      orbit.radius = clamp(orbit.radius * Math.exp(e.deltaY * 0.001), 0.24, 8);
      markPreviewDirty();
    }, { passive: false });
    canvas.addEventListener('dblclick', function (e) { e.preventDefault(); framePreviewView('front', false); });
    // 预览画布聚焦时支持键盘方向键旋转与 +/- 缩放
    canvas.addEventListener('keydown', function (e) {
      var used = true;
      if (e.code === 'ArrowLeft') orbit.az -= 0.12;
      else if (e.code === 'ArrowRight') orbit.az += 0.12;
      else if (e.code === 'ArrowUp') orbit.el = clamp(orbit.el + 0.09, -1.35, 1.35);
      else if (e.code === 'ArrowDown') orbit.el = clamp(orbit.el - 0.09, -1.35, 1.35);
      else if (e.key === '+' || e.key === '=') orbit.radius = clamp(orbit.radius * 0.9, 0.24, 8);
      else if (e.key === '-' || e.key === '_') orbit.radius = clamp(orbit.radius * 1.1, 0.24, 8);
      else used = false;
      if (used) { e.preventDefault(); previewTween = null; markPreviewDirty(); }
    });
  }

  /* ------------------------------- DOM 与样式 ------------------------------- */
  var modalOpen = false, booted = false, bootTimer = 0, bootAttempts = 0, disposed = false;
  var saveTimer = 0, poseSaveTimer = 0;
  var modalEl = null, entrySectionEl = null, entryBtnEl = null;
  var cleanupFns = [];
  var currentTab = 'appearance';

  var ui = {
    sliders: {}, poseSliders: {}, selects: {}, colors: {}, checks: {},
    tabs: {}, panels: {}, outfitCards: {}, posePresetBtns: [],
    storageDot: null, storageText: null,
    outfitLabel: null, importStatus: null, exportPreview: null,
    saveDetail: null, partStatus: null, previewBallCheck: null, compatInfo: null
  };

  function on(target, type, fn, opts) {
    if (!target || !target.addEventListener) return;
    target.addEventListener(type, fn, opts);
    cleanupFns.push(function () {
      try { target.removeEventListener(type, fn, opts); } catch (e) {}
    });
  }

  function h(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
        var v = attrs[k];
        if (v === undefined || v === null) continue;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k === 'style') {
          if (typeof v === 'string') node.style.cssText = v;
          else for (var sk in v) node.style[sk] = v[sk];
        } else if (k === 'htmlFor') node.htmlFor = v;
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
        else if ((k in node) && k !== 'list' && k.slice(0, 5) !== 'aria-' && k.slice(0, 5) !== 'data-') {
          try { node[k] = v; } catch (e) { node.setAttribute(k, String(v)); }
        } else node.setAttribute(k, String(v));
      }
    }
    if (children) {
      (Array.isArray(children) ? children : [children]).forEach(function (c) {
        if (c === null || c === undefined) return;
        node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      });
    }
    return node;
  }

  function injectStyles() {
    if (document.getElementById('jxyzCustomStyles')) return;
    var css = [
      '#jxyzCustomEntry .jx-entry-btn{width:100%;padding:11px 14px;border-radius:12px;background:linear-gradient(135deg,#779889,#396b60);color:#fff;font-weight:700;font-size:14px;letter-spacing:.04em;box-shadow:0 6px 18px rgba(57,107,96,.26);display:flex;align-items:center;justify-content:center;gap:8px;transition:transform .15s,filter .15s}',
      '#jxyzCustomEntry .jx-entry-btn:hover{filter:brightness(1.06);transform:translateY(-1px)}',
      '#jxyzCustomEntry .jx-entry-btn:focus-visible{outline:2px solid #396b60;outline-offset:2px}',
      '#jxyzCustomModal{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;box-sizing:border-box;margin:0;border:0;background:transparent;display:flex;align-items:center;justify-content:center;padding:14px;font:14px/1.5 "Microsoft YaHei UI","Microsoft YaHei","PingFang SC",sans-serif;color:#183a30;user-select:none;-webkit-user-select:none}',
      '#jxyzCustomModal:not([open]){display:none!important}',
      '#jxyzCustomModal::backdrop{background:rgba(8,32,58,.38);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px)}',
      '#jxPreviewCanvas{display:block;width:100%;height:100%;position:absolute;inset:0}',
      '#jxPreviewCanvas:focus-visible{outline:2px solid #396b60!important;outline-offset:-2px}',
      '#jxyzCustomModal .jx-modal-card{position:relative;z-index:1;zoom:var(--campus-ui-scale,1);width:min(1200px,calc((100vw - 28px) / var(--campus-ui-scale,1)));height:min(860px,calc((100dvh - 28px) / var(--campus-ui-scale,1)));background:rgba(248,250,244,.985);border:1px solid rgba(57,107,96,.24);border-radius:22px;box-shadow:0 30px 90px rgba(4,32,66,.38);display:flex;flex-direction:column;overflow:hidden}',
      '.jx-topbar{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:11px 16px;background:linear-gradient(135deg,#e6f5ff,#fff);border-bottom:1px solid rgba(57,107,96,.16)}',
      '.jx-topbar h2{margin:2px 0 0;font-size:21px;line-height:1.2;color:#183a30;letter-spacing:.06em}',
      '.jx-top-actions{display:flex;align-items:center;gap:7px;flex-wrap:wrap}',
      '.jx-btn{min-height:34px;padding:7px 12px;border-radius:10px;font-size:12.5px;font-weight:600;color:#2e6256;background:#e6efe8;border:1px solid rgba(57,107,96,.22);cursor:pointer;white-space:nowrap;transition:background .15s,color .15s,transform .12s}',
      '.jx-btn:hover{background:#d9efff;color:#173d34}.jx-btn:active{transform:scale(.98)}',
      '.jx-btn.primary{background:linear-gradient(135deg,#779889,#396b60);color:#fff;border-color:transparent;box-shadow:0 4px 12px rgba(57,107,96,.24)}.jx-btn.primary:hover{background:#396b60;color:#fff}',
      '.jx-btn.ghost{background:transparent;color:#4f685e;border-color:transparent}.jx-btn.ghost:hover{background:#e6f4ff;color:#2e6256}',
      '.jx-btn.close{background:#173d34;color:#fff;border-color:transparent}.jx-btn.close:hover{background:#08304d}',
      '.jx-btn:focus-visible,.jx-view-bar button:focus-visible,.jx-mini-btn:focus-visible,.jx-preset-card:focus-visible,.jx-pose-preset:focus-visible{outline:2px solid #396b60;outline-offset:2px}',
      '.jx-body{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:minmax(290px,43%) minmax(0,1fr)}',
      '.jx-preview-pane{border-right:1px solid rgba(57,107,96,.14);display:flex;flex-direction:column;min-height:0;padding:10px 12px;background:linear-gradient(180deg,#f2f8fe,#e8f3fc)}',
      '.jx-preview-meta{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;color:#3c6757;padding:0 2px 8px;flex-wrap:wrap}',
      '.jx-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#22c55e;margin-right:6px;vertical-align:middle;box-shadow:0 0 0 3px rgba(34,197,94,.14)}.jx-dot.warn{background:#f59e0b;box-shadow:0 0 0 3px rgba(245,158,11,.16)}.jx-dot.err{background:#ef4444;box-shadow:0 0 0 3px rgba(239,68,68,.16)}',
      '#jxPreviewHost{flex:1 1 auto;min-height:200px;position:relative;border-radius:16px;overflow:hidden;background:radial-gradient(circle at 50% 32%,#fff 0%,#eff4eb 55%,#d7e6db 100%);box-shadow:inset 0 0 0 1px rgba(57,107,96,.14)}',
      '.jx-preview-note{display:none;position:absolute;left:12px;right:12px;top:12px;z-index:3;padding:9px 12px;border-radius:10px;background:rgba(255,247,237,.96);border:1px solid rgba(234,88,12,.35);color:#9a3412;font-size:12px;pointer-events:none}',
      '.jx-orbit-hint{position:absolute;left:10px;bottom:10px;z-index:2;padding:4px 9px;border-radius:9px;background:rgba(255,255,255,.8);color:#4f685e;font-size:11px;pointer-events:none;border:1px solid rgba(57,107,96,.12)}',
      '.jx-view-bar{flex:0 0 auto;display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}',
      '.jx-view-bar button{flex:1 0 auto;min-height:31px;padding:5px 8px;border-radius:9px;background:#fff;border:1px solid rgba(57,107,96,.2);color:#2e6256;font-size:12px;font-weight:600;cursor:pointer}',
      '.jx-view-bar button:hover{background:#daeae0}.jx-view-bar button.jx-zoom{flex:0 0 36px;font-size:15px}',
      '.jx-controls-pane{display:flex;flex-direction:column;min-height:0;background:#fbfdff}',
      '.jx-tabs{flex:0 0 auto;display:flex;gap:6px;padding:10px 14px 8px;background:#f1f5ee;border-bottom:1px solid rgba(57,107,96,.1)}',
      '.jx-tab-btn{flex:1;height:36px;border-radius:10px;background:#e7efe6;color:#35597a;font-size:13px;font-weight:700;cursor:pointer;border:1px solid rgba(57,107,96,.08)}',
      '.jx-tab-btn.on{background:linear-gradient(135deg,#779889,#396b60);color:#fff;box-shadow:0 4px 12px rgba(57,107,96,.2)}',
      '.jx-tab-btn:focus-visible{outline:2px solid #2e6256;outline-offset:2px}',
      '.jx-tab-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:4px 16px 20px;scrollbar-width:thin;scrollbar-color:#7dd3fc transparent}',
      '.jx-panel[hidden]{display:none!important}',
      '.jx-sec{padding:12px 0;border-bottom:1px solid rgba(57,107,96,.12)}.jx-sec:last-child{border-bottom:0}',
      '.jx-sec-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:9px;flex-wrap:wrap}',
      '.jx-sec-head h3{margin:0;font-size:13.5px;color:#2b5447;font-weight:700;letter-spacing:.03em}',
      '.jx-mini-btn{padding:3px 9px;border-radius:7px;background:#e6efe8;color:#2e6256;font-size:11.5px;font-weight:600;cursor:pointer;border:1px solid rgba(57,107,96,.18)}.jx-mini-btn:hover{background:#d7efff}',
      '.jx-slider-row{margin:9px 0 10px}',
      '.jx-row-label{display:flex;align-items:center;justify-content:space-between;gap:8px;color:#2b5447;font-size:12.5px;margin-bottom:3px;cursor:pointer}',
      '.jx-row-label b{color:#396b60;font:600 12px/1.3 Consolas,"Microsoft YaHei",monospace;min-width:42px;text-align:right}',
      '#jxyzCustomModal input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:5px;border-radius:4px;margin:7px 0 4px;outline:none;background:linear-gradient(90deg,#648d7d 0 var(--p,50%),rgba(57,107,96,.17) var(--p,50%));cursor:pointer}',
      '#jxyzCustomModal input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:15px;height:15px;border-radius:50%;background:#fff;border:2px solid #396b60;box-shadow:0 2px 6px rgba(57,107,96,.3)}',
      '#jxyzCustomModal input[type=range]::-moz-range-thumb{width:14px;height:14px;border-radius:50%;background:#fff;border:2px solid #396b60}',
      '#jxyzCustomModal input[type=range]:focus-visible{outline:2px solid rgba(57,107,96,.45);outline-offset:3px}',
      '.jx-select-row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:9px 0}',
      '.jx-select-row label{color:#2b5447;font-size:12.5px;font-weight:600;white-space:nowrap}',
      '.jx-select-row select{flex:1;max-width:290px;min-height:34px;padding:5px 9px;border-radius:9px;border:1px solid rgba(57,107,96,.24);background:#fff;color:#0f2942;font-size:12.5px;outline:none}',
      '.jx-select-row select:focus-visible{border-color:#396b60;box-shadow:0 0 0 2px rgba(57,107,96,.18)}',
      '.jx-color-row{margin:9px 0}',
      '.jx-color-line{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.jx-color-line input[type=color]{width:38px;height:32px;padding:2px;border-radius:8px;border:1px solid rgba(57,107,96,.25);background:#fff;cursor:pointer}',
      '.jx-hex{font:600 12px Consolas,monospace;color:#35607f;background:#eef7ff;padding:3px 7px;border-radius:6px}',
      '.jx-swatch{width:24px;height:24px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px rgba(2,70,120,.24);cursor:pointer;padding:0}.jx-swatch:hover{transform:scale(1.12)}',
      '.jx-swatch.on{box-shadow:0 0 0 2px #396b60}',
      '.jx-switch-row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:10px 0;flex-wrap:wrap}',
      '.jx-switch-row .rt-switch{flex:1;min-width:150px;display:flex;align-items:center;justify-content:space-between;gap:10px;color:#2b5447;font-size:12.5px;cursor:pointer}',
      '.jx-switch-row .rt-switch input{position:absolute;opacity:0;pointer-events:none;width:1px;height:1px}',
      '.jx-switch-row .rt-switch i{flex:0 0 auto;width:34px;height:19px;border-radius:11px;background:#cbd5e1;position:relative;transition:background .15s}',
      '.jx-switch-row .rt-switch i:after{content:"";position:absolute;top:2px;left:2px;width:15px;height:15px;border-radius:50%;background:#fff;transition:transform .15s;box-shadow:0 1px 3px rgba(0,0,0,.2)}',
      '.jx-switch-row .rt-switch input:checked+i{background:#648d7d}.jx-switch-row .rt-switch input:checked+i:after{transform:translateX(15px)}',
      '.jx-switch-row .rt-switch input:focus-visible+i{outline:2px solid #396b60;outline-offset:2px}',
      '.jx-outfit-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:6px 0 8px}',
      '.jx-preset-card{padding:10px 8px;border-radius:12px;background:#edf3eb;border:1px solid rgba(57,107,96,.2);color:#173d34;text-align:left;cursor:pointer;transition:border-color .15s,background .15s}',
      '.jx-preset-card:hover{border-color:#779889;background:#daeae0}',
      '.jx-preset-card.on{border-color:#396b60;background:linear-gradient(160deg,#daeae0,#fff);box-shadow:0 0 0 1px #396b60 inset}',
      '.jx-preset-card b{display:block;font-size:13px;margin-bottom:6px}',
      '.jx-preset-card small{display:block;font-size:10.5px;color:#547469;line-height:1.4;margin-top:5px}',
      '.jx-dots{display:flex;gap:5px}.jx-dots i{width:14px;height:14px;border-radius:50%;border:1px solid rgba(0,40,80,.15);display:block}',
      '.jx-note-box{padding:9px 11px;border-radius:10px;background:#eef7ff;color:#3c6757;font-size:12px;line-height:1.6;border:1px solid rgba(57,107,96,.12);margin:8px 0}',
      '.jx-pose-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:6px 0}',
      '.jx-pose-preset{min-height:34px;padding:6px 8px;border-radius:9px;background:#edf3eb;border:1px solid rgba(57,107,96,.2);color:#2e6256;font-size:12.5px;font-weight:600;cursor:pointer}',
      '.jx-pose-preset:hover{background:#daeae0}.jx-pose-preset.on{background:#396b60;color:#fff;border-color:#396b60}',
      '.jx-pose-tools{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0}',
      '.jx-pose-tools .jx-btn{flex:1;min-width:110px}',
      '.jx-quick-jump{display:flex;gap:7px;margin:10px 0 2px;flex-wrap:wrap}',
      '.jx-quick-jump .jx-btn{flex:1;min-width:100px;font-size:12px}',
      '.jx-info-card{padding:10px 12px;border-radius:11px;background:#f2f9ff;border:1px solid rgba(57,107,96,.16);color:#35597a;font-size:12px;line-height:1.65;margin:8px 0;word-break:break-word}',
      '.jx-file-input{width:100%;padding:8px;border-radius:10px;border:1px dashed rgba(57,107,96,.4);background:#f4faff;color:#2b5447;font-size:12.5px;margin:6px 0}',
      '.jx-file-input:focus-visible{outline:2px solid #396b60;outline-offset:2px}',
      '.jx-textarea{width:100%;box-sizing:border-box;padding:9px;border-radius:10px;border:1px solid rgba(57,107,96,.25);background:#fff;color:#0f2942;font:12px/1.5 Consolas,"Microsoft YaHei",monospace;resize:vertical;user-select:text;-webkit-user-select:text;margin:6px 0}',
      '.jx-textarea:focus-visible{outline:2px solid rgba(57,107,96,.45);outline-offset:1px}',
      '.jx-details{margin-top:8px}.jx-details summary{cursor:pointer;color:#2e6256;font-size:12.5px;font-weight:600;padding:4px 0}',
      '.jx-status-box{margin-top:9px;padding:9px 11px;border-radius:10px;background:#eef7ff;border:1px solid rgba(57,107,96,.18);color:#35597a;font-size:12px;line-height:1.55;display:none;white-space:pre-wrap;user-select:text;-webkit-user-select:none}',
      '.jx-status-box.show{display:block}.jx-status-box.ok{background:#ecfdf5;border-color:rgba(16,185,129,.35);color:#065f46}.jx-status-box.err{background:#fef2f2;border-color:rgba(239,68,68,.35);color:#991b1b}.jx-status-box.info{background:#eef7ff;border-color:rgba(57,107,96,.25);color:#2b5447}',
      '.jx-footbar{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:8px 16px;background:#edf3eb;border-top:1px solid rgba(57,107,96,.14);color:#3c6757;font-size:11.5px}',
      '.jx-footer-hint{color:#2e6256;font-weight:600}',
      '@media(max-width:860px){',
      '#jxyzCustomModal{padding:5px}',
      '#jxyzCustomModal .jx-modal-card{width:calc((100vw - 10px) / var(--campus-ui-scale,1));height:calc((100dvh - 10px) / var(--campus-ui-scale,1));border-radius:16px}',
      '.jx-topbar{padding:8px 10px;gap:6px}.jx-topbar h2{font-size:17px}',
      '.jx-top-actions{gap:5px}.jx-top-actions .jx-btn{padding:5px 8px;min-height:31px;font-size:11.5px}',
      '.jx-body{grid-template-columns:1fr;grid-template-rows:auto minmax(0,1fr)}',
      '.jx-preview-pane{border-right:0;border-bottom:1px solid rgba(57,107,96,.14);padding:6px 9px;display:block}',
      '.jx-preview-meta{padding-bottom:4px;font-size:10.5px}',
      '#jxPreviewHost{height:clamp(165px,26vh,250px);min-height:150px;flex:none}',
      '.jx-view-bar{flex-wrap:nowrap;overflow-x:auto;padding-bottom:2px}.jx-view-bar button{flex:0 0 auto;padding:4px 9px;min-height:28px;font-size:11.5px}',
      '.jx-tabs{padding:6px 8px 5px;gap:5px}.jx-tab-btn{height:32px;font-size:12px}',
      '.jx-tab-scroll{padding:2px 11px 14px}',
      '.jx-outfit-grid{grid-template-columns:1fr}.jx-preset-card{display:flex;align-items:center;justify-content:space-between;padding:8px 10px}.jx-preset-card b{margin:0}.jx-preset-card small{display:none}',
      '.jx-pose-grid{grid-template-columns:repeat(2,minmax(0,1fr))}',
      '.jx-select-row select{max-width:64%;font-size:12px}',
      '.jx-footbar{padding:6px 10px;font-size:10.5px}',
      '}',
      '@media(max-height:510px) and (min-width:560px){.jx-body{grid-template-columns:minmax(220px,42%) minmax(0,1fr);grid-template-rows:minmax(0,1fr)}.jx-preview-pane{display:flex}.jx-view-bar{overflow-x:auto;flex-wrap:nowrap}#jxPreviewHost{height:auto;min-height:0;flex:1 1 auto}}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'jxyzCustomStyles';
    st.textContent = css;
    document.head.appendChild(st);
    cleanupFns.push(function () { if (st.parentNode) st.parentNode.removeChild(st); });
  }

  function makeSection(titleText, rightNode) {
    var sec = h('section', { class: 'jx-sec' });
    var head = h('div', { class: 'jx-sec-head' }, [h('h3', { text: titleText })]);
    if (rightNode) head.appendChild(rightNode);
    sec.appendChild(head);
    return sec;
  }

  function fillRangeCss(el) {
    var min = parseFloat(el.min) || 0, max = parseFloat(el.max) || 1, val = parseFloat(el.value);
    var pct = max > min ? clamp((val - min) / (max - min), 0, 1) * 100 : 50;
    el.style.setProperty('--p', pct.toFixed(1) + '%');
  }

  function addSlider(parent, key, schema, isPose) {
    var outId = 'jxVal_' + (isPose ? 'p_' : 'a_') + key;
    var inId = 'jxIn_' + (isPose ? 'p_' : 'a_') + key;
    var valOut = h('b', { id: outId, text: '' });
    var input = h('input', { type: 'range', id: inId, min: schema.min, max: schema.max, step: schema.step, 'aria-label': schema.label });
    var row = h('div', { class: 'jx-slider-row' }, [
      h('label', { class: 'jx-row-label', htmlFor: inId }, [h('span', { text: schema.label }), valOut]),
      input
    ]);
    parent.appendChild(row);
    var handler = function () {
      if (isPose) {
        var v = Math.round(parseFloat(input.value));
        if (!isFinite(v)) return;
        var patch = {}; patch[key] = v;
        setPosePatch(patch, true);
      } else {
        var av = parseFloat(input.value);
        if (!isFinite(av)) return;
        var ap = {}; ap[key] = av;
        setAppearancePatch(ap, { save: true });
      }
    };
    input.addEventListener('input', handler);
    input.addEventListener('change', handler);
    if (isPose) ui.poseSliders[key] = { el: input, out: valOut, schema: schema };
    else ui.sliders[key] = { el: input, out: valOut, schema: schema };
  }

  function addSelectRow(parent, key, labelText, list, noteText) {
    var id = 'jxSel_' + key;
    var sel = h('select', { id: id, 'aria-label': labelText });
    list.forEach(function (o) { sel.appendChild(h('option', { value: o.id, text: o.label })); });
    var row = h('div', { class: 'jx-select-row' }, [h('label', { htmlFor: id, text: labelText }), sel]);
    parent.appendChild(row);
    sel.addEventListener('change', function () {
      var patch = {}; patch[key] = sel.value;
      setAppearancePatch(patch, { save: true });
    });
    ui.selects[key] = sel;
    if (noteText) parent.appendChild(h('p', { class: 'rt-note', text: noteText, style: 'color:#547469;font-size:11px;margin:2px 0 6px' }));
  }

  function addColorRow(parent, key, labelText, swatches) {
    var id = 'jxCol_' + key;
    var hexCode = h('code', { class: 'jx-hex', text: '' });
    var colorInput = h('input', { type: 'color', id: id, 'aria-label': labelText });
    var line = h('div', { class: 'jx-color-line' }, [colorInput, hexCode]);
    var swatchEls = [];
    (swatches || []).forEach(function (hex) {
      var norm = hex.toUpperCase();
      var b = h('button', { type: 'button', class: 'jx-swatch', title: labelText + ' ' + norm, 'aria-label': labelText + ' ' + norm, style: { background: hex } });
      b.addEventListener('click', function () {
        var patch = {}; patch[key] = norm;
        setAppearancePatch(patch, { save: true });
      });
      swatchEls.push({ el: b, hex: norm });
      line.appendChild(b);
    });
    parent.appendChild(h('div', { class: 'jx-color-row' }, [
      h('div', { class: 'jx-row-label', style: 'cursor:default' }, [h('label', { htmlFor: id, text: labelText, style: 'cursor:pointer' }), h('span', { text: '' })]),
      line
    ]));
    colorInput.addEventListener('input', function () {
      var patch = {}; patch[key] = colorInput.value;
      setAppearancePatch(patch, { save: true });
    });
    ui.colors[key] = { el: colorInput, hexEl: hexCode, swatches: swatchEls };
  }

  function addSwitchRow(parent, key, labelText, quickView, quickLabel) {
    var id = 'jxChk_' + key;
    var input = h('input', { type: 'checkbox', id: id });
    var lbl = h('label', { class: 'rt-switch' }, [h('span', { text: labelText }), input, h('i', { 'aria-hidden': 'true' })]);
    var extra = quickView ? h('button', { type: 'button', class: 'jx-mini-btn', text: quickLabel || '查看', 'data-jx-view': quickView }) : null;
    parent.appendChild(h('div', { class: 'jx-switch-row' }, extra ? [lbl, extra] : [lbl]));
    input.addEventListener('change', function () {
      var patch = {}; patch[key] = !!input.checked;
      setAppearancePatch(patch, { save: true });
    });
    ui.checks[key] = input;
  }

  function buildAppearancePanel(panel) {
    addSelectRow(panel, 'profile', '校服角色', PROFILES);
    var jump = h('div', { class: 'jx-quick-jump' }, [
      h('button', { type: 'button', class: 'jx-btn', text: '脸部编辑 · 特写拉近', 'data-jx-focus': 'face' }),
      h('button', { type: 'button', class: 'jx-btn', text: '发型 · 头肩查看', 'data-jx-focus': 'hair' }),
      h('button', { type: 'button', class: 'jx-btn', text: '体态 · 全身查看', 'data-jx-focus': 'body' })
    ]);
    panel.appendChild(jump);

    var faceSec = h('section', { class: 'jx-sec', id: 'jxSec-face' });
    faceSec.appendChild(h('div', { class: 'jx-sec-head' }, [h('h3', { text: '脸部轮廓与五官' })]));
    ['faceWidth', 'jawWidth', 'faceFullness', 'noseBridge', 'noseTip', 'eyeSpacing', 'browTilt'].forEach(function (k) {
      addSlider(faceSec, k, NUM_SCHEMA[k], false);
    });
    addColorRow(faceSec, 'skinColor', '肤色', ['#F6CBB2', '#EFBD9D', '#E2A985', '#C98C68', '#A96F52']);
    panel.appendChild(faceSec);

    var hairSec = h('section', { class: 'jx-sec', id: 'jxSec-hair' });
    hairSec.appendChild(h('div', { class: 'jx-sec-head' }, [h('h3', { text: '发型与发色' })]));
    addSelectRow(hairSec, 'hairStyle', '发型选择', HAIR_STYLES);
    addColorRow(hairSec, 'hairColor', '发色', ['#191927', '#2D2523', '#3A2A24', '#6B4230', '#9C7A52', '#B9BEC8']);
    panel.appendChild(hairSec);

    var bodySec = h('section', { class: 'jx-sec', id: 'jxSec-body' });
    bodySec.appendChild(h('div', { class: 'jx-sec-head' }, [h('h3', { text: '体态比例' })]));
    ['shoulder', 'torsoDepth', 'limb'].forEach(function (k) { addSlider(bodySec, k, NUM_SCHEMA[k], false); });
    bodySec.appendChild(h('p', { class: 'rt-note', text: '调整肩、躯干和四肢的外观比例。', style: 'color:#547469;font-size:11px' }));
    panel.appendChild(bodySec);

    ui.partStatus = h('div', { class: 'jx-info-card' });
    panel.appendChild(ui.partStatus);
  }

  function buildClothingPanel(panel) {
    var secPreset = makeSection('完整穿搭预设（可一键套用再混搭）');
    var grid = h('div', { class: 'jx-outfit-grid' });
    var descs = { campus: '原春秋运动校服 · 校名贴图', sport: '短袖球衣 + 短裤长袜 + 高帮鞋', casual: '连帽卫衣 + 工装裤 + 帆布鞋' };
    Object.keys(OUTFIT_PRESETS).forEach(function (id) {
      var p = OUTFIT_PRESETS[id];
      var dots = h('span', { class: 'jx-dots' }, p.colors.map(function (c) { return h('i', { style: { background: c } }); }));
      var card = h('button', { type: 'button', class: 'jx-preset-card', 'data-jx-outfit': id }, [
        h('b', { text: p.label }), dots, h('small', { text: descs[id] || '' })
      ]);
      card.addEventListener('click', function () { applyOutfitPreset(id); });
      grid.appendChild(card);
      ui.outfitCards[id] = card;
    });
    secPreset.appendChild(grid);
    ui.outfitLabel = h('p', { text: '', style: 'color:#2e6256;font-size:12px;font-weight:600;margin:4px 0' });
    secPreset.appendChild(ui.outfitLabel);
    panel.appendChild(secPreset);

    var secItems = makeSection('单品选择（自由混搭）');
    addSelectRow(secItems, 'top', '上衣', TOP_STYLES);
    addSelectRow(secItems, 'bottom', '下装', BOTTOM_STYLES);
    addSelectRow(secItems, 'shoes', '鞋子', SHOE_STYLES);
    panel.appendChild(secItems);

    var secColors = makeSection('单品独立配色');
    addColorRow(secColors, 'topColor', '上衣主色', ['#CE2038', '#172339', '#365873', '#F4F6F8', '#829087', '#C6BCAC']);
    addColorRow(secColors, 'bottomColor', '下装色', ['#172339', '#20242C', '#424850', '#5B6470', '#A48F6B', '#252C3B']);
    addColorRow(secColors, 'shoeColor', '鞋色', ['#E9EFF4', '#E4E6E4', '#232830', '#8A3C42', '#415E77', '#D8CDBD']);
    secColors.appendChild(h('p', { class: 'rt-note', text: '校服上衣主色作用于原红色衣片与立领（藏青拼接和白条纹保留）；裤色只作用于裤身，鞋色只作用于鞋面。', style: 'color:#547469;font-size:11px;line-height:1.6' }));
    panel.appendChild(secColors);

    var secAcc = makeSection('配饰选择与开关');
    addSwitchRow(secAcc, 'glassesOn', '佩戴眼镜', 'face', '脸部特写');
    addSelectRow(secAcc, 'glassesStyle', '眼镜款式', GLASSES_STYLES);
    addSwitchRow(secAcc, 'backpackOn', '背双肩书包', 'back', '背面查看');
    addSelectRow(secAcc, 'backpackStyle', '书包款式', PACK_STYLES);
    panel.appendChild(secAcc);
  }

  function getGroupPoseKeys(g) {
    if (g.keys) return g.keys.slice();
    return SIDE_POSE_DEFS.filter(function (d) {
      var isLeg = d.suffix === 'Hip' || d.suffix === 'Knee' || d.suffix === 'Ankle';
      return !!g.leg === isLeg;
    }).map(function (d) { return g.side + d.suffix; });
  }

  function buildPosePanel(panel) {
    panel.appendChild(h('div', { class: 'jx-note-box', text: '姿势仅在预览中生效。左右以角色自身为准，肩外展正值向外抬臂。' }));

    var secPre = makeSection('静态姿势预设');
    var grid = h('div', { class: 'jx-pose-grid' });
    ['stand', 'akimbo', 'wave', 'ball', 'sit'].forEach(function (id) {
      var b = h('button', { type: 'button', class: 'jx-pose-preset', text: POSE_PRESETS[id].label, 'data-jx-pose-preset': id });
      b.addEventListener('click', function () { applyPosePreset(id); });
      grid.appendChild(b);
      ui.posePresetBtns.push({ el: b, id: id });
    });
    secPre.appendChild(grid);
    var tools = h('div', { class: 'jx-pose-tools' }, [
      h('button', { type: 'button', class: 'jx-btn', id: 'jxMirrorBtn', text: '左右镜像' }),
      h('button', { type: 'button', class: 'jx-btn', id: 'jxResetPoseBtn', text: '全身复位' })
    ]);
    secPre.appendChild(tools);
    var ballChk = h('input', { type: 'checkbox', id: 'jxPreviewBallCheck' });
    secPre.appendChild(h('div', { class: 'jx-switch-row' }, [
      h('label', { class: 'rt-switch', style: 'flex:1' }, [h('span', { text: '在预览中显示篮球道具' }), ballChk, h('i', { 'aria-hidden': 'true' })])
    ]));
    ballChk.addEventListener('change', function () {
      state.previewBallOn = !!ballChk.checked;
      updatePreviewProps(state.pose);
      markPreviewDirty();
    });
    ui.previewBallCheck = ballChk;
    panel.appendChild(secPre);

    POSE_GROUPS.forEach(function (g) {
      var resetBtn = h('button', { type: 'button', class: 'jx-mini-btn', text: '复位本关节', 'data-jx-reset-group': g.id });
      resetBtn.addEventListener('click', function () {
        var patch = {};
        getGroupPoseKeys(g).forEach(function (k) { patch[k] = 0; });
        setPosePatch(patch, true);
      });
      var sec = makeSection(g.title, resetBtn);
      getGroupPoseKeys(g).forEach(function (k) {
        var def = null;
        if (g.side) {
          var suf = k.slice(1);
          def = SIDE_POSE_DEFS.find(function (d) { return d.suffix === suf; });
          addSlider(sec, k, { label: g.sideName + def.label.replace(/^[肩肘髋膝手]/, function (m) { return m; }), min: def.min, max: def.max, step: 1, fmt: 'deg' }, true);
        } else {
          var gf = POSE_GLOBALS.find(function (d) { return d.key === k; });
          addSlider(sec, k, { label: gf.label, min: gf.min, max: gf.max, step: 1, fmt: 'deg' }, true);
        }
      });
      panel.appendChild(sec);
    });
  }

  function buildConfigPanel(panel) {
    var secSave = makeSection('本地保存状态');
    ui.saveDetail = h('div', { class: 'jx-info-card' });
    secSave.appendChild(ui.saveDetail);
    var saveBtn = h('button', { type: 'button', class: 'jx-btn', id: 'jxSaveNowBtn', text: '保存当前配置' });
    saveBtn.addEventListener('click', function () {
      saveConfiguration();
      showImportStatus(storage.available ? 'ok' : 'info', storage.available ? '已保存当前外观和预览姿势。' : '本地存储不可写，配置仍可通过 JSON 导出。');
    });
    secSave.appendChild(saveBtn);
    panel.appendChild(secSave);

    var secExp = makeSection('导出人物配置');
    var expBtn = h('button', { type: 'button', class: 'jx-btn primary', id: 'jxExportBtn', text: '导出人物配置 JSON' });
    expBtn.addEventListener('click', exportConfigFile);
    secExp.appendChild(h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:4px' }, [
      expBtn,
      h('button', { type: 'button', class: 'jx-btn', id: 'jxRefreshJsonBtn', text: '刷新下方 JSON 预览' })
    ]));
    var ta = h('textarea', { class: 'jx-textarea', id: 'jxExportPreview', readonly: true, rows: 7, spellcheck: false, 'aria-label': '当前人物配置 JSON 预览' });
    ui.exportPreview = ta;
    var copyBtn = h('button', { type: 'button', class: 'jx-btn', text: '复制配置 JSON' });
    copyBtn.addEventListener('click', function () {
      ta.value = JSON.stringify(buildExportPayload(), null, 2);
      copyTextSafe(ta.value, function (ok) {
        showImportStatus(ok ? 'ok' : 'info', ok ? '已复制配置 JSON 到剪贴板。' : '浏览器未允许自动复制，请在文本框中手动全选复制（已刷新为最新配置）。');
      });
    });
    var det = h('details', { class: 'jx-details' }, [
      h('summary', { text: '查看 / 复制当前 JSON（appearance 外观与 pose 摆姿分开保存）' }),
      ta, copyBtn
    ]);
    det.addEventListener('toggle', function () { if (det.open) ta.value = JSON.stringify(buildExportPayload(), null, 2); });
    secExp.appendChild(det);
    var refreshBtn = secExp.querySelector('#jxRefreshJsonBtn');
    refreshBtn.addEventListener('click', function () {
      ta.value = JSON.stringify(buildExportPayload(), null, 2);
      showImportStatus('info', '已刷新为当前内存中的最新外观与预览姿势。');
    });
    panel.appendChild(secExp);

    var secImp = makeSection('导入 JSON 配置');
    var fileInput = h('input', { type: 'file', id: 'jxImportFile', class: 'jx-file-input', accept: '.json,application/json', 'aria-label': '选择 JSON 人物配置文件' });
    fileInput.addEventListener('change', handleImportFile);
    secImp.appendChild(h('label', { htmlFor: 'jxImportFile', text: '选择本地 JSON 文件：', style: 'color:#2b5447;font-size:12.5px;font-weight:600;display:block;margin-top:4px' }));
    secImp.appendChild(fileInput);
    var pasteTa = h('textarea', { class: 'jx-textarea', id: 'jxImportText', rows: 4, spellcheck: false, placeholder: '也可粘贴 JSON 配置文本后点击「导入文本 JSON」…', 'aria-label': '粘贴 JSON 配置文本' });
    secImp.appendChild(pasteTa);
    var impBtn = h('button', { type: 'button', class: 'jx-btn primary', id: 'jxImportTextBtn', text: '导入文本 JSON' });
    impBtn.addEventListener('click', function () { importJsonText(pasteTa.value, '文本输入'); });
    secImp.appendChild(impBtn);
    ui.importStatus = h('div', { class: 'jx-status-box', id: 'jxImportStatus', role: 'status', 'aria-live': 'polite' });
    secImp.appendChild(ui.importStatus);
    secImp.appendChild(h('p', { class: 'rt-note', text: '导入先完整解析与校验再一次性应用：只接受已定义字段和部件 ID，缺字段以默认值补齐；解析或结构无效时当前人物完全不变。pose 仅载入预览。', style: 'color:#547469;font-size:11px;line-height:1.6' }));
    panel.appendChild(secImp);

    var secCompat = makeSection('操作与部件兼容状态');
    ui.compatInfo = h('div', { class: 'jx-info-card' });
    secCompat.appendChild(ui.compatInfo);
    panel.appendChild(secCompat);
  }

  function refreshStorageUI() {
    var message = storage.available ? '本地保存可用' : '本地保存不可用';
    if (ui.storageDot) ui.storageDot.classList.toggle('warn', !storage.available);
    if (ui.storageText) ui.storageText.textContent = message;
    if (ui.saveDetail) {
      ui.saveDetail.textContent = storage.available
        ? (storage.lastSavedAt ? '上次保存 ' + new Date(storage.lastSavedAt).toLocaleTimeString('zh-CN') : '外观和预览姿势会分别保存到此浏览器。')
        : '可继续编辑并导出 JSON。' + (storage.lastError ? '（' + storage.lastError + '）' : '');
    }
  }

  function saveAppearanceNow() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    var ok = writeStorage(LS_APPEARANCE, JSON.stringify({ version: VERSION, appearance: state.appearance }));
    refreshStorageUI();
    return ok;
  }

  function savePoseNow() {
    clearTimeout(poseSaveTimer);
    poseSaveTimer = 0;
    var ok = writeStorage(LS_POSE, JSON.stringify({ version: VERSION, pose: state.pose }));
    refreshStorageUI();
    return ok;
  }

  function saveConfiguration() {
    var appearanceSaved = saveAppearanceNow();
    var poseSaved = savePoseNow();
    storage.available = appearanceSaved && poseSaved;
    refreshStorageUI();
  }

  function restoreConfiguration() {
    probeStorage();
    [[LS_APPEARANCE, 'appearance', sanitizeAppearance], [LS_POSE, 'pose', sanitizePose]].forEach(function (entry) {
      var raw = readStorage(entry[0]);
      if (!raw) return;
      try {
        var parsed = JSON.parse(raw), key = entry[1];
        if (!isPlainObject(parsed)) throw new Error('无效的本地配置');
        state[key] = Object.prototype.hasOwnProperty.call(parsed, key)
          ? validateConfigPayload(parsed)[key]
          : entry[2](parsed);
      } catch (error) {
        capabilities.notes.push(entry[1] === 'pose' ? '原预览姿势无法读取，已使用站姿。' : '原外观配置无法读取，已使用原校服。');
      }
    });
    state.previewBallOn = poseMatches('ball');
  }

  function buildExportPayload() {
    return { format: CONFIG_FORMAT, version: VERSION, appearance: state.appearance, pose: state.pose };
  }

  function showImportStatus(kind, text) {
    if (!ui.importStatus) return;
    ui.importStatus.className = 'jx-status-box show ' + kind;
    ui.importStatus.textContent = text;
  }

  function exportConfigFile() {
    var blob = new Blob([JSON.stringify(buildExportPayload(), null, 2) + '\n'], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var link = h('a', { href: url, download: '介休一中-人物配置.json' });
    modalEl.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showImportStatus('ok', '已提交 JSON 文件下载。');
  }

  function copyTextSafe(text, done) {
    function selectText() {
      ui.exportPreview.focus();
      ui.exportPreview.select();
      var copied = false;
      try { copied = document.execCommand('copy'); } catch (error) {}
      done(copied);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, selectText);
    } else {
      selectText();
    }
  }

  var importSequence = 0;
  function importJsonText(text, source) {
    importSequence++;
    var config;
    try {
      config = validateConfigPayload(JSON.parse(text.replace(/^\uFEFF/, '')));
    } catch (error) {
      showImportStatus('err', '导入失败：' + error.message);
      return false;
    }
    if (config.hasAppearance) state.appearance = config.appearance;
    if (config.hasPose) {
      state.pose = config.pose;
      state.previewBallOn = poseMatches('ball');
    }
    flushUpdate();
    saveConfiguration();
    if (ui.exportPreview) ui.exportPreview.value = JSON.stringify(buildExportPayload(), null, 2);
    showImportStatus('ok', '已导入 ' + source + (storage.available ? '，配置已保存。' : '，本次编辑仍可使用。'));
    return true;
  }

  function handleImportFile(event) {
    var file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    var sequence = ++importSequence;
    file.text().then(function (text) {
      if (sequence === importSequence && modalOpen) importJsonText(text, file.name);
    }, function () {
      if (sequence === importSequence && modalOpen) showImportStatus('err', '无法读取 ' + file.name);
    });
  }

  function poseMatches(id) {
    var patch = POSE_PRESETS[id].patch;
    return ALL_POSE_KEYS.every(function (key) { return state.pose[key] === (patch[key] || 0); });
  }

  function refreshControls() {
    var app = state.appearance;
    function updateSliders(sliders, values) {
      Object.keys(sliders).forEach(function (k) {
        var s = sliders[k];
        if (+s.el.value !== values[k]) s.el.value = values[k];
        s.out.textContent = fmtNumVal(values[k], s.schema.fmt);
        fillRangeCss(s.el);
      });
    }
    updateSliders(ui.sliders, app);
    updateSliders(ui.poseSliders, state.pose);
    Object.keys(ui.selects).forEach(function (k) { ui.selects[k].value = app[k]; });
    Object.keys(ui.checks).forEach(function (k) { ui.checks[k].checked = app[k]; });
    Object.keys(ui.colors).forEach(function (k) {
      var field = ui.colors[k];
      if (field.el.value.toUpperCase() !== app[k]) field.el.value = app[k];
      field.hexEl.textContent = app[k];
      field.swatches.forEach(function (s) { s.el.classList.toggle('on', s.hex === app[k]); });
    });
    var outfit = '自由混搭';
    Object.keys(ui.outfitCards).forEach(function (id) {
      var patch = OUTFIT_PRESETS[id].patch;
      var selected = Object.keys(patch).every(function (k) { return app[k] === patch[k]; });
      ui.outfitCards[id].classList.toggle('on', selected);
      ui.outfitCards[id].setAttribute('aria-pressed', selected);
      if (selected) outfit = OUTFIT_PRESETS[id].label;
    });
    if (ui.outfitLabel) ui.outfitLabel.textContent = '当前穿搭 · ' + outfit;
    ui.posePresetBtns.forEach(function (item) {
      var selected = poseMatches(item.id);
      item.el.classList.toggle('on', selected);
      item.el.setAttribute('aria-pressed', selected);
    });
    if (ui.previewBallCheck) ui.previewBallCheck.checked = state.previewBallOn;
  }

  function refreshCompatibility() {
    var missing = capabilities.missing;
    var errors = (liveRig ? liveRig.buildErrors : []).concat(preview.rig ? preview.rig.buildErrors : []);
    var status = missing.length ? '此版本缺少这些可选部件：' + missing.join('、') : '已识别原角色的身体、头部和四肢。';
    status += capabilities.fpHandsLinked === 6 ? ' 第一人称篮球衣袖和手部已接入。' : ' 已接入 ' + capabilities.fpHandsLinked + '/6 个第一人称篮球部件。';
    if (ui.compatInfo) ui.compatInfo.textContent = [status].concat(capabilities.notes, errors).join(' ');
    if (ui.partStatus) {
      ui.partStatus.hidden = !missing.length && !errors.length;
      ui.partStatus.textContent = (missing.length ? '需匹配原模型的部件：' + missing.join('、') + '。' : '') + errors.join('；');
    }
  }

  var updateRaf = 0;
  function flushUpdate() {
    if (updateRaf) window.cancelAnimationFrame(updateRaf);
    updateRaf = 0;
    if (!liveRig) return;
    if (liveRig.lastApp !== state.appearance) {
      if (studentVariants.profile !== state.appearance.profile) studentVariants.chooseStudent(state.appearance.profile === 'girl');
      liveRig.update(state.appearance);
      if (typeof dirty !== 'undefined') dirty = true;
    }
    if (modalOpen) applyPreviewAppearanceAndPose();
    refreshControls();
    refreshCompatibility();
  }

  function scheduleUpdate() {
    if (!updateRaf) updateRaf = window.requestAnimationFrame(flushUpdate);
  }

  function setAppearancePatch(patch, options) {
    var next = sanitizeAppearance(Object.assign({}, state.appearance, patch));
    if (Object.keys(next).every(function (k) { return next[k] === state.appearance[k]; })) return;
    state.appearance = next;
    scheduleUpdate();
    if (options && options.save) {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveAppearanceNow, 200);
    }
  }

  function setPosePatch(patch, save) {
    state.pose = sanitizePose(Object.assign({}, state.pose, patch));
    scheduleUpdate();
    if (save) {
      clearTimeout(poseSaveTimer);
      poseSaveTimer = setTimeout(savePoseNow, 200);
    }
  }

  function applyOutfitPreset(id) { setAppearancePatch(OUTFIT_PRESETS[id].patch, { save: true }); }

  function applyPosePreset(id) {
    state.previewBallOn = !!POSE_PRESETS[id].ball;
    setPosePatch(Object.assign(defaultPose(), POSE_PRESETS[id].patch), true);
  }

  function randomizeAppearance() {
    var next = defaultAppearance(state.appearance.profile);
    function pick(items) { return items[Math.floor(Math.random() * items.length)]; }
    Object.assign(next, pick(Object.values(OUTFIT_PRESETS)).patch);
    Object.keys(NUM_SCHEMA).forEach(function (key) {
      var field = NUM_SCHEMA[key];
      var nearby = field.def + (Math.random() - 0.5) * (field.max - field.min) * 0.65;
      next[key] = round2(clamp(Math.round(nearby / field.step) * field.step, field.min, field.max));
    });
    next.hairStyle = pick(HAIR_STYLES).id;
    next.glassesStyle = pick(GLASSES_STYLES).id;
    next.backpackStyle = pick(PACK_STYLES).id;
    next.glassesOn = Math.random() < 0.4;
    next.backpackOn = Math.random() < 0.65;
    next.skinColor = pick(['#F6CBB2', '#EFBD9D', '#E2A985', '#C98C68', '#A96F52']);
    next.hairColor = pick(['#191927', '#2D2523', '#3A2A24', '#6B4230']);
    setAppearancePatch(next, { save: true });
  }

  function resetCharacter() {
    state.appearance = defaultAppearance(state.appearance.profile);
    state.pose = defaultPose();
    state.previewBallOn = false;
    flushUpdate();
    saveConfiguration();
    if (ui.exportPreview) ui.exportPreview.value = JSON.stringify(buildExportPayload(), null, 2);
    showImportStatus('ok', '已恢复当前角色的春秋校服与自然站姿。');
  }

  function selectTab(id, focus) {
    currentTab = id;
    Object.keys(ui.tabs).forEach(function (k) {
      var selected = id === k;
      ui.tabs[k].classList.toggle('on', selected);
      ui.tabs[k].setAttribute('aria-selected', selected);
      ui.tabs[k].tabIndex = selected ? 0 : -1;
      ui.panels[k].hidden = !selected;
    });
    ui.panels[id].parentElement.scrollTop = 0;
    if (focus) ui.tabs[id].focus();
    if (id === 'config' && ui.exportPreview && ui.exportPreview.closest('details').open) {
      ui.exportPreview.value = JSON.stringify(buildExportPayload(), null, 2);
    }
  }

  function makeStudioDialog() {
    function button(label, handler, className, id) {
      return h('button', { type: 'button', class: className || 'jx-btn', id: id, text: label, onClick: handler });
    }
    var closeBtn = button('关闭', closeModal, 'jx-btn close', 'jxCloseBtn');
    var header = h('div', { class: 'jx-topbar' }, [
      h('h2', { id: 'jxTitle', text: '人物自定义' }),
      h('div', { class: 'jx-top-actions' }, [
        button('随机外观', randomizeAppearance, 'jx-btn', 'jxRandomBtn'),
        button('恢复默认', resetCharacter, 'jx-btn', 'jxResetBtn'),
        button('应用到人物', function () { saveConfiguration(); closeModal(); }, 'jx-btn primary', 'jxApplyBtn'),
        closeBtn
      ])
    ]);
    var ways = [['front', '正面'], ['side', '侧面'], ['back', '背面'], ['face', '特写'], ['sole', '鞋底']];
    var views = h('div', { class: 'jx-view-bar', 'aria-label': '预览视角' }, ways.map(function (view) {
      return h('button', { type: 'button', text: view[1], 'data-jx-view': view[0] });
    }));
    [['+', 0.88, '放大'], ['−', 1.14, '缩小']].forEach(function (z) {
      var b = button(z[0], function () {
        previewTween = null;
        orbit.radius = clamp(orbit.radius * z[1], 0.24, 8);
        markPreviewDirty();
      }, 'jx-zoom');
      b.setAttribute('aria-label', z[2]);
      views.appendChild(b);
    });
    preview.host = h('div', { id: 'jxPreviewHost' }, [
      h('div', { id: 'jxPreviewNote', class: 'jx-preview-note', role: 'status' }),
      h('span', { class: 'jx-orbit-hint', text: '拖动旋转 · 滚轮或双指缩放' })
    ]);
    var pane = h('section', { class: 'jx-preview-pane', 'aria-label': '人物预览' }, [preview.host, views]);
    var tabs = [
      ['appearance', '外观', buildAppearancePanel], ['clothing', '服装', buildClothingPanel],
      ['pose', '摆姿', buildPosePanel], ['config', '配置', buildConfigPanel]
    ];
    var tabList = h('div', { class: 'jx-tabs', role: 'tablist', 'aria-label': '编辑内容' });
    var scroll = h('div', { class: 'jx-tab-scroll' });
    tabs.forEach(function (tab, i) {
      var id = tab[0];
      var tabButton = h('button', {
        type: 'button', id: 'jxTab-' + id, role: 'tab', class: 'jx-tab-btn',
        'aria-controls': 'jxPanel-' + id, text: tab[1], onClick: function () { selectTab(id, false); }
      });
      tabButton.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
        e.preventDefault();
        var next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1
          : (i + (e.key === 'ArrowLeft' ? -1 : 1) + tabs.length) % tabs.length;
        selectTab(tabs[next][0], true);
      });
      var panel = h('section', {
        id: 'jxPanel-' + id, class: 'jx-panel', role: 'tabpanel', 'aria-labelledby': tabButton.id
      });
      tab[2](panel);
      ui.tabs[id] = tabButton;
      ui.panels[id] = panel;
      tabList.appendChild(tabButton);
      scroll.appendChild(panel);
    });
    var controls = h('section', { class: 'jx-controls-pane' }, [tabList, scroll]);
    ui.storageDot = h('i', { class: 'jx-dot', 'aria-hidden': 'true' });
    ui.storageText = h('span');
    var footer = h('div', { class: 'jx-footbar' }, [h('span', {}, [ui.storageDot, ui.storageText])]);
    modalEl = h('dialog', { id: 'jxyzCustomModal', 'aria-labelledby': 'jxTitle' }, [
      h('div', { class: 'jx-modal-card' }, [header, h('div', { class: 'jx-body' }, [pane, controls]), footer])
    ]);
    modalEl.addEventListener('cancel', function (e) { e.preventDefault(); closeModal(); });
    modalEl.addEventListener('close', function () { if (modalOpen && !modalEl.open) closeModal(); });
    modalEl.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Escape' && !e.repeat) {
        e.preventDefault();
        closeModal();
      }
    });
    modalEl.addEventListener('keyup', function (e) { e.stopPropagation(); });
    modalEl.addEventListener('click', function (e) {
      if (e.target === modalEl) { closeModal(); return; }
      var view = e.target.closest('[data-jx-view]');
      if (view) framePreviewView(view.dataset.jxView, false);
      var focus = e.target.closest('[data-jx-focus]');
      if (focus) {
        var id = focus.dataset.jxFocus;
        framePreviewView(id, false);
        document.getElementById('jxSec-' + id).scrollIntoView({ block: 'nearest' });
      }
    });
    modalEl.querySelector('#jxMirrorBtn').addEventListener('click', function () { setPosePatch(mirrorPose(state.pose), true); });
    modalEl.querySelector('#jxResetPoseBtn').addEventListener('click', function () { applyPosePreset('stand'); });
    document.body.appendChild(modalEl);
    selectTab(currentTab, false);
  }

  function openModal() {
    if (modalOpen || !booted) return;
    if (!modalEl) makeStudioDialog();
    if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    if (typeof stop === 'function') stop();
    modalEl.showModal();
    modalOpen = true;
    previewActive = true;
    flushUpdate();
    ensurePreviewStage();
    refreshStorageUI();
    refreshCompatibility();
    modalEl.querySelector('#jxCloseBtn').focus();
  }

  function closeModal() {
    if (!modalOpen) return;
    modalOpen = false;
    importSequence++;
    stopPreviewLoop();
    flushUpdate();
    if (saveTimer) saveAppearanceNow();
    if (poseSaveTimer) savePoseNow();
    if (modalEl.open) modalEl.close();
    if (typeof rtOpenPanel === 'function') rtOpenPanel(false);
    var settings = document.getElementById('rtSettings');
    if (settings) settings.focus();
  }

  function firstPersonSlot(mesh) {
    var g = mesh.geometry, rest = mesh.userData.rest;
    return {
      mesh: mesh, rest: rest,
      basePos: g.attributes.position.array.slice(), baseRest: rest.slice(),
      baseNor: g.attributes.normal.array.slice(), baseCol: g.attributes.color.array.slice(),
      drawStart: g.drawRange.start, drawCount: g.drawRange.count, sleeve: null
    };
  }

  function buildLiveRig() {
    var badge = studentChest.getObjectByName('左胸 · 介休一中') || null;
    var firstPersonHands = actor.getObjectByName('第一人称投篮');
    liveNodeRefs = {
      body: body, chest: studentChest, head: studentHead, badge: badge,
      variants: studentVariants,
      legs: legs.map(function (l) {
        return Object.assign({ armBaseX: l.arm ? l.arm.position.x : 0 }, l);
      }),
      firstPerson: new Map()
    };
    function addSlot(kind, joint, side, profile) {
      var id = (side < 0 ? '左' : side > 0 ? '右' : '') + kind;
      var blueprint = createSlotBlueprint(id, kind, side, joint);
      if (!blueprint) { capabilities.missing.push(joint ? joint.name : id); return; }
      masterBlueprints.push(blueprint);
      if (kind === 'face') blueprint.eyes = eyesByProfile[profile] = computeHeadBase(blueprint.prims);
      if (firstPersonHands && ['fore', 'wrist', 'fingers'].indexOf(kind) >= 0) {
        var mesh = firstPersonHands.getObjectByName(blueprint.origMesh.name);
        if (mesh && mesh.isMesh && mesh.userData.rest && mesh.geometry.attributes.normal && mesh.geometry.attributes.color) {
          blueprint.fp = firstPersonSlot(mesh);
          liveNodeRefs.firstPerson.set(joint, blueprint.fp);
          capabilities.fpHandsLinked++;
        }
      }
    }
    addSlot('body', body, 0);
    addSlot('chest', studentChest, 0);
    addSlot('head', studentHead, 0);
    addSlot('face', studentVariants.maleFace, 0, 'boy');
    addSlot('face', studentVariants.femaleFace, 0, 'girl');
    addSlot('tail', studentVariants.ponytail, 0);
    var kinds = ['thigh', 'shin', 'foot', 'arm', 'fore', 'wrist', 'fingers'];
    liveNodeRefs.legs.forEach(function (leg) {
      kinds.forEach(function (kind) { addSlot(kind, leg[kind], leg.t); });
    });
    if (!badge) capabilities.missing.push('校名贴图');
    return new RigInstance(liveNodeRefs, { syncHands: true });
  }

  function boot() {
    if (disposed || booted || bootTimer) return;
    var settings = document.querySelector('#rtPanel .rt-pbody');
    var ready = settings && typeof actor !== 'undefined' && typeof body !== 'undefined' &&
      typeof studentHead !== 'undefined' && typeof studentChest !== 'undefined' &&
      typeof legs !== 'undefined' && legs.length && typeof studentVariants !== 'undefined' && findMergedMesh(studentHead);
    if (!ready) {
      if (bootAttempts++ < 100) {
        bootTimer = setTimeout(function () { bootTimer = 0; boot(); }, 100);
      }
      return;
    }
    injectStyles();
    liveRig = buildLiveRig();
    restoreConfiguration();
    flushUpdate();
    entryBtnEl = h('button', {
      id: 'jxOpenStudio', class: 'jx-entry-btn', type: 'button', 'aria-haspopup': 'dialog',
      text: '人物自定义', onClick: openModal
    });
    entrySectionEl = h('section', { id: 'jxyzCustomEntry' }, [entryBtnEl]);
    settings.prepend(entrySectionEl);
    on(document, 'campus:student-variant', function (event) {
      if (event.detail !== state.appearance.profile) setAppearancePatch({ profile: event.detail }, { save: true });
    });
    on(document, 'visibilitychange', function () {
      if (modalOpen && !document.hidden) { resizePreview(); markPreviewDirty(); }
      if (document.hidden && saveTimer) saveAppearanceNow();
      if (document.hidden && poseSaveTimer) savePoseNow();
    });
    booted = true;
  }

  function dispose() {
    if (disposed) return;
    closeModal();
    disposed = true;
    clearTimeout(bootTimer);
    if (updateRaf) window.cancelAnimationFrame(updateRaf);
    if (preview.resizeObs) preview.resizeObs.disconnect();
    window.removeEventListener('resize', resizePreview);
    if (preview.rig) preview.rig.dispose();
    if (preview.renderer) preview.renderer.dispose();
    preview.disposables.forEach(function (resource) { resource.dispose(); });
    if (liveRig) liveRig.dispose();
    if (booted) studentVariants.ponytail.visible = studentVariants.profile === 'girl';
    partMaterials.forEach(function (material) { material.dispose(); });
    if (TPL) Object.values(TPL).forEach(function (geometry) { geometry.dispose(); });
    if (modalEl) modalEl.remove();
    if (entrySectionEl) entrySectionEl.remove();
    cleanupFns.forEach(function (cleanup) { cleanup(); });
    if (typeof dirty !== 'undefined') dirty = true;
    delete window[API_KEY];
  }

  window[API_KEY] = { boot: boot, dispose: dispose };
  bootTimer = setTimeout(function () { bootTimer = 0; boot(); }, 0);
})(typeof T !== 'undefined' ? T : window.THREE);
