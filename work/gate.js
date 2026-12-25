/* 介休一中 · 校园打卡模块（已移除入校登记门，所有人直接进入校园） */
(() => {
  window.__campusGateLocked = false;
  window.__campusAerialAllowed = true;
  document.body.classList.remove('campus-gate-locked');

  const dlg = document.getElementById('checkinDlg');
  const openBtn = document.getElementById('checkinBtn');
  const closeBtn = document.getElementById('ckClose');
  const form = document.getElementById('ckForm');
  const nameInput = document.getElementById('ckName');
  const classInput = document.getElementById('ckClass');
  const msgInput = document.getElementById('ckMessage');
  const submitBtn = document.getElementById('ckSubmit');
  const msgBox = document.getElementById('ckMsg');
  const listEl = document.getElementById('ckList');
  const countEl = document.getElementById('ckCount');
  const refreshBtn = document.getElementById('ckRefresh');

  const isWeb = () => location.protocol === 'http:' || location.protocol === 'https:';
  const DEFAULT_BASE = window.__CAMPUS_PLATFORM_URL || 'http://127.0.0.1:8787';
  const apiBase = () => (isWeb() ? location.origin : DEFAULT_BASE.replace(/\/+$/, ''));

  const fmtTime = t => {
    if (!t) return '';
    const d = new Date(t);
    if (isNaN(d)) return '';
    return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
  };
  function setMsg(text, ok) {
    if (!msgBox) return;
    msgBox.textContent = text || '';
    msgBox.classList.toggle('ok', !!ok);
  }
  function renderList(items, total) {
    if (countEl) countEl.textContent = String(total ?? (items ? items.length : 0));
    if (!listEl) return;
    listEl.textContent = '';
    if (!items || !items.length) {
      const empty = document.createElement('div');
      empty.className = 'ck-empty';
      empty.textContent = '还没有打卡记录，来做第一个打卡的人吧！';
      listEl.appendChild(empty);
      return;
    }
    for (const item of items) {
      const card = document.createElement('div');
      card.className = 'ck-item';
      const top = document.createElement('div');
      top.className = 'ck-item-top';
      const who = document.createElement('div');
      who.className = 'ck-who';
      who.textContent = item.name;
      if (item.className) {
        const cls = document.createElement('span');
        cls.className = 'ck-cls';
        cls.textContent = item.className + '班';
        who.appendChild(cls);
      }
      const tm = document.createElement('span');
      tm.className = 'ck-time';
      tm.textContent = fmtTime(item.createdAt);
      top.append(who, tm);
      card.appendChild(top);
      if (item.message) {
        const p = document.createElement('p');
        p.className = 'ck-note-pub';
        p.textContent = item.message;
        card.appendChild(p);
      } else if (item.hasPendingMessage) {
        const p = document.createElement('p');
        p.className = 'ck-note-pending';
        p.textContent = '附有留言 · 等待管理员审核后展示';
        card.appendChild(p);
      }
      listEl.appendChild(card);
    }
  }
  async function loadCheckins() {
    try {
      const r = await fetch(apiBase() + '/api/checkins', { cache: 'no-store' });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || ('读取失败 ' + r.status));
      renderList(data.checkins || [], data.total || 0);
    } catch (e) {
      if (listEl && !listEl.children.length) {
        listEl.textContent = '';
        const err = document.createElement('div');
        err.className = 'ck-empty';
        err.textContent = '暂时无法加载打卡记录，请稍后点击刷新。';
        listEl.appendChild(err);
      }
    }
  }

  window.__isCheckinOpen = () => !!(dlg && dlg.open);
  window.__campusGateState = () => ({ locked: false, aerialEnabled: window.__campusAerialAllowed !== false });
  window.__campusApplyAerialAccess = function (flag) {
    window.__campusAerialAllowed = flag === undefined ? true : flag !== false;
  };

  function openCheckin() {
    if (!dlg) return;
    if (typeof rtOpenPanel === 'function') rtOpenPanel(false);
    if (document.pointerLockElement) try { document.exitPointerLock(); } catch (e) {}
    try { if (typeof stop === 'function') stop(); } catch (e) {}
    try { if (typeof cancelTour === 'function') cancelTour(); } catch (e) {}
    setMsg('', false);
    if (!dlg.open) dlg.showModal();
    loadCheckins();
    try { rtUpdateHint(); } catch (e) {}
    if (nameInput) setTimeout(() => nameInput.focus(), 40);
  }
  function closeCheckin() { if (dlg && dlg.open) dlg.close(); }

  if (openBtn) openBtn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); openCheckin(); });
  if (closeBtn) closeBtn.addEventListener('click', closeCheckin);
  if (refreshBtn) refreshBtn.addEventListener('click', () => loadCheckins());
  if (dlg) {
    dlg.addEventListener('click', e => { if (e.target === dlg) closeCheckin(); });
    dlg.addEventListener('close', () => { try { rtUpdateHint(); } catch (e) {} });
  }
  if (classInput) {
    classInput.addEventListener('input', () => {
      const clean = classInput.value.replace(/[^\d]/g, '').slice(0, 3);
      if (classInput.value !== clean) classInput.value = clean;
    });
  }
  if (form) {
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const name = (nameInput.value || '').trim();
      const className = (classInput.value || '').trim();
      const message = (msgInput.value || '').trim();
      if (!/^[\u4e00-\u9fa5]{2,4}$/.test(name)) {
        setMsg('姓名仅允许输入 2–4 个汉字', false);
        nameInput.focus();
        return;
      }
      if (className && !/^\d{1,3}$/.test(className)) {
        setMsg('班级仅允许输入 1–3 位数字（可留空）', false);
        classInput.focus();
        return;
      }
      submitBtn.disabled = true;
      submitBtn.textContent = '提交中…';
      try {
        const r = await fetch(apiBase() + '/api/checkins', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, className, message })
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data.error || ('打卡失败 (' + r.status + ')'));
        setMsg(message ? '打卡成功！留言已提交，审核通过后将公开展示。' : '打卡成功！欢迎来到介休一中。', true);
        msgInput.value = '';
        await loadCheckins();
      } catch (err) {
        setMsg(err.message || '网络异常，请稍后重试', false);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '立即打卡';
      }
    });
  }
  // 后台同步航拍开关（不阻塞进入校园）
  if (isWeb()) {
    fetch(apiBase() + '/api/admin/status', { cache: 'no-store' })
      .then(r => r.json())
      .then(d => { if (d && typeof d.aerialEnabled === 'boolean') window.__campusAerialAllowed = d.aerialEnabled; })
      .catch(() => {});
  }
})();
