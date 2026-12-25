// Reads and fills forms, only in frames inside Njia's tab and in tabs opened
// from it. It never presses a site's send button.

const NJIA = chrome.runtime.getManifest().content_scripts[0].matches
const isNjia = (url) => NJIA.some((m) => (url || '').startsWith(m.slice(0, -1)))

// Sites whose rules only let people apply in person, and the checks that a
// person is there, are left alone.
const LEAVE = /(^|\.)((linkedin|indeed|glassdoor|facebook|instagram|twitter|x|ziprecruiter|monster)\.(com|co\.[a-z]+|[a-z]{2,3})|recaptcha\.net|hcaptcha\.com|challenges\.cloudflare\.com|arkoselabs\.com)$/i

// Which tabs came from which Njia tab. The worker stops when idle, so it's
// kept in the browser until it closes.
const opened = async () => (await chrome.storage.session.get('opened')).opened ?? {}
const setOpened = (opened) => chrome.storage.session.set({ opened })

const within = (promise, ms) => Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(null), ms))])

// A whole page checking that a person is there. Nothing runs in it: the form
// comes after the person has passed.
const isCheck = (tab) => /[?&]__cf_chl_/.test(tab?.url || '') || /^(just a moment|attention required)/i.test(tab?.title || '')

/** Runs func in every frame of a tab, or in one. Frames that refuse are skipped. */
async function run(tabId, frameIds, func, args = []) {
  const target = frameIds ? { tabId, frameIds } : { tabId, allFrames: true }
  try {
    if (isCheck(await chrome.tabs.get(tabId))) return []
    await within(chrome.scripting.executeScript({ target, files: ['page.js'], injectImmediately: true }), 8_000)
    return (await within(chrome.scripting.executeScript({ target, func, args, injectImmediately: true }), 90_000)) ?? []
  } catch {
    return []
  }
}

const readFrame = async (njia, leave) => {
  if (njia.some((m) => location.href.startsWith(m.slice(0, -1))) || new RegExp(leave, 'i').test(location.hostname)) return null
  // Njia needs the questions, not the rest of the page.
  const { url, title, heading, fields, next, submit, password } = await globalThis.njiaPage.read()
  return { url, title, heading, fields, next, submit, password }
}

const score = (page) => (!page || (!page.next && !page.submit) ? 0 : page.fields.length + (page.fields.some((f) => f.kind === 'file') ? 100 : 0))

/** The fullest form in the Njia tab's frames and the tabs opened from it, newest tab first. */
async function read(njiaTab, only) {
  const from = await opened()
  const tabs = Object.keys(from).map(Number).filter((id) => from[id] === njiaTab)
  const look = only ? tabs.filter((id) => id === only) : [...tabs.sort((a, b) => b - a), njiaTab]
  let best = null
  for (const tabId of look) {
    for (const { frameId, result } of await run(tabId, null, readFrame, [NJIA, LEAVE.source])) {
      if (score(result) > (best ? score(best.page) : 0)) best = { at: { tabId, frameId, url: result.url }, page: result }
    }
  }
  return best
}

const fillFrame = async (url, answers) => (location.href === url ? globalThis.njiaPage.fill(answers) : null)

async function fill(njiaTab, at, answers) {
  if (at.tabId !== njiaTab && (await opened())[at.tabId] !== njiaTab) return null
  const [done] = await run(at.tabId, [at.frameId], fillFrame, [at.url, answers])
  if (done?.result && at.tabId !== njiaTab) await chrome.action.setBadgeText({ tabId: at.tabId, text: '✓' }).catch(() => {})
  return done?.result ?? null
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  const tab = sender.tab?.id
  if (tab === undefined || sender.frameId !== 0 || !isNjia(sender.url)) return
  const work = {
    // A new application: forget the tabs of the last one.
    start: async () => setOpened(Object.fromEntries(Object.entries(await opened()).filter(([, njia]) => njia !== tab))),
    read: () => read(tab, message.at?.tabId),
    fill: () => fill(tab, message.at, message.answers),
  }[message.type]
  if (!work) return
  work().then((r) => reply(r ?? null), () => reply(null))
  return true
})

chrome.tabs.onCreated.addListener(async (tab) => {
  if (tab.openerTabId === undefined) return
  const from = await opened()
  const opener = await chrome.tabs.get(tab.openerTabId).catch(() => null)
  // A form often opens one more tab: that one belongs to Njia too.
  const njia = from[tab.openerTabId] ?? (isNjia(opener?.url) ? tab.openerTabId : undefined)
  if (njia !== undefined) await setOpened({ ...from, [tab.id]: njia })
})

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const from = await opened()
  if (!(tabId in from)) return
  delete from[tabId]
  await setOpened(from)
})

const tell = async (tabId, type) => {
  const njia = (await opened())[tabId]
  if (njia === undefined) return false
  await chrome.tabs.sendMessage(njia, { type, at: { tabId } }, { frameId: 0 }).catch(() => {})
  return true
}

chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  if (change.status === 'complete' && !isCheck(tab)) void tell(tabId, 'loaded')
})

// The toolbar button fills in the next page of a longer form.
chrome.action.onClicked.addListener(async (tab) => {
  if (!(await tell(tab.id, 'fill')) && !isNjia(tab.url)) await chrome.tabs.create({ url: 'https://njia.bvrdesign.africa/pipeline' })
})

// Njia may already be open when the extension is added.
chrome.runtime.onInstalled.addListener(async () => {
  for (const tab of await chrome.tabs.query({ url: NJIA.map((m) => m.replace(/:\d+(?=\/)/, '')) })) {
    if (isNjia(tab.url)) await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] }).catch(() => {})
  }
})
