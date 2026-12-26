// Runs in Njia's own page and passes messages between it and the extension.
// Njia's page signs in and talks to its API; the extension never does.
;(() => {
  if (globalThis.njiaBridge) return
  globalThis.njiaBridge = true

  const tell = (message) => window.postMessage({ njia: 'extension', ...message }, location.origin)

  window.addEventListener('message', async (e) => {
    if (e.source !== window || e.origin !== location.origin || e.data?.njia !== 'page') return
    const { id, type, at, answers, url, press, ids, status } = e.data
    try {
      tell({ id, result: await chrome.runtime.sendMessage({ type, at, answers, url, press, ids, status }) })
    } catch {
      // The extension was updated or removed since this page opened.
      tell({ id, error: 'Refresh this page, then try again.' })
    }
  })

  chrome.runtime.onMessage.addListener((message) => tell({ event: message }))

  document.documentElement.dataset.njiaExtension = chrome.runtime.getManifest().version
  // Chrome updates a copy from its store by itself.
  if (chrome.runtime.getManifest().update_url) document.documentElement.dataset.njiaExtensionStore = ''
  tell({ event: { type: 'ready' } })
})()
