// A small panel on the employer's page saying what Njia is doing there. It's
// outside the page's body and closed to its scripts, so it changes nothing on
// the form and the page can't press its buttons.
globalThis.njiaPanel ??= (() => {
  const CSS = `
    :host { all: initial }
    .box { position: fixed; right: 16px; bottom: 16px; z-index: 2147483647; box-sizing: border-box; width: min(340px, calc(100vw - 32px)); padding: 14px 16px; border-radius: 14px; background: #1b1e23; color: #f2f3f5; font: 14px/1.45 system-ui, sans-serif; box-shadow: 0 8px 30px rgb(0 0 0 / .35), 0 0 0 1px rgb(255 255 255 / .1) }
    .top { display: flex; align-items: center; gap: 8px }
    .name { font-weight: 650; color: #e5b84f }
    .step { flex: 1; color: #a7adb7; font-size: 12px }
    .hide { all: unset; cursor: pointer; padding: 2px 6px; border-radius: 6px; color: #a7adb7; font-size: 12px }
    .hide:hover, .hide:focus-visible { background: #2b2f36; color: #fff }
    .now { display: flex; gap: 10px; margin-top: 8px; overflow-wrap: anywhere }
    .dot { flex: none; box-sizing: border-box; width: 14px; height: 14px; margin-top: 3px; border-radius: 50%; background: #56c288 }
    .working .dot { background: none; border: 2px solid #4a4f58; border-top-color: #e5b84f; animation: turn .9s linear infinite }
    .paused .dot { background: #f0a35e }
    .paused { box-shadow: 0 8px 30px rgb(0 0 0 / .35), 0 0 0 2px #f0a35e }
    .do { display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px }
    .do button { all: unset; cursor: pointer; padding: 7px 12px; border-radius: 8px; font-weight: 600; font-size: 13px }
    .do .skip:hover { background: #2b2f36 }
    .do .auto { background: #2b2f36 }
    .do .auto:hover { background: #3a3f48 }
    .do .auto:only-child { background: #e5b84f; color: #1b1e23 }
    .do .go { background: #e5b84f; color: #1b1e23 }
    .do button:focus-visible { outline: 2px solid #fff }
    @keyframes turn { to { transform: rotate(1turn) } }
    @media (prefers-reduced-motion: reduce) { .working .dot { animation: none } }`
  const host = document.createElement('div')
  const root = host.attachShadow({ mode: 'closed' })
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(CSS)
  root.adoptedStyleSheets = [sheet]
  const make = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text })
  const button = (className, text, press) => {
    const b = make('button', className, text)
    b.type = 'button'
    b.addEventListener('click', (e) => e.isTrusted && press())
    return b
  }
  let last = ''
  let hidden = ''

  return ({ state, text, step, go, auto }) => {
    const said = JSON.stringify([state, text, step, go, auto])
    if (said === last && host.isConnected) return
    last = said
    // Hidden stays hidden until the user is needed.
    if (hidden && state !== 'paused') return host.remove()
    hidden = ''
    const box = make('div', `box ${state}`)
    box.setAttribute('role', 'status')
    const top = make('div', 'top')
    top.append(make('span', 'name', 'Njia'), make('span', 'step', step || ''), button('hide', 'Hide', () => { hidden = said; host.remove() }))
    const now = make('div', 'now')
    now.append(make('span', 'dot'), make('span', '', text))
    box.append(top, now)
    const waiting = state === 'paused' && go
    if (waiting || auto) {
      const row = make('div', 'do')
      const say = (choice) => () => chrome.runtime.sendMessage({ type: 'choice', choice }).catch(() => {})
      if (waiting) row.append(button('skip', 'Skip this one', say('skip')))
      if (auto) row.append(button('auto', 'Auto', say('auto')))
      if (waiting) row.append(button('go', go, say('continue')))
      box.append(row)
    }
    root.replaceChildren(box)
    document.documentElement.append(host)
  }
})()
