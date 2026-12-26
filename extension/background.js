// Reads and fills forms, only in frames inside Njia's tab and in tabs opened
// from it. It presses a site's send button only while the user is playing their
// applications in Njia, and never passes a check that a person is there.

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
  const { url, title, heading, fields, next, submit, password, captcha, problems } = await globalThis.njiaPage.read()
  return { url, title, heading, fields, next, submit, password, captcha, problems }
}

const score = (page) => (!page || (!page.next && !page.submit) ? 0 : page.fields.length + (page.fields.some((f) => f.kind === 'file') ? 100 : 0))

/** The fullest form in the Njia tab's frames and the tabs opened from it, newest tab first. */
async function read(njiaTab, only) {
  const from = await opened()
  const tabs = Object.keys(from).map(Number).filter((id) => from[id] === njiaTab)
  const look = only ? [...tabs, njiaTab].filter((id) => id === only) : [...tabs.sort((a, b) => b - a), njiaTab]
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
  if (done?.result) await expect(njiaTab, at)
  if (done?.result && at.tabId !== njiaTab) await chrome.action.setBadgeText({ tabId: at.tabId, text: '✓' }).catch(() => {})
  return done?.result ?? null
}

// Forms Njia filled in that the user may send, by tab. Kept apart from
// `opened`, so starting on the next application doesn't lose them.
const filled = async () => (await chrome.storage.session.get('filled')).filled ?? {}
const setFilled = async (tabId, form) => {
  const { [tabId]: _, ...rest } = await filled()
  await chrome.storage.session.set({ filled: form ? { ...rest, [tabId]: form } : rest })
}

/** Watches a form's page, or the one it led to, for the site saying it arrived. */
async function listen(tabId, frameIds) {
  const form = (await filled())[tabId]
  if (!form) return
  // In Njia's own tab, only the frames are the employer's.
  const frames = frameIds ?? (tabId === form.njia ? (await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: () => 0 })).map((r) => r.frameId).filter((id) => id !== 0) : [0])
  if (!frames.length) return
  const target = { tabId, frameIds: frames }
  await chrome.scripting.executeScript({ target, files: ['page.js', 'sent.js'] })
  await chrome.scripting.executeScript({ target, func: (earlier) => globalThis.njiaSent?.(earlier), args: [Date.now() - (form.pressed ?? 0) < 10 * 60_000] })
}
async function expect(njiaTab, at) {
  await setFilled(at.tabId, { njia: njiaTab })
  await listen(at.tabId, [at.frameId]).catch(() => {})
}

/** It arrived: Njia records it, and the user goes back there. */
async function arrived(tabId) {
  const form = (await filled())[tabId]
  if (!form?.pressed) return
  await setFilled(tabId, null)
  await chrome.tabs.sendMessage(form.njia, { type: 'sent', at: { tabId } }, { frameId: 0 }).catch(() => {})
  if (tabId === form.njia) return
  await say(form.njia, tabId, { state: 'done', text: 'Sent. Taking you back to Njia.' }).catch(() => {})
  // Long enough to see what their page says. Its tab stays open.
  await new Promise((resolve) => setTimeout(resolve, 2500))
  const njia = await chrome.tabs.update(form.njia, { active: true })
  await chrome.windows.update(njia.windowId, { focused: true })
}

// Njia's own tab counts for the forms in its frames.
const mine = async (njiaTab, tabId) => tabId === njiaTab || (await opened())[tabId] === njiaTab

/** Njia shows this form in a frame. Tabs opened from the last one no longer count. */
async function frame(njiaTab) {
  await chrome.storage.session.set({ parents: Object.fromEntries(Object.entries(await parents()).filter(([, from]) => from !== njiaTab)) })
  return { tabId: njiaTab }
}

/** Opens a form beside Njia, so the user can watch it being filled in. */
async function show(njiaTab, url) {
  const { protocol, hostname } = new URL(url)
  if (!/^https?:$/.test(protocol) || isNjia(url) || LEAVE.test(hostname)) return null
  const from = await opened()
  let last = null
  for (const id of Object.keys(from).map(Number).filter((id) => from[id] === njiaTab)) last = (await chrome.tabs.get(id).catch(() => null)) ?? last
  const home = await chrome.windows.get((await chrome.tabs.get(njiaTab)).windowId)
  let tab
  if (last && last.windowId !== home.id) tab = await chrome.tabs.create({ windowId: last.windowId, url })
  else {
    const width = Math.round(home.width * 0.62)
    // Chrome refuses a place that's mostly off the screen, so let it choose then.
    const beside = await chrome.windows
      .create({ url, focused: true, top: home.top, height: home.height, width, left: home.left + home.width - width })
      .catch(() => chrome.windows.create({ url, focused: true }))
    tab = beside.tabs[0]
  }
  await setOpened({ ...(await opened()), [tab.id]: njiaTab })
  return { tabId: tab.id }
}

