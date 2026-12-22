/* v55-MAX · 独立背景音乐：使用自己的 HTMLAudioElement，不接入游戏音效的 WebAudio 总线。
   因此「音效开/关」不会暂停音乐，「音乐开/关」也不会关闭风声、脚步和球声。
   音量滑块 0–100% 只作用于这个 Audio 元素，默认 42%，用 localStorage 记住。 */
(() => {
  const btn = document.getElementById('musicBtn');
  if (!btn) return;
  const TRACK_TITLE = '三班王强 · 青涩的时光';
  const vol = document.getElementById('musicVol');
  const volVal = document.getElementById('musicVolVal');
  let track = null, on = false, loading = false;
  function loadVolume() {
    try { const v = parseFloat(localStorage.getItem('campusMusicVolume')); if (Number.isFinite(v)) return Math.min(1, Math.max(0, v)); } catch (e) {}
    return .42;
  }
  let volume = loadVolume();
  function paintVolume() {
    const pct = Math.round(volume * 100);
    if (vol) { vol.value = String(pct); vol.style.setProperty('--p', pct + '%'); vol.setAttribute('aria-valuetext', pct + '%'); }
    if (volVal) volVal.textContent = pct + '%';
    btn.title = '背景音乐：' + TRACK_TITLE + ' · 音量 ' + pct + '%（独立开关，不影响游戏音效）';
  }
  function paint() {
    btn.textContent = on ? '音乐开' : loading ? '音乐加载…' : '音乐关';
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', '背景音乐' + (on ? '开' : '关') + '：' + TRACK_TITLE + '，音量 ' + Math.round(volume * 100) + '%');
  }
  function ensureTrack() {
    if (track) return track;
    track = new Audio(window.__CAMPUS_MUSIC_SRC || '');
    track.loop = true;
    track.preload = 'auto';
    track.volume = volume;
    track.addEventListener('error', () => {
      loading = false; on = false;
      btn.textContent = '音乐不可用';
      btn.title = '音乐文件加载失败；游戏音效不受影响';
    });
    return track;
  }
  async function setMusic(next) {
    if (next) {
      if (!window.__CAMPUS_MUSIC_SRC) return;
      loading = true; paint();
      const a = ensureTrack();
      try {
        a.volume = volume;
        await a.play();
        on = true; loading = false; paint();
      } catch (err) {
        on = false; loading = false;
        btn.textContent = '音乐被阻止';
        btn.title = '浏览器阻止了播放，请再点一次音乐按钮：' + (err && err.message ? err.message : '');
        setTimeout(() => { if (!on && !loading) { btn.textContent = '音乐关'; paintVolume(); paint(); } }, 1800);
      }
      btn.blur();
    } else {
      if (track) track.pause();
      on = false; loading = false; paint(); btn.blur();
    }
  }
  btn.addEventListener('click', e => {
    e.preventDefault(); e.stopPropagation();
    if (!loading) setMusic(!on);
  });
  if (vol) vol.addEventListener('input', e => {
    e.stopPropagation();
    volume = Math.min(1, Math.max(0, Number(vol.value) / 100));
    if (track) track.volume = volume;
    paintVolume(); paint();
    try { localStorage.setItem('campusMusicVolume', String(volume)); } catch (err) {}
  });
  // don't let dragging the slider fall through to canvas controls
  if (vol) vol.addEventListener('pointerdown', e => e.stopPropagation());
  paintVolume(); paint();
})();
