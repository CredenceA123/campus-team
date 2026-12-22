/* v55-MAX · 环境白噪/风噪音量滑块（只改 canopy / wind，不改 master 音效总线与背景音乐）。 */
(() => {
  const slider = document.getElementById('ambientVol');
  if (!slider) return;
  const out = document.getElementById('ambientVolVal');
  function paint() {
    const pct = Math.round(ambientVolume * 100);
    slider.value = String(pct);
    slider.style.setProperty('--p', pct + '%');
    slider.setAttribute('aria-valuetext', pct + '%');
    if (out) out.textContent = pct + '%';
    slider.title = '常景环境白噪 / 雪景风噪音量（不影响脚步、球声和音乐）';
  }
  slider.addEventListener('input', e => {
    e.stopPropagation();
    ambientVolume = Math.min(1, Math.max(0, Number(slider.value) / 100));
    try { localStorage.setItem('campusAmbientVolume', String(ambientVolume)); } catch (err) {}
    paint(); syncCampusAudio();
  });
  slider.addEventListener('pointerdown', e => e.stopPropagation());
  paint();
})();