const pressFrame = async (url, id) => location.href === url && globalThis.njiaPage.press(id)
const givenFrame = async (url) => (location.href === url ? globalThis.njiaPage.given() : null)
const keep = (njiaTab, tabId, fields) => fields?.length && chrome.tabs.sendMessage(njiaTab, { type: 'answers', at: { tabId }, fields }, { frameId: 0 }).catch(() => {})
async function press(njiaTab, at, id) {
  if (!(await mine(njiaTab, at.tabId))) return false
  // The user may have put some answers right before letting Njia go on.
  await keep(njiaTab, at.tabId, (await run(at.tabId, [at.frameId], givenFrame, [at.url]))[0]?.result)
  return !!(await run(at.tabId, [at.frameId], pressFrame, [at.url, id]))[0]?.result
}

const lookFrame = async (njia, leave, ids) =>
  njia.some((m) => location.href.startsWith(m.slice(0, -1))) || !/^https?:/.test(location.href) || new RegExp(leave, 'i').test(location.hostname) ? null : globalThis.njiaPage.look(ids)
const look = async (tabId, ids = []) => (await run(tabId, null, lookFrame, [NJIA, LEAVE.source, ids])).map((r) => r.result).filter(Boolean)

const parents = async () => (await chrome.storage.session.get('parents')).parents ?? {}

// What Njia is doing, by the tab it started in.
const statuses = async () => (await chrome.storage.session.get('statuses')).statuses ?? {}

/** The tab a tab was opened from, and the one before that, up to Njia. */
const lineOf = (id, up) => {
  const line = []
  for (let at = id; at !== undefined && line.length < 20; at = up[at]) line.push(at)
  return line
}

/** Draws the panel on a tab. A security check's page is left alone. */
async function draw(tabId) {
  const [all, up, tab] = [await statuses(), await parents(), await chrome.tabs.get(tabId).catch(() => null)]
  const from = lineOf(tabId, up).find((id) => all[id])
  if (!tab || from === undefined || isNjia(tab.url) || isCheck(tab)) return
  await within(chrome.scripting.executeScript({ target: { tabId }, files: ['panel.js'], injectImmediately: true }).then(() =>
    chrome.scripting.executeScript({ target: { tabId }, func: (s) => globalThis.njiaPanel?.(s), args: [all[from]], injectImmediately: true })), 5_000).catch(() => {})
}

async function say(njiaTab, root, status) {
  // Inside Njia, the app shows this itself.
  if (root === njiaTab || !(await mine(njiaTab, root)) || !status) return null
  await chrome.storage.session.set({ statuses: { ...(await statuses()), [root]: status } })
  const [from, up] = [await opened(), await parents()]
  await Promise.all(Object.keys(from).map(Number).filter((id) => from[id] === njiaTab && lineOf(id, up).includes(root)).map(draw))
  return true
}

/** What's on a tab and those opened from it, newest first, while the user is busy there. Null once they're all closed. */
async function watch(njiaTab, root, ids) {
  const [from, up] = [await opened(), await parents()]
  const under = (id) => {
    for (let at = id, n = 0; at !== undefined && n < 20; at = up[at], n++) if (at === root) return true
    return false
  }
  const seen = []
  const tabs = Object.keys(from).map(Number).filter((id) => from[id] === njiaTab && under(id)).sort((a, b) => b - a)
  for (const tabId of root === njiaTab ? [...tabs, njiaTab] : tabs) {
    const tab = await chrome.tabs.get(tabId).catch(() => null)
    if (!tab) continue
    // Njia needs to know what kind of page it is, not what it says.
    const pages = (await look(tabId, ids)).map(({ text, ...page }) => page)
    seen.push({ tabId, check: isCheck(tab), loading: tab.status !== 'complete', pages })
  }
  return seen.length ? seen : null
}

async function focus(njiaTab, tabId) {
  if (!(await mine(njiaTab, tabId))) return null
  const tab = await chrome.tabs.update(tabId, { active: true })
  await chrome.windows.update(tab.windowId, { focused: true })
  return true
}

const THANKS = /thank(s| you)[^.!]{0,40}(appl(y|ying|ication)|interest|submi|response)|application[^.!]{0,30}(received|submitted|sent|complete)|(received|submitted|sent) your (application|cv|response)|successfully (submitted|applied|sent)|your response has been recorded|we.ll be in touch/gi
const ALREADY = /already (applied|submitted)/i

