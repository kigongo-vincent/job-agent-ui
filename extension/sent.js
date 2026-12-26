// Notices when the user has sent a form that Njia filled in: they pressed send,
// and then the site said it arrived. Either alone isn't enough, since adverts
// thank people for their interest too. It presses and changes nothing.
globalThis.njiaSent ??= (() => {
  const SEND = /^(submit|send|apply|finish|complete|confirm)\b|submit (my |your |the )?(application|form)|send (my |your )?(application|cv)/i
  const ARRIVED = /thank(s| you) for (applying|(submitting|sending|completing)|your (application|submission|response))|\bapplication( has been| was| is)?( now)?( successfully)? (received|submitted|sent|complete)\b|(received|submitted|sent) your (application|cv|resume|résumé|response)|successfully (submitted|applied|sent)|your response has been recorded/i
  const words = () => document.body?.innerText || ''
  const fields = () => [...document.querySelectorAll('input:not([type=hidden], [type=search]), textarea, select')].filter((el) => el.getClientRects().length).length
  // Without a message Njia knows, its address can still say so.
  const thanked = (text) => ARRIVED.test(text) || (/thank(s| you)\b/i.test(text) && /thank|confirm|success|submitted/i.test(location.pathname))

  let pressed = false
  let before = ''
  let timer
  const tell = (type) => chrome.runtime.sendMessage({ type }).catch(() => {})
  const check = () => {
    const text = words()
    if (thanked(before) || !thanked(text) || fields() > 2) return
    clearInterval(timer)
    tell('sent')
  }
  const wait = () => {
    pressed = true
    clearInterval(timer)
    timer = setInterval(check, 1000)
  }
  document.addEventListener('click', (e) => {
    const b = e.isTrusted && e.composedPath().find((el) => el.matches?.('button, input[type=submit], [role=button]'))
    if (!b || !SEND.test((b.innerText || b.value || b.getAttribute('aria-label') || '').trim())) return
    before = words()
    wait()
    tell('pressed')
  }, true)

  // `earlier` says send was pressed on the page before this one.
  return (earlier) => {
    if (earlier && !pressed) wait()
  }
})()
