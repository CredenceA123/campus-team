/* v55-MAX · 独立背景音乐：使用自己的 HTMLAudioElement，不接入游戏音效的 WebAudio 总线。
   因此「音效开/关」不会暂停音乐，「音乐开/关」也不会关闭风声、脚步和球声。 */
(() => {
  const btn = document.getElementById('musicBtn');
  if (!btn) return;
  const TRACK_TITLE = '三班王强 · 青涩的时光';
  let track = null, on = false, loading = false;
  btn.title = '背景音乐：' + TRACK_TITLE + '（独立开关，不影响游戏音效）';
  function paint() {
    btn.textContent = on ? '音乐开' : loading ? '音乐加载…' : '音乐关';
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', '背景音乐' + (on ? '开' : '关') + '：' + TRACK_TITLE);
  }
  function ensureTrack() {
    if (track) return track;
    track = new Audio(window.__CAMPUS_MUSIC_SRC || '');
    track.loop = true;
    track.preload = 'auto';
    track.volume = .42;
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
        await a.play();
        on = true; loading = false; paint();
      } catch (err) {
        on = false; loading = false;
        btn.textContent = '音乐被阻止';
        btn.title = '浏览器阻止了播放，请再点一次音乐按钮：' + (err && err.message ? err.message : '');
        setTimeout(() => { if (!on && !loading) { btn.textContent = '音乐关'; btn.title = '背景音乐：' + TRACK_TITLE + '（独立开关，不影响游戏音效）'; } }, 1800);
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
  paint();
})();