/** Presses send once, then waits for the site to say what became of it. */
async function send(njiaTab, at, id) {
  // Njia presses it and sees for itself what comes of it.
  await setFilled(at.tabId, null)
  const before = (await look(at.tabId)).map((p) => p.text).join(' ')
  if (!(await press(njiaTab, at, id))) return { status: 'blocked', reason: 'The page changed before it was sent.' }
  let until = Date.now() + 25_000
  let asked = false
  let complained = false
  while (Date.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, 1200))
    const tab = await chrome.tabs.get(at.tabId).catch(() => null)
    if (!tab) break
    const pages = await look(at.tabId)
    const text = pages.map((p) => p.text).join(' ')
    if ([...text.matchAll(THANKS)].some(([m]) => !before.includes(m))) return { status: 'sent' }
    if (pages.some((p) => p.url !== at.url && !p.controls && /thank|success|confirm|submitted|complete/i.test(new URL(p.url).pathname))) return { status: 'sent' }
    if (ALREADY.test(text) && !ALREADY.test(before)) return { status: 'blocked', final: true, reason: 'Their site says you’ve already applied.' }
    if (pages.some((p) => p.captcha) || isCheck(tab)) {
      // Only the person can pass this, so ask, and give them time.
      if (!asked) {
        asked = true
        until = Date.now() + 150_000
        await focus(njiaTab, tab.id).catch(() => {})
        await chrome.tabs.sendMessage(njiaTab, { type: 'person', at: { tabId: tab.id } }, { frameId: 0 }).catch(() => {})
      }
      continue
    }
    const problem = pages.find((p) => p.controls && p.problems.length)?.problems.slice(0, 2).join('; ')
    // Said twice, so it isn't a message that comes and goes.
    if (problem && complained) return { status: 'blocked', reason: `Their form says: ${problem}` }
    complained = !!problem
  }
  return { status: 'unsure' }
}

/** Picks up a new version: from the store, or from the folder it was loaded from. */
async function update() {
  if (chrome.runtime.getManifest().update_url) await chrome.runtime.requestUpdateCheck()
  else setTimeout(() => chrome.runtime.reload(), 200)
  return true
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  const tab = sender.tab?.id
  if (tab !== undefined && message.type === 'choice' && ['continue', 'skip'].includes(message.choice)) {
    // Pressed on the panel, for Njia to act on.
    void opened().then((from) => from[tab] !== undefined && chrome.tabs.sendMessage(from[tab], { type: 'choice', choice: message.choice, at: { tabId: tab } }, { frameId: 0 }).catch(() => {}))
    return
  }
  if (tab !== undefined && message.type === 'pressed') {
    void filled().then((forms) => forms[tab] && setFilled(tab, { ...forms[tab], pressed: Date.now() }))
    return
  }
  if (tab !== undefined && message.type === 'answers') {
    void filled().then((forms) => forms[tab] && keep(forms[tab].njia, tab, message.fields))
    return
  }
  if (tab !== undefined && message.type === 'sent') {
    void arrived(tab).catch(() => {})
    return
  }
  if (tab === undefined || sender.frameId !== 0 || !isNjia(sender.url)) return
  const work = {
    // A new application: forget the tabs of the last one.
    start: async () => setOpened(Object.fromEntries(Object.entries(await opened()).filter(([, njia]) => njia !== tab))),
    read: () => read(tab, message.at?.tabId),
    fill: () => fill(tab, message.at, message.answers),
    frame: () => frame(tab),
    show: () => show(tab, message.url),
    watch: () => watch(tab, message.at.tabId, message.ids ?? []),
    status: () => say(tab, message.at.tabId, message.status),
    update,
    focus: () => focus(tab, message.at.tabId),
    // The frame inside Njia shows another page.
    landed: () => listen(tab),
    press: () => press(tab, message.at, message.press),
    send: () => send(tab, message.at, message.press),
    close: async () => (message.at.tabId !== tab && (await mine(tab, message.at.tabId)) ? chrome.tabs.remove(message.at.tabId) : null),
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
  if (njia === undefined) return
  await chrome.storage.session.set({ parents: { ...(await parents()), [tab.id]: tab.openerTabId } })
  await setOpened({ ...from, [tab.id]: njia })
})

chrome.tabs.onRemoved.addListener(async (tabId) => {
  if ((await filled())[tabId]) await setFilled(tabId, null)
  const from = await opened()
  if (!(tabId in from)) return
  delete from[tabId]
  await setOpened(from)
  const { [tabId]: _, ...left } = await statuses()
  await chrome.storage.session.set({ statuses: left })
})

const tell = async (tabId, type) => {
  const njia = (await opened())[tabId]
  if (njia === undefined) return false
  await chrome.tabs.sendMessage(njia, { type, at: { tabId } }, { frameId: 0 }).catch(() => {})
  return true
}

chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  if (change.status !== 'complete' || isCheck(tab)) return
  void draw(tabId)
  if (!isNjia(tab.url)) void listen(tabId).catch(() => {})
  void tell(tabId, 'loaded')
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
