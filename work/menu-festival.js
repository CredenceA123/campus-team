// Main-menu film and in-game navigation. Keep the video off the startup path.
;(()=>{
 const film=$('campusFilm'), video=$('tourVideo'), error=$('tourError')
 const release=()=>{stop();if(document.pointerLockElement)document.exitPointerLock()}
 $('rtAerial').onclick=()=>{
  release()
  film.showModal()
  error.hidden=true
  if(!video.getAttribute('src'))video.src=location.protocol==='file:'?'../work/campus-tour.mp4':'/assets/campus-tour.mp4'
  video.currentTime=0
  video.play().catch(()=>{if(video.error)error.hidden=false})
 }
 video.onerror=()=>{error.hidden=false}
 $('closeFilm').onclick=()=>film.close()
 film.addEventListener('close',()=>{video.pause();$('rtAerial').focus()})
 $('gameAbout').onclick=()=>{release();$('aboutOpen').click()}
 $('menuBack').onclick=()=>{
  release()
  window.leaveVisit?.()
  cancelTour()
  window.__closeClassPc?.()
  rtOpenPanel(false)
  rtSetHudless(false)
  if($('musicBtn').getAttribute('aria-pressed')==='true')$('musicBtn').click()
  home(true)
  rtState.intro=true;rtState.introShown=true;rtState.started=false
  window.__rtBlockGameplay=true
  document.body.classList.remove('rt-started')
  rtSetIntroOverlay(true);rtUpdateHint()
  dirty=true
 }
})()
