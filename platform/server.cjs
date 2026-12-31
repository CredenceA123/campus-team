#!/usr/bin/env node
'use strict';
/*
 * 介休一中 · 校园漫游 — 入校登记 / 管理员准入平台
 * 零依赖 Node.js 服务，数据只写一个 JSON 文件。
 *
 * 环境变量：
 *   PORT                 监听端口（默认 8787）
 *   HOST                 绑定地址（默认 0.0.0.0 = 局域网可访问）
 *   CAMPUS_DATA_DIR      数据目录（默认 ./platform/data）
 *   CAMPUS_GAME_HTML     游戏 HTML 路径（默认 ../outputs/介休一中·校园漫游.html）
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.PORT) || 8787;
const DATA_DIR = process.env.CAMPUS_DATA_DIR || path.join(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'state.json');
const SITE_HTML = path.join(__dirname, 'edgeone', 'site', 'index.html');
const SITE_ASSETS = path.join(__dirname, 'edgeone', 'site', 'assets');
const DEFAULT_GAME_FILE = path.join(__dirname, '..', 'outputs', '介休一中·校园漫游.html');
function resolveGameFile() {
  if (process.env.CAMPUS_GAME_HTML) return process.env.CAMPUS_GAME_HTML;
  return fs.existsSync(SITE_HTML) ? SITE_HTML : DEFAULT_GAME_FILE;
}
const GAME_FILE = resolveGameFile();
const ADMIN_FILE = path.join(__dirname, 'admin.html');
const SESSION_TTL = 12 * 3600 * 1000;

fs.mkdirSync(DATA_DIR, { recursive: true });

function freshState() {
  return { version: 2, createdAt: new Date().toISOString(), settings: { allowAll: true, aerialEnabled: true }, announcement: { text: '', updatedAt: null, updatedBy: null }, entries: [], checkins: [], admin: null };
}
function loadState() {
  try {
    const s = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    s.entries = Array.isArray(s.entries) ? s.entries : [];
    s.checkins = Array.isArray(s.checkins) ? s.checkins : [];
    s.settings = s.settings && typeof s.settings === 'object' ? s.settings : { allowAll: true, aerialEnabled: true };
    if (typeof s.settings.allowAll !== 'boolean') s.settings.allowAll = true;
    if (typeof s.settings.aerialEnabled !== 'boolean') s.settings.aerialEnabled = true;
    if (!s.announcement || typeof s.announcement !== 'object') s.announcement = { text: '', updatedAt: null, updatedBy: null };
    if (typeof s.announcement.text !== 'string') s.announcement.text = '';
    s.admin = s.admin || null;
    for (const e of s.entries) if (typeof e.allowed !== 'boolean') e.allowed = true;
    return s;
  } catch (e) {
    if (e.code !== 'ENOENT') console.error('[state] 读取失败，使用初始状态：', e.message);
    return freshState();
  }
}
let state = loadState();
let lastPersist = 0;
function saveState() {
  const tmp = STATE_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
  try { fs.renameSync(tmp, STATE_FILE); }
  catch (e) { fs.copyFileSync(tmp, STATE_FILE); try { fs.unlinkSync(tmp); } catch (_) {} }
  lastPersist = Date.now();
}

/* ------------------------------- helpers -------------------------------- */
const adminSessions = new Map();
function json(res, code, obj) {
  const body = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8', 'Content-Length': body.length,
    'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
  });
  res.end(body);
}
function html(res, code, buf, extraHeaders) {
  res.writeHead(code, Object.assign({
    'Content-Type': 'text/html; charset=utf-8', 'Content-Length': buf.length,
    'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin'
  }, extraHeaders || {}));
  res.end(buf);
}
function text(res, code, message) {
  const b = Buffer.from(message, 'utf8');
  res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': b.length, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
  res.end(b);
}
function readBody(req, max = 32768) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > max) { reject(Object.assign(new Error('body too large'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch (e) { reject(Object.assign(new Error('请求格式不是有效 JSON'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}
function cleanField(v, max = 30) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u001f\u007f]/g, '').trim().replace(/\s+/g, ' ').slice(0, max);
}
function normField(v) { return String(v || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('zh-CN'); }
function clientIp(req) { return String(req.socket.remoteAddress || '').replace(/^::ffff:/, ''); }
function cleanCheckinMessage(v, max = 120) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);
}
function publicCheckin(c) {
  const approved = c.messageApproved === true;
  const hasMsg = !!(c.message && String(c.message).trim());
  return {
    id: c.id,
    name: c.name,
    className: c.className || '',
    message: approved ? String(c.message || '') : '',
    messageApproved: approved,
    hasPendingMessage: hasMsg && !approved,
    createdAt: c.createdAt
  };
}
function accessFor(e) {
  const allowAll = state.settings.allowAll !== false;
  const allowed = allowAll && e.allowed !== false;
  return { allowed, allowAll, reason: allowed ? null : (!allowAll ? 'global' : 'personal'), aerialEnabled: state.settings.aerialEnabled !== false };
}
function publicEntry(e) {
  const allowed = e.allowed !== false;
  return { id: e.id, name: e.name, className: e.className, allowed, allowedNow: state.settings.allowAll !== false && allowed, createdAt: e.createdAt, lastSeenAt: e.lastSeenAt, lastIp: e.lastIp || '' };
}
function publicState() {
  const entries = state.entries.map(publicEntry).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const checkins = state.checkins.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const pendingMessages = checkins.filter(c => c.message && c.messageApproved !== true).length;
  const approvedMessages = checkins.filter(c => c.message && c.messageApproved === true).length;
  return {
    admin: state.admin ? { name: state.admin.name } : null,
    settings: { allowAll: state.settings.allowAll !== false, aerialEnabled: state.settings.aerialEnabled !== false },
    announcement: { text: state.announcement.text || '', updatedAt: state.announcement.updatedAt || null, updatedBy: state.announcement.updatedBy || null },
    entries,
    counts: { total: entries.length, allowedNow: entries.filter(e => e.allowedNow).length },
    checkins: checkins.map(c => ({
      id: c.id, name: c.name, className: c.className || '', message: c.message || '',
      messageApproved: c.messageApproved === true, createdAt: c.createdAt, ip: c.ip || ''
    })),
    checkinCounts: { total: checkins.length, pendingMessages, approvedMessages }
  };
}
function hashPassword(password, salt) { return crypto.scryptSync(String(password), salt, 64).toString('hex'); }
function verifyPassword(password, admin) {
  try {
    const a = Buffer.from(hashPassword(password, admin.salt), 'hex');
    const b = Buffer.from(admin.hash, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch (_) { return false; }
}
function createAdminSession(name) {
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, { name, expires: Date.now() + SESSION_TTL });
  return token;
}
function bearer(req) { const h = req.headers.authorization || ''; const m = /^Bearer\s+(.+)$/i.exec(h); return m ? m[1].trim() : ''; }
function adminFrom(req) {
  const t = bearer(req); if (!t) return null;
  const s = adminSessions.get(t); if (!s) return null;
  if (s.expires < Date.now()) { adminSessions.delete(t); return null; }
  s.expires = Date.now() + SESSION_TTL;
  return { token: t, name: s.name };
}
function requireAdmin(req, res) {
  const a = adminFrom(req);
  if (!a) { json(res, 401, { error: '管理员登录已失效，请重新登录' }); return null; }
  return a;
}

/* ----------------------------- game/static ------------------------------ */
const ASSETS_DIR = path.join(__dirname, '..', 'work');
const ASSET_MIME = { '.jpg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.pcm': 'application/octet-stream' };
let gameCache = null, gameGzipCache = null, gameMtime = 0, gamePath = '';
function getGame() {
  const target = resolveGameFile();
  const st = fs.statSync(target);
  if (!gameCache || target !== gamePath || st.mtimeMs !== gameMtime) {
    gameCache = fs.readFileSync(target);
    gameGzipCache = zlib.gzipSync(gameCache, { level: 6 });
    gameMtime = st.mtimeMs;
    gamePath = target;
  }
  return { raw: gameCache, gzip: gameGzipCache };
}
function serveGame(req, res) {
  const g = getGame();
  const ae = String(req.headers['accept-encoding'] || '');
  if (ae.includes('gzip') && g.gzip) {
    return html(res, 200, g.gzip, { 'Content-Encoding': 'gzip', 'Vary': 'Accept-Encoding' });
  }
  return html(res, 200, g.raw);
}
function serveTour(req,res) {
  const file=path.join(ASSETS_DIR,'campus-tour.mp4')
  if(!fs.existsSync(file))return text(res,404,'Film unavailable')
  const size=fs.statSync(file).size
  let start=0,end=size-1
  const headers={'Content-Type':'video/mp4','Accept-Ranges':'bytes'}
  const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'')
  if(range){
    start=range[1]?Number(range[1]):Math.max(0,size-Number(range[2]))
    if(range[1]&&range[2])end=Math.min(end,Number(range[2]))
    if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end()}
    headers['Content-Range']='bytes '+start+'-'+end+'/'+size
  }
  res.writeHead(range?206:200,{...headers,'Content-Length':end-start+1})
  if(req.method==='HEAD')return res.end()
  const stream=fs.createReadStream(file,{start,end})
  res.on('close',()=>stream.destroy())
  stream.on('error',()=>res.destroy()).pipe(res)
}
function serveAsset(res, name) {
  if (!/^(?:[a-z0-9]+\.jpg|ink[0-8]\.png|music\.mp3|fw(?:boom|whistle|barrage)\.mp3|fwreverb\.ogg|(?:sneakers|snowsteps|leaves|contacts)\.pcm)$/i.test(name)) {
    return text(res, 404, 'Not found');
  }
  const siteFp = path.join(SITE_ASSETS, name);
  const fp = fs.existsSync(siteFp) ? siteFp : path.join(ASSETS_DIR, name);
  if (!fs.existsSync(fp)) return text(res, 404, 'Not found');
  const buf = fs.readFileSync(fp);
  const ext = path.extname(name).toLowerCase();
  res.writeHead(200, {
    'Content-Type': ASSET_MIME[ext] || 'application/octet-stream',
    'Content-Length': buf.length,
    'Cache-Control': 'public, max-age=86400',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(buf);
}
function serveAdmin(res) { html(res, 200, fs.readFileSync(ADMIN_FILE)); }

/* -------------------------------- routes -------------------------------- */
async function route(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Max-Age': '600' });
    return res.end();
  }
  const u = new URL(req.url, 'http://localhost');
  const p = u.pathname;
  const m = req.method;
  // Anonymous, short-lived LAN position relay. No names or persistent records.
  if(p==='/api/visit' && m==='POST'){
    const {room,id,pos,leave,tick,signals,act}=await readBody(req,32768)
    if(typeof room!=='string'||!/^[a-zA-Z0-9]{4,24}$/.test(room)||typeof id!=='string'||!/^[0-9a-f]{16}$/.test(id))return json(res,400,{error:'invalid'})
    if(leave===true){if(visitors.get(id)?.room===room)visitors.delete(id);return json(res,200,{peers:[]})}
    if(!Array.isArray(pos)||pos.length!==4||!pos.every(v=>Number.isFinite(v)&&Math.abs(v)<5000))return json(res,400,{error:'invalid'})
    const now=Date.now()
    for(const [key,p] of visitors)if(now-p.time>3500)visitors.delete(key)
    if(visitors.size>=128&&!visitors.has(id))return json(res,429,{error:'busy'})
    const peers=[]
    for(const [key,p] of visitors)if(key!==id&&p.room===room)peers.push(visitPeer(p,id))
    if(peers.length>=12)return json(res,409,{error:'full'})
    const activeIds=new Set(peers.map(x=>x.id))
    const prev=visitors.get(id)
    const kept=prev?.room===room&&prev.signals?Object.fromEntries(Object.entries(prev.signals).filter(([k])=>activeIds.has(k))):undefined
    const incoming=visitSignals(signals)
    const merged=incoming||kept?Object.assign({},kept,incoming):undefined
    const cleanAct=visitAct(act)
    visitors.set(id,{id,room,time:now,pos,tick:Number.isFinite(tick)?tick:undefined,signals:merged,act:cleanAct})
    return json(res,200,{peers})
  }

  if (m === 'GET' && (p === '/' || p === '/index.html')) { res.writeHead(302, { Location: '/game', 'Cache-Control': 'no-store' }); return res.end(); }
  if (m === 'GET' && (p === '/game' || p === '/game/')) return serveGame(req, res);
  if ((m==='GET'||m==='HEAD')&&p==='/assets/campus-tour.mp4')return serveTour(req,res);
  if (m === 'GET' && p.startsWith('/assets/')) return serveAsset(res, p.slice('/assets/'.length));
  if (m === 'GET' && p === '/game/health.txt') return text(res, 200, 'ok');
  if (m === 'GET' && p === '/admin') return serveAdmin(res);
  if (m === 'GET' && p === '/favicon.ico') { res.writeHead(204); return res.end(); }
  if (m === 'GET' && p === '/__rt_log') { res.writeHead(204, { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization' }); return res.end(); }

  if (p === '/api/health' && m === 'GET') return json(res, 200, { ok: true, service: 'campus-gate', time: new Date().toISOString(), checkinCount: state.checkins.length, initialized: !!state.admin });
  if (p === '/api/admin/status' && m === 'GET') return json(res, 200, { initialized: !!state.admin, adminName: state.admin ? state.admin.name : null, allowAll: state.settings.allowAll !== false, aerialEnabled: state.settings.aerialEnabled !== false, checkinCount: state.checkins.length });

  if (p === '/api/announcement' && m === 'GET') return json(res, 200, { text: state.announcement.text || '', updatedAt: state.announcement.updatedAt || null });

  if (p === '/api/checkins' && m === 'GET') {
    const list = state.checkins.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).map(publicCheckin);
    return json(res, 200, { total: list.length, checkins: list });
  }

  if (p === '/api/checkins' && m === 'POST') {
    const b = await readBody(req);
    const name = String(b.name || '').trim();
    const className = String(b.className === undefined ? (b.class || '') : b.className).trim();
    const message = cleanCheckinMessage(b.message, 120);
    if (!/^[\u4e00-\u9fa5]{2,4}$/.test(name)) return json(res, 400, { error: '姓名仅允许输入 2-4 个汉字' });
    if (className && !/^\d{1,3}$/.test(className)) return json(res, 400, { error: '班级仅允许输入 1-3 位数字（可留空）' });
    const record = { id: crypto.randomUUID(), name, className, message, messageApproved: false, createdAt: new Date().toISOString(), ip: clientIp(req) };
    state.checkins.push(record);
    saveState();
    return json(res, 200, { ok: true, checkin: publicCheckin(record), total: state.checkins.length });
  }

  if (p === '/api/login' && m === 'POST') {
    const b = await readBody(req);
    const name = cleanField(b.name, 24), className = cleanField(b.className === undefined ? b.class : b.className, 24);
    if (!name || !className) return json(res, 400, { error: '请填写姓名和班级' });
    const key = normField(name) + '\u0000' + normField(className);
    const now = new Date().toISOString();
    let e = state.entries.find(x => x.key === key);
    if (!e) {
      e = { id: crypto.randomUUID(), key, name, className, allowed: true, token: crypto.randomBytes(24).toString('hex'), createdAt: now, lastSeenAt: now, lastIp: clientIp(req) };
      state.entries.push(e);
    } else {
      e.name = name; e.className = className; e.lastSeenAt = now; e.lastIp = clientIp(req);
    }
    saveState();
    return json(res, 200, { token: e.token, id: e.id, name: e.name, className: e.className, ...accessFor(e) });
  }

  if (p === '/api/access' && m === 'GET') {
    const token = u.searchParams.get('token') || '';
    const e = token && state.entries.find(x => x.token === token);
    if (!e) return json(res, 401, { error: '登记已失效，请重新填写姓名和班级' });
    e.lastSeenAt = new Date().toISOString(); e.lastIp = clientIp(req);
    if (Date.now() - lastPersist > 15000) saveState();
    return json(res, 200, { id: e.id, name: e.name, className: e.className, ...accessFor(e) });
  }

  if (p === '/api/admin/setup' && m === 'POST') {
    if (state.admin) return json(res, 409, { error: '管理员已经创建，请直接登录' });
    const b = await readBody(req);
    const name = cleanField(b.name, 24) || '管理员';
    const password = typeof b.password === 'string' ? b.password : '';
    if (password.length < 6) return json(res, 400, { error: '管理员密码至少 6 位' });
    if (password.length > 200) return json(res, 400, { error: '管理员密码过长' });
    const salt = crypto.randomBytes(16).toString('hex');
    state.admin = { name, salt, hash: hashPassword(password, salt), createdAt: new Date().toISOString() };
    saveState();
    return json(res, 200, { token: createAdminSession(name), admin: { name }, ...publicState() });
  }

  if (p === '/api/admin/login' && m === 'POST') {
    const b = await readBody(req);
    if (!state.admin) return json(res, 409, { error: '尚未创建管理员，请先完成首次设置', needSetup: true });
    if (!verifyPassword(String(b.password || ''), state.admin)) return json(res, 401, { error: '管理员密码不正确' });
    return json(res, 200, { token: createAdminSession(state.admin.name), admin: { name: state.admin.name }, ...publicState() });
  }

  if (p === '/api/admin/state' && m === 'GET') {
    const a = requireAdmin(req, res); if (!a) return;
    return json(res, 200, publicState());
  }

  if (p === '/api/admin/global' && m === 'POST') {
    const a = requireAdmin(req, res); if (!a) return;
    const b = await readBody(req);
    if (typeof b.allowAll !== 'boolean') return json(res, 400, { error: 'allowAll 必须是布尔值' });
    state.settings.allowAll = b.allowAll; saveState();
    console.log('[admin] global allowAll=' + state.settings.allowAll + ' by ' + a.name);
    return json(res, 200, publicState());
  }

  if (p === '/api/admin/announcement' && m === 'POST') {
    const a = requireAdmin(req, res); if (!a) return;
    const b = await readBody(req);
    const text = cleanField(b.text, 200);
    state.announcement = { text, updatedAt: new Date().toISOString(), updatedBy: a.name };
    saveState();
    console.log('[admin] announcement ' + (text ? 'published' : 'cleared') + ' by ' + a.name);
    return json(res, 200, publicState());
  }

  if (p === '/api/admin/aerial' && m === 'POST') {
    const a = requireAdmin(req, res); if (!a) return;
    const b = await readBody(req);
    if (typeof b.aerialEnabled !== 'boolean') return json(res, 400, { error: 'aerialEnabled 必须是布尔值' });
    state.settings.aerialEnabled = b.aerialEnabled; saveState();
    console.log('[admin] aerialEnabled=' + state.settings.aerialEnabled + ' by ' + a.name);
    return json(res, 200, publicState());
  }

  if (p === '/api/admin/entry' && m === 'POST') {
    const a = requireAdmin(req, res); if (!a) return;
    const b = await readBody(req);
    const e = state.entries.find(x => x.id === b.id);
    if (!e) return json(res, 404, { error: '找不到该登记记录' });
    if (typeof b.allowed !== 'boolean') return json(res, 400, { error: 'allowed 必须是布尔值' });
    e.allowed = b.allowed; saveState();
    console.log('[admin] entry ' + e.name + '/' + e.className + ' allowed=' + e.allowed + ' by ' + a.name);
    return json(res, 200, publicState());
  }

  if (p === '/api/admin/bulk' && m === 'POST') {
    const a = requireAdmin(req, res); if (!a) return;
    const b = await readBody(req);
    if (typeof b.allowed !== 'boolean') return json(res, 400, { error: 'allowed 必须是布尔值' });
    for (const e of state.entries) e.allowed = b.allowed;
    saveState();
    console.log('[admin] bulk entries allowed=' + b.allowed + ' by ' + a.name);
    return json(res, 200, publicState());
  }

  if (p === '/api/admin/clear' && m === 'POST') {
    const a = requireAdmin(req, res); if (!a) return;
    state.entries = []; saveState();
    console.log('[admin] entries cleared by ' + a.name);
    return json(res, 200, publicState());
  }

  if (p === '/api/admin/checkin/approve' && m === 'POST') {
    const a = requireAdmin(req, res); if (!a) return;
    const b = await readBody(req);
    const c = state.checkins.find(x => x.id === b.id);
    if (!c) return json(res, 404, { error: '找不到该打卡记录' });
    if (typeof b.approved !== 'boolean') return json(res, 400, { error: 'approved 必须是布尔值' });
    c.messageApproved = b.approved; saveState();
    console.log('[admin] checkin ' + c.name + ' approved=' + c.messageApproved + ' by ' + a.name);
    return json(res, 200, publicState());
  }

  if (p === '/api/admin/checkin/delete' && m === 'POST') {
    const a = requireAdmin(req, res); if (!a) return;
    const b = await readBody(req);
    const before = state.checkins.length;
    state.checkins = state.checkins.filter(x => x.id !== b.id);
    if (state.checkins.length === before) return json(res, 404, { error: '找不到该打卡记录' });
    saveState();
    return json(res, 200, publicState());
  }

  if (p === '/api/admin/checkins/clear' && m === 'POST') {
    const a = requireAdmin(req, res); if (!a) return;
    state.checkins = []; saveState();
    return json(res, 200, publicState());
  }

  if (p === '/api/admin/password' && m === 'POST') {
    const a = requireAdmin(req, res); if (!a) return;
    const b = await readBody(req);
    if (!state.admin || !verifyPassword(String(b.current || ''), state.admin)) return json(res, 403, { error: '当前密码不正确' });
    const next = typeof b.next === 'string' ? b.next : '';
    if (next.length < 6 || next.length > 200) return json(res, 400, { error: '新密码长度需为 6~200 位' });
    const salt = crypto.randomBytes(16).toString('hex');
    state.admin.salt = salt; state.admin.hash = hashPassword(next, salt); saveState();
    adminSessions.clear(); return json(res, 200, { ok: true, message: '密码已修改，请重新登录' });
  }

  if (p === '/api/admin/logout' && m === 'POST') {
    const a = adminFrom(req); if (a) adminSessions.delete(a.token);
    return json(res, 200, { ok: true });
  }

  if (p.startsWith('/api/')) return json(res, 404, { error: '接口不存在' });
  return text(res, 404, 'Not found');
}

const visitors = new Map()
const server = http.createServer((req, res) => {
  route(req, res).catch(err => {
    const code = err && err.status ? err.status : 500;
    console.error('[request error]', req.method, req.url, err && err.stack || err);
    if (!res.headersSent) json(res, code, { error: code === 500 ? '服务器内部错误' : String(err.message || '请求失败') });
    else try { res.end(); } catch (_) {}
  });
});
server.on('error', err => { console.error('无法启动准入平台：' + err.message); process.exit(1); });
server.listen(PORT, HOST, () => {
  console.log('==============================================================');
  console.log('介休一中 · 校园漫游 — 入校登记 / 准入平台已启动');
  console.log(`学生入口（网页）: http://127.0.0.1:${PORT}/`);
  console.log(`管理员后台:       http://127.0.0.1:${PORT}/admin`);
  console.log(`数据文件:         ${STATE_FILE}`);
  console.log(`游戏页面:         ${GAME_FILE}`);
  console.log(`默认准入: 所有人允许进入；个人登记默认 allowed=true`);
  console.log('首次打开管理员后台时需要创建管理员姓名和密码。');
  console.log('==============================================================');
});

// Forward only this recipient's WebRTC handshake. Older clients use positions alone.
function visitPeer(p,id){
  const peer={id:p.id,pos:p.pos}
  if(Number.isFinite(p.tick))peer.tick=p.tick
  if(p.act)peer.act=p.act
  const offer=p.signals?.[id]
  if(typeof offer==='string'&&offer.length<=12000)peer.signal=offer
  return peer
}
function visitAct(act){
  if(!Array.isArray(act)||act.length<1||act.length>8)return
  if(!act.every(v=>Number.isFinite(v)&&Math.abs(v)<1000))return
  if(!Number.isInteger(act[0])||act[0]<0||act[0]>4)return
  return act
}
function visitSignals(signals){
  if(!signals||typeof signals!=='object')return
  const entries=Object.entries(signals).filter(([k,v])=>/^[a-f0-9]{16}$/.test(k)&&typeof v==='string'&&v.length<=12000)
  return entries.length?Object.fromEntries(entries.slice(0,11)):undefined
}
