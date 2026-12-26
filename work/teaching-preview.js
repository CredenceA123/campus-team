const openTeachingPreview = setInterval(() => {
  if (!window.ready || !rtState.introShown) return
  clearInterval(openTeachingPreview)
  rtEnterGame('aerial')
  teachingView.hidden = false
  focusTeaching(0)
}, 100)
