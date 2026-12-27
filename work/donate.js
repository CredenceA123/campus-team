/* 打赏支持弹窗：完全自愿，不影响任何游戏功能。 */
(() => {
  const dlg = document.getElementById('donateDlg');
  const openBtn = document.getElementById('supportBtn');
  if (!dlg || !openBtn) return;
  const closeBtn = document.getElementById('donateClose');
  const doneBtn = document.getElementById('donateDone');
  const qr = document.getElementById('donateQrImg');
  const save = document.getElementById('donateSave');

  function syncQr() {
    if (!qr || !save) return;
    const src = qr.currentSrc || qr.src;
    if (src && src.indexOf('data:image') === 0) save.href = src;
  }
  function openDonate() {
    if (window.__campusGateLocked) return;
    if (typeof rtOpenPanel === 'function') rtOpenPanel(false);
    if (document.pointerLockElement) document.exitPointerLock?.();
    try { stop(); } catch (e) { }
    try { cancelTour(); } catch (e) { }
    if (!dlg.open) dlg.showModal();
    syncQr();
    try { rtUpdateHint(); } catch (e) { }
    if (doneBtn) doneBtn.focus({ preventScroll: true });
  }
  function closeDonate() { if (dlg.open) dlg.close(); }
  openBtn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); openDonate(); });
  if (closeBtn) closeBtn.addEventListener('click', closeDonate);
  if (doneBtn) doneBtn.addEventListener('click', closeDonate);
  dlg.addEventListener('click', e => { if (e.target === dlg) closeDonate(); });
  dlg.addEventListener('close', () => { try { rtUpdateHint(); } catch (e) { } });
  if (qr) {
    qr.addEventListener('load', syncQr);
    if (qr.complete) syncQr();
  }
  if (save) save.addEventListener('click', e => {
    if (!save.getAttribute('href') || save.getAttribute('href') === '#') { e.preventDefault(); syncQr(); }
  });
})();
