// Im Browser allein ist die Agentenverbindung simuliert. Über stdio steuert der Host nur den Prüftab.
const byId = (id) => document.getElementById(id)
const connected = location.hostname === 'studio.invalid' && typeof window.devCommand === 'function'
let permission = 'none',
  until = 0,
  mode = 'user',
  position = null
const revisions = { user: 1, test: 1 }
const revision = () => revisions[mode]
const viewport = { user: '0', test: '0' }
let loadSequence = 0
const route = /^#[a-z0-9-]+$/.test(location.hash) ? location.hash : connected ? '' : '#stil'
const base = connected ? 'https://draft.invalid/' : 'index.html'
// Nur die eigene file:-Demo lädt lokale Geschwisterdateien. Der MCP-Modus behält seine getrennten Ursprünge.
if (!connected && location.protocol === 'file:') {
  for (const name of ['userPage', 'testPage']) byId(name).sandbox.add('allow-same-origin')
}
function logEntry(text) {
  const item = document.createElement('li')
  item.textContent = text
  byId('log').prepend(item)
  while (byId('log').children.length > 24) byId('log').lastElementChild.remove()
}
function place() {
  const stage = byId('stage')
  stage.style.width = connected && mode === 'test' ? '100%' : viewport[mode] === '0' ? '100%' : viewport[mode] + 'px'
  byId('width').value = viewport[mode]
  byId('size').textContent =
    connected && mode === 'test'
      ? viewport.test + ' × 840 px · Aufnahme'
      : stage.clientWidth + ' × ' + stage.clientHeight + ' px'
  byId('file').textContent =
    (connected ? window.devEntry : 'index.html') +
    ' · ' +
    (mode === 'user' ? 'Nutzeransicht' : 'Prüftab') +
    ' · v' +
    revision()
  byId('testPage').style.width = viewport.test === '0' ? '100%' : viewport.test + 'px'
}
function clearMark() {
  position = null
  byId('pin').hidden = true
  byId('point').textContent = 'Ganze Ansicht'
  byId('mark').setAttribute('aria-pressed', 'false')
  byId('surface').hidden = true
}
function selectView(next) {
  if (next !== mode && byId('message').value.trim()) {
    byId('status').textContent = 'Sende oder lösche den Entwurf vor dem Ansichtswechsel.'
    return
  }
  mode = next
  byId('userPage').hidden = mode !== 'user'
  byId('testPage').hidden = mode !== 'test' || connected
  byId('capture').hidden = mode !== 'test' || !connected || permission === 'none'
  byId('reload').disabled = byId('width').disabled = byId('mark').disabled = connected && mode === 'test'
  byId('mine').setAttribute('aria-pressed', String(mode === 'user'))
  byId('test').setAttribute('aria-pressed', String(mode === 'test'))
  clearMark()
  place()
}
function showPermission() {
  const granted = permission !== 'none'
  byId('rights').textContent = granted
    ? (permission === 'test' ? 'Lesen und testen' : 'Nur beobachten') +
      ' · bis ' +
      new Date(until).toLocaleTimeString('de-DE')
    : 'Nicht freigegeben'
  byId('choices').hidden = granted
  byId('choices').style.display = granted ? 'none' : 'flex'
  byId('stop').hidden = !granted
}
async function grant(scope) {
  byId('observe').disabled = byId('allow').disabled = true
  const result = connected
    ? await window.devCommand({ kind: 'permission', scope }).catch(() => ({ reason: 'unavailable' }))
    : { until: Date.now() + 900000 }
  byId('observe').disabled = byId('allow').disabled = false
  if (result.reason) {
    byId('status').textContent = 'Freigabe nicht verfügbar'
    return
  }
  permission = scope
  until = result.until
  if (scope === 'none') {
    byId('capture').removeAttribute('src')
    selectView('user')
  }
  if (connected) byId('test').disabled = scope === 'none'
  showPermission()
  logEntry(scope === 'none' ? 'Freigabe beendet' : 'Prüftab freigegeben · ' + byId('rights').textContent)
}
function refreshTest() {
  if (!connected) byId('testPage').src = base + '?load=' + ++loadSequence + route
}
function refreshUser() {
  byId('userPage').src = (connected ? 'https://user.invalid/' : base) + '?load=' + ++loadSequence + route
}
byId('connection').textContent = connected ? 'MCP verbunden' : 'Clickdummy · Simulation'
byId('test').disabled = connected
if (!connected) byId('send').textContent = 'Hinweis simulieren'
byId('mine').onclick = () => selectView('user')
byId('test').onclick = () => selectView('test')
byId('width').onchange = (e) => {
  viewport[mode] = e.target.value
  clearMark()
  place()
}
byId('observe').onclick = () => grant('observe')
byId('allow').onclick = () => grant('test')
byId('stop').onclick = () => grant('none')
byId('mark').onclick = () => {
  if (!byId('surface').hidden) return clearMark()
  byId('surface').hidden = false
  byId('mark').setAttribute('aria-pressed', 'true')
  byId('point').textContent = 'Klicke auf die gewünschte Stelle.'
}
byId('surface').onclick = (e) => {
  const r = e.currentTarget.getBoundingClientRect()
  const x = e.detail ? Math.round(((e.clientX - r.left) * 100) / r.width) : 50
  const y = e.detail ? Math.round(((e.clientY - r.top) * 100) / r.height) : 50
  position = { x, y, revision: revision(), width: Math.round(r.width), height: Math.round(r.height) }
  Object.assign(byId('pin').style, { left: x + '%', top: y + '%' })
  byId('pin').hidden = false
  byId('surface').hidden = true
  byId('mark').setAttribute('aria-pressed', 'false')
  byId('point').textContent = 'Markierung 1 · ' + x + ' % / ' + y + ' % · v' + revision()
  byId('message').focus()
}
byId('message').oninput = (e) => (byId('send').disabled = !e.target.value.trim())
byId('send').onclick = async () => {
  const text = byId('message').value.trim()
  if (!text) return
  byId('send').disabled = true
  const message = { kind: 'feedback', view: mode, revision: position?.revision ?? revision(), position, text }
  if (connected) {
    const result = await window.devCommand(message).catch(() => ({ reason: 'unavailable' }))
    if (!result.saved) {
      byId('status').textContent = 'Hinweis nicht gesendet'
      byId('send').disabled = false
      return
    }
  }
  logEntry('v' + message.revision + ' · ' + text)
  byId('message').value = ''
  clearMark()
  byId('status').textContent = connected ? 'Zum Abruf bereit' : 'Hinweis lokal vorgemerkt · Simulation'
}
byId('reload').onclick = async () => {
  if (!window.confirm('Diese Ansicht neu laden? Ungesicherte Eingaben in der Vorschau gehen verloren.')) return
  if (connected) {
    const result = await window.devCommand({ kind: 'reload', view: mode })
    if (result.reason) {
      byId('status').textContent = 'Quelle nicht verfügbar'
      return
    }
    revisions[mode] = result.revision
    place()
  }
  if (mode === 'user') refreshUser()
  else refreshTest()
  clearMark()
  logEntry('Ansicht neu geladen')
}
byId('leave').onclick = () => {
  window.close()
  byId('status').textContent = 'Schließe diesen Browser-Tab.'
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') clearMark()
})
window.updateCheck = (width, version, note, png) => {
  if (png) byId('capture').src = 'data:image/png;base64,' + png
  if (width) viewport.test = String(width)
  if (version) {
    revisions.test = version
    refreshTest()
  }
  if (note) logEntry(note)
  place()
}
setInterval(() => {
  if (permission !== 'none' && Date.now() >= until) grant('none')
}, 1000)
new ResizeObserver(place).observe(byId('stage'))
refreshUser()
refreshTest()
place()
