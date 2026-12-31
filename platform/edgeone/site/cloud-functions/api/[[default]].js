/*
 * 介休一中 · 校园漫游 — EdgeOne Makers Cloud Function (Node.js) 入校登记 / 准入平台
 * Storage: EdgeOne Makers Blob (@edgeone/pages-blob), store "campus-gate", consistency "strong".
 * Same API as platform/server.cjs. Deploy by makers CLI to project jxyz-campus.
 */
import { getStore } from '@edgeone/pages-blob';

const STORE_NAME = 'campus-gate';
let _store = null;
function store() {
  // Tests inject a memory store; in Makers Functions the SDK auto-provisions the namespace on first use.
  if (globalThis.__TEST_BLOB_STORE) return globalThis.__TEST_BLOB_STORE;
  if (!_store) _store = getStore({ name: STORE_NAME, consistency: 'strong' });
  return _store;
}
async function getJson(key) { return await store().get(key, { type: 'json' }); }
async function setJson(key, value) { await store().setJSON(key, value); }
async function del(key) { await store().delete(key); }
async function listKeys(prefix, opts) {
  const { blobs } = await store().list(opts ? { prefix, ...opts } : { prefix });
  return (blobs || []).map(b => b.key);
}
async function clearPrefix(prefix) {
  const keys = await listKeys(prefix);
  for (const k of keys) await del(k);
}

