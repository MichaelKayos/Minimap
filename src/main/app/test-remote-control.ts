import { remoteText } from '../../shared/i18n/remote'
import { randomUUID } from 'node:crypto'
import { app, BrowserWindow } from 'electron'
import { renderSVG } from 'uqr'
import { processLanguage, useLanguage } from '../../shared/i18n/current'
import { remoteHost } from './remote-host'

/** Eigenständige Paketprobe ohne Projekt, Agenten oder Sitzungsdaten. */
export async function testRemoteControl() {
  await app.whenReady()
  useLanguage(app.getLocale().startsWith('de') ? 'de' : 'en')
  const t = remoteText(processLanguage())
  const title = 'Minimap · ' + t.title + ' · ' + t.test
  const window = openWindow(title)
  await runProbe(window, title, t)
}
function openWindow(title: string) {
  const window = new BrowserWindow({
    title,
    width: 470,
    height: 710,
    autoHideMenuBar: true,
    backgroundColor: '#171a1d',
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  })
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  return window
}
async function runProbe(window: BrowserWindow, title: string, t: ReturnType<typeof remoteText>) {
  const current = () => !window.isDestroyed()
  const turns = [{ prompt: t.test, answer: t.connected }]
  const id = randomUUID()
  let sequence = 0
  const share = await remoteHost({
    id: randomUUID(),
    current,
    list: async () => [{ id, title: t.test, project: 'Minimap', kind: 'native', provider: '', status: 'free' }],
    read: async (key) => (key === id ? { status: 'free', writable: true, sequence, turns } : undefined),
    async send(key, prompt, version) {
      if (key !== id || !current() || version !== sequence) return { reason: 'changed' }
      sequence++
      turns.splice(0, 1, { prompt, answer: t.received })
      return { value: true }
    },
    // Die Probe hat weder Verlauf noch Projekte, Ideen, Pull Requests oder Inbox; hier nimmt sie nichts an und liefert nichts.
    earlier: async () => undefined,
    act: async () => ({ reason: 'unsuited' }),
    projects: { list: () => [], open: async () => ({ reason: 'missing' }) },
    starts: { projects: () => [], offer: async () => undefined, start: async () => ({ reason: 'closed' }) },
    pulls: {
      available: () => false,
      list: async () => ({ rows: [], branches: [], projects: [] }),
      waiting: async () => ({ pulls: [], red: [] }),
      sync: async () => ({}),
      read: async () => undefined,
      sessions: async () => undefined,
      hand: async () => ({ reason: 'missing' })
    },
    inbox: {
      available: () => false,
      list: async () => ({ rows: [], projects: [] }),
      read: async () => undefined,
      act: async () => ({ reason: 'missing' })
    },
    agents: {
      available: () => false,
      list: async () => [],
      read: async () => undefined,
      order: async () => ({ reason: 'missing' })
    },
    ideas: { place: async () => ({ reason: 'gone' }), publish: async () => ({ reason: 'gone' }) },
    watch: () => ({ dispose: () => {} })
  })
  const stop = () => {
    if ('dispose' in share) {
      share.dispose()
      void share.forget().finally(() => app.quit())
    } else app.quit()
  }
  if (!current()) return stop()
  function show(message: string, content = '') {
    const html = `<!doctype html><meta charset="utf-8">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'">
      <title>${title}</title><style>
      body{margin:28px;background:#171a1d;color:#eef3f6;font:16px/1.5 system-ui;text-align:center}
      h1{font-size:24px}strong{color:#9fe1ce}small{color:#b4bec6}
      svg{display:block;width:min(100%,300px);margin:18px auto}
      </style><strong>Minimap · ${t.title}</strong><h1>${t.test}</h1>
      <p>${message}</p>${content}<p><small>${t.testEnd}</small></p>`
    return window.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
  }
  const timeout = setTimeout(() => window.close(), 30 * 60_000)
  window.once('closed', () => {
    clearTimeout(timeout)
    stop()
  })
  if ('reason' in share) return show(t[share.reason])
  await showScan(share, show, t)
  if (!current()) return
  follow(window, share, show, t, () => sequence > 0)
}
type Share = import('../ports/remote-control').RemoteShare
type Show = (message: string, content?: string) => Promise<void>
function networkStatus(info: ReturnType<Share['details']>, t: ReturnType<typeof remoteText>) {
  return info.firewall === 'blocked' ? t.blocked : t.checked
}
function showScan(share: Share, show: Show, t: ReturnType<typeof remoteText>) {
  const svg = renderSVG(share.url + '/#' + share.code, { border: 4, ecc: 'M' })
  const info = share.details()
  const check = networkStatus(info, t)
  return show(
    t.scan,
    svg +
      '<code>' +
      share.url +
      '</code><p>' +
      check +
      '</p><details><summary>' +
      t.fingerprint +
      '</summary><small style="overflow-wrap:anywhere">' +
      info.fingerprint +
      '</small></details>'
  )
}
function follow(
  window: BrowserWindow,
  share: Share,
  show: Show,
  t: ReturnType<typeof remoteText>,
  received: () => boolean
) {
  let paired = false
  const timer = setInterval(() => {
    if (received()) {
      clearInterval(timer)
      void show(t.received)
    } else if (!paired && share.remembered()) {
      paired = true
      void show(t.connected)
    }
  }, 1000)
  window.once('closed', () => clearInterval(timer))
}
