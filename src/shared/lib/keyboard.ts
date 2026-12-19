/**
 * iOS draws the on-screen keyboard over the page without resizing it. Publish how much
 * it covers as --kb, so bottom sheets can sit on top of it. (Android resizes the page
 * itself: see interactive-widget in index.html.)
 */
export function trackKeyboard() {
  const view = window.visualViewport
  if (!view) return
  const update = () => {
    const covered = window.innerHeight - view.height - view.offsetTop
    // Small gaps are the browser's own bars; pinch-zoom also shrinks the viewport.
    document.documentElement.style.setProperty('--kb', covered > 120 && view.scale < 1.05 ? `${Math.round(covered)}px` : '0px')
  }
  view.addEventListener('resize', update)
  view.addEventListener('scroll', update)
}
