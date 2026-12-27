/* v55-MAX · 联网入校登记门 (campus gate)
   Calls the platform server for registration and admission state.
   - default: admin allowAll=true and every new entry allowed=true
   - admin can pause everyone (global) or one student (personal)
   - when access is revoked, the overlay returns within ~5s and keyboard input is blocked.
*/
(() => {
  const gate = document.getElementById('campusGate');
  if (!gate) return;
  window.__campusGateLocked = true;
  document.body.classList.add('campus-gate-locked');
  const $ = id => document.getElementById(id);
  const loginView = $('cgLoginView'), blockedView = $('cgBlockedView');
  const form = $('cgForm'), submit = $('cgSubmit'), err = $('cgErr');
  const nameInput = $('cgName'), classInput = $('cgClass'), urlInput = $('cgUrl'), urlRow = $('cgUrlRow');
  const blockedText = $('cgBlockedText'), who = $('cgWho'), blockErr = $('cgBlockErr');
  const readStore = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const writeStore = (k, v) => { try { if (v === '') localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} };
  const isWeb = () => location.protocol === 'http:' || location.protocol === 'https:';
  const DEFAULT_BASE = window.__CAMPUS_PLATFORM_URL || 'http://127.0.0.1:8787';
  let baseFromStore = readStore('campusPlatformUrl') || DEFAULT_BASE;
  let token = readStore('campusGateToken');
  let savedName = readStore('campusGateName'), savedClass = readStore('campusGateClass');
  let busy = false;
  let checking = false;
  let lastAccess = null;
  const notice = $('campusNotice'), noticeText = $('campusNoticeText');

  nameInput.value = savedName; classInput.value = savedClass;
  urlInput.value = isWeb() ? location.origin : baseFromStore;
  urlRow.style.display = isWeb() ? 'none' : 'block';

  function baseUrl() {
    if (isWeb()) return location.origin;
    let u = (urlInput.value || '').trim().replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(u)) u = 'http://' + u;
    return u.replace(/\/+$/, '');
  }
  function setErr(el, msg, ok) { if (!el) return; el.textContent = msg || ''; el.classList.toggle('ok', !!ok); }
  function setBusy(on) { busy = on; submit.disabled = on; submit.textContent = on ? '正在联网登记…' : '联网登记并进入校园 →'; $('cgRetry').disabled = on; $('cgSwitch').disabled = on; }
  function unlockGate() {
    gate.hidden = true;
    window.__campusGateLocked = false;
    document.body.classList.remove('campus-gate-locked');
  }
  function lockGate(view, message) {
    gate.hidden = false;
    window.__campusGateLocked = true;
    document.body.classList.add('campus-gate-locked');
    loginView.hidden = view !== 'login';
    blockedView.hidden = view !== 'blocked';
    if (message && view === 'blocked') setErr(blockErr, message, false);
    if (document.pointerLockElement) document.exitPointerLock?.();
  }
  function showBlocked(data) {
    lastAccess = { allowed: data.allowed, allowAll: data.allowAll, reason: data.reason || null, name: data.name, className: data.className, id: data.id };
    blockedText.textContent = data.reason === 'global'
      ? '管理员已暂时暂停所有人的进入权限，请稍后再试。'
      : '管理员暂时关闭了你的个人进入权限，请等待管理员重新允许。';
    who.textContent = (data.name ? '已登记：' + data.name : '') + (data.className ? ' · ' + data.className : '');
    setErr(blockErr, '', false);
    lockGate('blocked');
  }
  function acceptAccess(data) {
    lastAccess = { allowed: data.allowed, allowAll: data.allowAll, reason: data.reason || null, name: data.name, className: data.className, id: data.id };
    if (data.allowed) {
      savedName = data.name || savedName; savedClass = data.className || savedClass;
      writeStore('campusGateName', savedName); writeStore('campusGateClass', savedClass);
      setErr(err, '', false); setErr(blockErr, '', false);
      unlockGate();
      return true;
    }
    showBlocked(data);
    return false;
  }
  async function request(path, opts) {
    const o = opts || {};
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
    try {
      const res = await fetch(baseUrl() + path, Object.assign({}, o, { signal: ctrl ? ctrl.signal : undefined, cache: 'no-store' }));
      let data = null;
      try { data = await res.json(); } catch (e) {}
      if (!res.ok) { const e = new Error((data && data.error) || ('平台返回 ' + res.status)); e.status = res.status; throw e; }
      return data || {};
    } catch (e) {
      if (e && (e.name === 'AbortError')) throw new Error('连接登录平台超时，请检查网络或平台地址');
      if (e && e.status) throw e;
      throw new Error('无法连接登录平台（' + baseUrl() + '）。请确认平台服务已启动、地址正确、设备在同一网络。');
    } finally { if (timer) clearTimeout(timer); }
  }
  function showAnnouncement(data) {
    const text = data && typeof data.text === 'string' ? data.text.trim() : '';
    if (!notice || !noticeText) return;
    noticeText.textContent = text;
    notice.hidden = !text;
    window.__campusAnnouncement = text;
  }
  async function refreshAnnouncement() {
    try { showAnnouncement(await request('/api/announcement')); } catch (e) {}
  }
  async function checkAccess(manual) {
    if (!token || busy || checking) return;
    checking = true;
    try {
      const data = await request('/api/access?token=' + encodeURIComponent(token));
      if (gate.hidden) {
        if (!data.allowed) showBlocked(data); // revoked while playing: lock immediately
        else lastAccess = data;
      } else {
        acceptAccess(data);
        if (manual && data.allowed) setErr(err, '', false);
      }
    } catch (e) {
      if (e.status === 401 || e.status === 404) {
        token = ''; writeStore('campusGateToken', '');
        $('cgErr').textContent = '上次登记已失效，请重新填写姓名和班级。';
        lockGate('login');
      } else if (manual) {
        setErr(gate.hidden ? blockErr : err, e.message || String(e), false);
      } else if (!gate.hidden) {
        // server temporarily unreachable while gate is open: show why, but leave buttons available
        setErr(blockedView.hidden ? err : blockErr, e.message || String(e), false);
      }
    } finally { checking = false; }
  }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const name = nameInput.value.trim().replace(/\s+/g, ' '), className = classInput.value.trim().replace(/\s+/g, ' ');
    if (!name || !className) { setErr(err, '请先填写姓名和班级。'); return; }
    if (name.length > 24 || className.length > 24) { setErr(err, '姓名和班级请控制在 24 个字以内。'); return; }
    if (!isWeb()) {
      if (!/^https?:\/\//i.test(urlInput.value.trim())) { setErr(err, '平台地址需要以 http:// 或 https:// 开头。'); return; }
      baseFromStore = baseUrl(); writeStore('campusPlatformUrl', baseFromStore);
    }
    setErr(err, '正在提交登记并连接平台…', true); setBusy(true);
    try {
      const data = await request('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, className }) });
      token = data.token; writeStore('campusGateToken', token);
      savedName = data.name || name; savedClass = data.className || className;
      writeStore('campusGateName', savedName); writeStore('campusGateClass', savedClass);
      setErr(err, '', false);
      acceptAccess(data);
    } catch (e) {
      setErr(err, (e.message || '登记失败') + ' 请检查设置后重试。', false);
    } finally { setBusy(false); }
  });
  $('cgRetry').addEventListener('click', () => checkAccess(true));
  $('cgSwitch').addEventListener('click', () => {
    token = ''; writeStore('campusGateToken', ''); lastAccess = null;
    setErr(blockErr, '', false); setErr(err, '', false);
    lockGate('login'); nameInput.focus();
  });
  // A token may be supplied in the page URL (e.g. automated tests or admin-issued links); remove it from the address bar afterwards.
  try {
    const q = new URLSearchParams(location.search);
    const supplied = q.get('gateToken') || q.get('token');
    if (supplied) {
      token = supplied; writeStore('campusGateToken', token);
      q.delete('gateToken'); q.delete('token');
      const qs = q.toString();
      history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    }
  } catch (e) {}
  if (token) {
    setErr(err, '正在校验入校登记…', true);
    checkAccess(false);
  } else {
    lockGate('login');
  }
  setInterval(() => { if (token && !document.hidden) checkAccess(false); }, 5000);
  refreshAnnouncement();
  setInterval(() => { if (!document.hidden) refreshAnnouncement(); }, 5000);
  // expose a tiny read-only state for diagnostics / tests (never the token)
  window.__campusGateState = () => ({ locked: !!window.__campusGateLocked, lastAccess, hasToken: !!token, base: baseUrl() });
})();