const SESSION_TTL = 12 * 3600 * 1000;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Max-Age': '600'
};
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }, CORS) });
}
function preflight() { return new Response(null, { status: 204, headers: Object.assign({ 'Cache-Control': 'no-store' }, CORS) }); }
const enc = new TextEncoder();
function bytesToHex(bytes) { return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(''); }
function hexToBytes(h) { const out = new Uint8Array(h.length / 2); for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substring(i * 2, i * 2 + 2), 16); return out; }
function randomHex(n) { const b = new Uint8Array(n); crypto.getRandomValues(b); return bytesToHex(b); }
function safeEqual(a, b) { if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: hexToBytes(saltHex), iterations: 25000 }, key, 256);
  return bytesToHex(new Uint8Array(bits));
}
async function shaHex(text) {
  const bits = await crypto.subtle.digest('SHA-256', enc.encode(String(text)));
  return bytesToHex(new Uint8Array(bits));
}
function cleanField(v, max = 30) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u001f\u007f]/g, '').trim().replace(/\s+/g, ' ').slice(0, max);
}
function normField(v) { return String(v || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('zh-CN'); }
function bearer(req) { const h = req.headers.get('Authorization') || ''; const m = /^Bearer\s+(.+)$/i.exec(h); return m ? m[1].trim() : ''; }
async function bodyJson(req) {
  const len = +(req.headers.get('Content-Length') || 0);
  if (len > 32768) throw Object.assign(new Error('请求体过大'), { status: 413 });
  return req.json().catch(() => { throw Object.assign(new Error('请求格式不是有效 JSON'), { status: 400 }); });
}
async function getSettings() {
  const s = await getJson('settings.json');
  const announcement = s && s.announcement && typeof s.announcement === 'object' ? s.announcement : { text: '', updatedAt: null, updatedBy: null };
  return { allowAll: !s || s.allowAll !== false, aerialEnabled: !s || s.aerialEnabled !== false, announcement };
}
async function saveSettings(s) { await setJson('settings.json', s); }
function accessFor(settings, e) {
  const allowAll = settings.allowAll !== false;
  const allowed = allowAll && e.allowed !== false;
  return { allowed, allowAll, reason: allowed ? null : (!allowAll ? 'global' : 'personal'), aerialEnabled: settings.aerialEnabled !== false };
}
async function getAdmin() { return await getJson('admin.json'); }
async function allEntries() {
  const keys = await listKeys('entries/');
  const vals = await Promise.all(keys.map(k => getJson(k)));
  return vals.filter(v => v && typeof v === 'object');
}
async function allCheckins() {
  const keys = await listKeys('checkins/');
  const vals = await Promise.all(keys.map(k => getJson(k)));
  return vals.filter(v => v && typeof v === 'object').sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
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
function cleanCheckinMessage(v, max = 120) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);
}
function publicEntry(e, settings) {
  const allowed = e.allowed !== false;
  return { id: e.id, name: e.name, className: e.className, allowed, allowedNow: settings.allowAll !== false && allowed, createdAt: e.createdAt, lastSeenAt: e.lastSeenAt, lastIp: e.lastIp || '' };
}
async function publicState() {
  const settings = await getSettings();
  const entries = (await allEntries()).map(e => publicEntry(e, settings)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const checkins = await allCheckins();
  const admin = await getAdmin();
  const pendingMessages = checkins.filter(c => c.message && c.messageApproved !== true).length;
  const approvedMessages = checkins.filter(c => c.message && c.messageApproved === true).length;
  return {
    admin: admin ? { name: admin.name } : null,
    settings,
    announcement: settings.announcement,
    entries,
    counts: { total: entries.length, allowedNow: entries.filter(e => e.allowedNow).length },
    checkins: checkins.map(c => ({
      id: c.id, name: c.name, className: c.className || '', message: c.message || '',
      messageApproved: c.messageApproved === true, createdAt: c.createdAt, ip: c.ip || ''
    })),
    checkinCounts: { total: checkins.length, pendingMessages, approvedMessages }
  };
}
async function createSession() {
  const token = randomHex(32);
  await setJson('sessions/' + token + '.json', { expires: Date.now() + SESSION_TTL });
  return token;
}
async function requireAdmin(req) {
  const token = bearer(req); if (!token) return null;
  const s = await getJson('sessions/' + token + '.json');
  if (!s || s.expires < Date.now()) return null;
  const a = await getAdmin(); if (!a) return null;
  return { token, name: a.name };
}
async function verifyPassword(password, admin) { return safeEqual(await hashPassword(password, admin.salt), admin.hash); }

const memRooms = new Map();
const memRoomMeta = new Map();
const MEM_PEER_TTL = 6000;

async function handle(req, context) {
  const u = new URL(req.url), p = u.pathname, m = req.method;
  if (m === 'OPTIONS') return preflight();
  if (m === 'POST' && p === '/api/visit') {
    const { room, id, pos, leave, tick, signals, act, relay: wantsRelay } = await bodyJson(req) || {};
    if (typeof room !== 'string' || !/^[a-zA-Z0-9]{4,24}$/.test(room) ||
        typeof id !== 'string' || !/^[0-9a-f]{16}$/.test(id)) return json({error:'invalid'},400);
    const prefix = 'visits/' + room + '/', key = prefix + id + '.json';
    let roomMap = memRooms.get(room);
    if (leave === true) {
      if (roomMap) {
        roomMap.delete(id);
        if (!roomMap.size) memRooms.delete(room);
      }
      const meta = memRoomMeta.get(room);
      if (meta) {
        meta.lastPush.delete(id);
        if (!roomMap || !roomMap.size) memRoomMeta.delete(room);
      }
      await del(key);
      return json({peers:[]});
    }
    if (!Array.isArray(pos) || pos.length !== 4 || !pos.every(v => Number.isFinite(v) && Math.abs(v)<5000))
      return json({error:'invalid'},400);
    // Separate keys avoid losing concurrent updates from different function instances.
    const now = Date.now();
    if (!roomMap) { roomMap = new Map(); memRooms.set(room, roomMap); }
    let meta = memRoomMeta.get(room);
    if (!meta) { meta = { lastPull: 0, lastPush: new Map() }; memRoomMeta.set(room, meta); }
    for (const [pid, rec] of roomMap) {
      if (now - rec.time > MEM_PEER_TTL) {
        roomMap.delete(pid);
        meta.lastPush.delete(pid);
      }
    }
    const prevSelf = roomMap.get(id);
    const incomingSignals = visitSignals(signals);
    const hasSignals = !!incomingSignals;
    const keptSignals = prevSelf && prevSelf.signals ? prevSelf.signals : undefined;
    const nextSignals = incomingSignals || keptSignals
      ? Object.fromEntries(Object.entries(Object.assign({}, keptSignals, incomingSignals)).slice(-11))
      : undefined;
    const cleanAct = visitAct(act);
    const self = {id,pos,time:now,tick:Number.isFinite(tick)?tick:undefined,signals:nextSignals,act:cleanAct};
    roomMap.set(id, self);
    const relay = wantsRelay === true && roomMap.size > 1;
    const needBlobRead = hasSignals || roomMap.size <= 1 || now - meta.lastPull > (relay ? 80 : 450);
    if (needBlobRead) {
      // Write our own key in parallel with listing peers to save a Blob round-trip.
      const [keys] = await Promise.all([
        listKeys(prefix, { limit: 25, paginate: false }),
        setJson(key, self)
      ]);
      meta.lastPull = now;
      meta.lastPush.set(id, now);
      const otherKeys = keys.filter(k => k !== key).slice(0,24);
      const blobPeers = await Promise.all(otherKeys.map(async k => {
        const other = await getJson(k);
        if (!other) return null;
        if (now - other.time > 8000) {
          del(k).catch(() => {});
          if (other.id) {
            roomMap.delete(other.id);
            meta.lastPush.delete(other.id);
          }
          return null;
        }
        return other;
      }));
      for (const other of blobPeers) {
        if (!other || !other.id || other.id === id) continue;
        const cur = roomMap.get(other.id);
        if (!cur || other.time >= cur.time) roomMap.set(other.id, other);
      }
    }
    const peerRecords = [];
    for (const [pid, rec] of roomMap) {
      if (pid === id) continue;
      if (now - rec.time > MEM_PEER_TTL) {
        roomMap.delete(pid);
        meta.lastPush.delete(pid);
        continue;
      }
      peerRecords.push(rec);
    }
    if (peerRecords.length >= 12) {
      roomMap.delete(id);
      meta.lastPush.delete(id);
      del(key).catch(() => {});
      return json({error:'full'},409);
    }
    if (!needBlobRead && now - (meta.lastPush.get(id) || 0) > (relay ? 55 : 280)) {
      const pushPromise = setJson(key, self).catch(() => {});
      if (context && typeof context.waitUntil === 'function') context.waitUntil(pushPromise);
      meta.lastPush.set(id, now);
    }
    const peers = peerRecords.map(other => visitPeer(other, id));
    return json({peers});
  }
  if (m === 'GET' && p === '/api/health') {
    const checkins = await allCheckins(), admin = await getAdmin();
    return json({ ok: true, service: 'campus-gate-edgeone-blob', time: new Date().toISOString(), checkinCount: checkins.length, initialized: !!admin });
  }
  if (m === 'GET' && p === '/api/admin/status') {
    if (u.searchParams.get('scope') === 'account') {
      const account = await getAdmin();
      if (account !== null && (!account?.hash || !account?.salt)) return json({error:'管理员记录无法读取'},503);
      return json({ initialized: account !== null });
    }
    const settings = await getSettings(), a = await getAdmin(), checkins = await allCheckins();
    return json({ initialized: !!a, adminName: a ? a.name : null, allowAll: settings.allowAll !== false, aerialEnabled: settings.aerialEnabled !== false, checkinCount: checkins.length });
  }
  if (m === 'GET' && p === '/api/announcement') {
    const settings = await getSettings();
    return json({ text: settings.announcement.text || '', updatedAt: settings.announcement.updatedAt || null });
  }
  if (m === 'GET' && p === '/api/checkins') {
    const list = (await allCheckins()).map(publicCheckin);
    return json({ total: list.length, checkins: list });
  }
  if (m === 'POST' && p === '/api/checkins') {
    const b = await bodyJson(req);
    const name = String(b.name || '').trim();
    const className = String(b.className === undefined ? (b.class || '') : b.className).trim();
    const message = cleanCheckinMessage(b.message, 120);
    if (!/^[\u4e00-\u9fa5]{2,4}$/.test(name)) return json({ error: '姓名仅允许输入 2-4 个汉字' }, 400);
    if (className && !/^\d{1,3}$/.test(className)) return json({ error: '班级仅允许输入 1-3 位数字（可留空）' }, 400);
    const now = new Date().toISOString();
    const ip = req.headers.get('CF-Connecting-IP') || req.headers.get('X-Forwarded-For') || '';
    const record = { id: randomHex(10), name, className, message, messageApproved: false, createdAt: now, ip };
    await setJson('checkins/' + record.id + '.json', record);
    const all = await allCheckins();
    return json({ ok: true, checkin: publicCheckin(record), total: all.length });
  }
  if (m === 'POST' && p === '/api/login') {
    const b = await bodyJson(req);
    const name = cleanField(b.name, 24), className = cleanField(b.className === undefined ? b.class : b.className, 24);
    if (!name || !className) return json({ error: '请填写姓名和班级' }, 400);
    const ekey = normField(name) + '\u0000' + normField(className), now = new Date().toISOString(), ip = req.headers.get('CF-Connecting-IP') || req.headers.get('X-Forwarded-For') || '';
    const identityKey = 'identities/' + await shaHex(ekey) + '.json';
    let id = await getJson(identityKey), e = null;
    if (id) e = await getJson('entries/' + id + '.json');
    if (!e) {
      id = randomHex(10);
      e = { id, name, className, allowed: true, token: randomHex(24), createdAt: now, lastSeenAt: now, lastIp: ip };
      await setJson('entries/' + id + '.json', e);
      await setJson('tokens/' + e.token + '.json', id);
      await setJson(identityKey, id);
    } else {
      e.name = name; e.className = className; e.lastSeenAt = now; e.lastIp = ip;
      await setJson('entries/' + e.id + '.json', e);
    }
    const settings = await getSettings();
    return json(Object.assign({ token: e.token, id: e.id, name: e.name, className: e.className }, accessFor(settings, e)));
  }
  if (m === 'GET' && p === '/api/access') {
    const token = u.searchParams.get('token') || '';
    const id = token ? await getJson('tokens/' + token + '.json') : null;
    const e = id ? await getJson('entries/' + id + '.json') : null;
    if (!e) return json({ error: '登记已失效，请重新填写姓名和班级' }, 401);
    if (Date.now() - (Date.parse(e.lastSeenAt) || 0) > 300000) {
      e.lastSeenAt = new Date().toISOString();
      e.lastIp = req.headers.get('CF-Connecting-IP') || req.headers.get('X-Forwarded-For') || '';
      await setJson('entries/' + e.id + '.json', e);
    }
    const settings = await getSettings();
    return json(Object.assign({ id: e.id, name: e.name, className: e.className }, accessFor(settings, e)));
  }
  if (m === 'POST' && p === '/api/admin/setup') {
    if (await getAdmin()) return json({ error: '管理员已经创建，请直接登录' }, 409);
    const b = await bodyJson(req), name = cleanField(b.name, 24) || '管理员', password = typeof b.password === 'string' ? b.password : '';
    if (password.length < 6) return json({ error: '管理员密码至少 6 位' }, 400);
    if (password.length > 200) return json({ error: '管理员密码过长' }, 400);
    const salt = randomHex(16), hash = await hashPassword(password, salt);
    await store().setJSON('admin.json', { name, salt, hash, createdAt: new Date().toISOString() }, { onlyIfNew: true });
    const token = await createSession();
    return json(Object.assign({ token, admin: { name } }, await publicState()));
  }
  if (m === 'POST' && p === '/api/admin/login') {
    const b = await bodyJson(req), a = await getAdmin();
    if (!a) return json({ error: '尚未创建管理员，请先完成首次设置', needSetup: true }, 409);
    if (!await verifyPassword(String(b.password || ''), a)) return json({ error: '管理员密码不正确' }, 401);
    const token = await createSession();
    return json(Object.assign({ token, admin: { name: a.name } }, await publicState()));
  }
  if (p.startsWith('/api/admin/')) {
    const a = await requireAdmin(req);
    if (!a) return json({ error: '管理员登录已失效，请重新登录' }, 401);
    if (m === 'GET' && p === '/api/admin/state') return json(await publicState());
    if (m === 'POST' && p === '/api/admin/announcement') {
      const b = await bodyJson(req), settings = await getSettings();
      settings.announcement = { text: cleanField(b.text, 200), updatedAt: new Date().toISOString(), updatedBy: a.name };
      await saveSettings(settings);
      return json(await publicState());
    }
    if (m === 'POST' && p === '/api/admin/global') {
      const b = await bodyJson(req); if (typeof b.allowAll !== 'boolean') return json({ error: 'allowAll 必须是布尔值' }, 400);
      const s = await getSettings(); s.allowAll = b.allowAll; await saveSettings(s);
      return json(await publicState());
    }
    if (m === 'POST' && p === '/api/admin/aerial') {
      const b = await bodyJson(req); if (typeof b.aerialEnabled !== 'boolean') return json({ error: 'aerialEnabled 必须是布尔值' }, 400);
      const s = await getSettings(); s.aerialEnabled = b.aerialEnabled; await saveSettings(s);
      return json(await publicState());
    }
    if (m === 'POST' && p === '/api/admin/entry') {
      const b = await bodyJson(req); if (typeof b.allowed !== 'boolean') return json({ error: 'allowed 必须是布尔值' }, 400);
      const e = await getJson('entries/' + String(b.id || '') + '.json');
      if (!e) return json({ error: '找不到该登记记录' }, 404);
      e.allowed = b.allowed; await setJson('entries/' + e.id + '.json', e);
      return json(await publicState());
    }
    if (m === 'POST' && p === '/api/admin/bulk') {
      const b = await bodyJson(req); if (typeof b.allowed !== 'boolean') return json({ error: 'allowed 必须是布尔值' }, 400);
      const es = await allEntries();
      for (const e of es) { e.allowed = b.allowed; await setJson('entries/' + e.id + '.json', e); }
      return json(await publicState());
    }
    if (m === 'POST' && p === '/api/admin/clear') {
      await clearPrefix('entries/'); await clearPrefix('tokens/'); await clearPrefix('identities/');
      return json(await publicState());
    }
    if (m === 'POST' && p === '/api/admin/checkin/approve') {
      const b = await bodyJson(req);
      if (typeof b.approved !== 'boolean') return json({ error: 'approved 必须是布尔值' }, 400);
      const id = String(b.id || '').trim();
      const c = id ? await getJson('checkins/' + id + '.json') : null;
      if (!c) return json({ error: '找不到该打卡记录' }, 404);
      c.messageApproved = b.approved;
      await setJson('checkins/' + c.id + '.json', c);
      return json(await publicState());
    }
    if (m === 'POST' && p === '/api/admin/checkin/delete') {
      const b = await bodyJson(req);
      const id = String(b.id || '').trim();
      if (!id) return json({ error: '缺少打卡记录 ID' }, 400);
      await del('checkins/' + id + '.json');
      return json(await publicState());
    }
    if (m === 'POST' && p === '/api/admin/checkins/clear') {
      await clearPrefix('checkins/');
      return json(await publicState());
    }
    if (m === 'POST' && p === '/api/admin/password') {
      const b = await bodyJson(req), adm = await getAdmin();
      if (!adm || !await verifyPassword(String(b.current || ''), adm)) return json({ error: '当前密码不正确' }, 403);
      const next = typeof b.next === 'string' ? b.next : '';
      if (next.length < 6 || next.length > 200) return json({ error: '新密码长度需为 6~200 位' }, 400);
      const salt = randomHex(16), hash = await hashPassword(next, salt);
      adm.salt = salt; adm.hash = hash; await setJson('admin.json', adm);
      await clearPrefix('sessions/');
      return json({ ok: true, message: '密码已修改，请重新登录' });
    }
    if (m === 'POST' && p === '/api/admin/logout') {
      await del('sessions/' + a.token + '.json');
      return json({ ok: true });
    }
  }
  if (p.startsWith('/api/')) return json({ error: '接口不存在' }, 404);
  return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
export async function onRequest(context) {
  try { return await handle(context.request, context); }
  catch (e) {
    console.error('[campus-gate-edgeone]', e && (e.stack || e));
    const storageErrors = {
      RATE_LIMITED:'云存储请求过于频繁', CREDENTIAL_ERROR:'云存储授权暂时失败',
      MISSING_ENVIRONMENT:'云存储配置不可用', COS_ERROR:'云存储访问失败',
      QUOTA_EXCEEDED:'云存储配额超限', STORE_NOT_FOUND:'云存储未连接'
    };
    // A denied GET can arrive as COS 403 even when the platform reports an
    // egress quota. Inspect only the cached quota flags, never serialize credentials.
    let quota;
    if (e?.code === 'COS_ERROR' && e.statusCode === 403) {
      try {
        const manager = store().cosClient?.credentialManager;
        const flags = await manager?.getCredential();
        if (flags?.writeAllowed === false) quota = flags.writeDeniedReason;
      } catch {}
    }
    let code = e?.code;
    if (code==='CREDENTIAL_ERROR' && /quota exceeded/i.test(e.message)) code='QUOTA_EXCEEDED';
    if (code==='CREDENTIAL_ERROR' && /rate limited/i.test(e.message)) code='RATE_LIMITED';
    if (Object.hasOwn(storageErrors,code)) {
      const reason=['storage','complex-operations','egress','simple-operations'].includes(e.reason || quota)?(e.reason || quota):undefined;
      if (reason==='egress') return json({error:'云存储下行流量已超出套餐额度，数据暂时无法读取',code:'QUOTA_EXCEEDED',reason},503);
      if (code==='COS_ERROR' && e.statusCode===403) {
        const detail=String(e.message).match(/<Code>([a-zA-Z0-9]{1,48})<\/Code>/)?.[1];
        return json({error:'云存储拒绝访问，请检查项目存储权限与用量',code,detail,reason,upstreamStatus:403},503);
      }
      return json({ error:storageErrors[code], code, reason, upstreamStatus:Number.isInteger(e.statusCode)?e.statusCode:undefined },503);
    }
    const status = (e && e.status) || 500;
    return json({ error: status === 500 ? '服务器内部错误' : String(e.message || '请求失败') }, status);
  }
}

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
