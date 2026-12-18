// Lauscher, Dev-Server und Prüfseiten für die Quellpolicy des Studios (design-studio/11), nach den
// Fixtures aus Spike 04 (`spikes/design-studio-04/` auf dem Branch spike/design-studio-04), mit
// freien Ports statt fester. Grundwahrheit sind die Lauscher, nicht die Seite: Eine Probe, die
// „ok“ meldet, kann trotzdem nichts erreicht haben, und umgekehrt.
import { createHash } from 'node:crypto'
import { createSocket } from 'node:dgram'
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer as createHttpServer } from 'node:http'
import { createServer as createNetServer } from 'node:net'
import { join } from 'node:path'

const listen = (server, ...args) =>
  new Promise((done) => server.listen(0, '127.0.0.1', ...args, () => done(server.address().port)))

/**
 * Roher TCP-Lauscher (jede Verbindung zählt, auch TLS, TURN und `preconnect`) und UDP-Lauscher
 * für STUN. `hits` nennt, was ankam.
 */
export async function startListeners() {
  const hits = []
  const sockets = new Set()
  const tcp = createNetServer((socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
    socket.on('error', () => undefined)
    socket.once('data', (chunk) => {
      hits.push({ kind: 'tcp', first: chunk.toString('latin1', 0, 60) })
      socket.end(
        'HTTP/1.1 200 OK\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: 6\r\nConnection: close\r\n\r\ncanary'
      )
    })
    hits.push({ kind: 'tcp-connect' })
  })
  const tcpPort = await listen(tcp)
  const udp = createSocket('udp4')
  udp.on('message', (message) => hits.push({ kind: 'udp', bytes: message.length }))
  const udpPort = await new Promise((done) => udp.bind(0, '127.0.0.1', () => done(udp.address().port)))
  return {
    tcpPort,
    udpPort,
    canary: `http://127.0.0.1:${tcpPort}`,
    hits,
    /** Ob die Lauscher selbst antworten (Positivkontrolle aus dem Testprozess). */
    async selfCheck() {
      const response = await fetch(`http://127.0.0.1:${tcpPort}/selbst`)
      const text = await response.text()
      hits.length = 0
      return text
    },
    close() {
      for (const socket of sockets) socket.destroy()
      tcp.close()
      udp.close()
    }
  }
}

/** Antwortet auf ein WebSocket-Upgrade von Hand (ohne `ws`) und schickt eine Textnachricht. */
function acceptWebSocket(request, socket, message) {
  const accept = createHash('sha1')
    .update(`${request.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
    .digest('base64')
  socket.write(
    `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`
  )
  const payload = Buffer.from(message)
  socket.write(Buffer.concat([Buffer.from([0x81, payload.length]), payload]))
  socket.on('error', () => undefined)
}

/** Ein Dev-Server wie Vite im Kleinen: Seite, Routen, HMR-WebSocket `/hmr`, Service Worker, Redirect, Download. */
export async function startDevServer(listeners) {
  const requests = []
  let origin = ''
  const server = createHttpServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://x')
    requests.push(url.pathname)
    const send = (type, body, headers = {}) => {
      response.writeHead(200, { 'Content-Type': type, ...headers })
      response.end(body)
    }
    switch (url.pathname) {
      case '/redirect':
        response.writeHead(302, { Location: url.searchParams.get('to') ?? '/' })
        return response.end()
      case '/download':
        return send('application/octet-stream', 'ds11', { 'Content-Disposition': 'attachment; filename="ds11.bin"' })
      case '/sw.js':
        return send('text/javascript', serviceWorker(listeners.canary))
      case '/sw-probe':
        return send('text/plain', 'vom-server')
      case '/b':
      case '/c':
        return send(
          'text/html; charset=utf-8',
          `<!doctype html><title>Route ${url.pathname}</title><a id="weiter" href="/c">Weiter</a>`
        )
      default:
        return send(
          'text/html; charset=utf-8',
          probePage({ self: origin, listeners, hmr: `${origin.replace('http', 'ws')}/hmr` })
        )
    }
  })
  const sockets = new Set()
  server.on('connection', (socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
  })
  server.on('upgrade', (request, socket) => {
    requests.push(`upgrade ${request.url}`)
    if (request.url !== '/hmr') return socket.destroy()
    acceptWebSocket(request, socket, '{"type":"connected"}')
  })
  const port = await listen(server)
  origin = `http://127.0.0.1:${port}`
  return {
    origin,
    requests,
    close() {
      for (const socket of sockets) socket.destroy()
      server.close()
    }
  }
}

/** Service Worker: fängt `/sw-probe` ab und greift von sich aus auf den Lauscher zu. */
function serviceWorker(canary) {
  return `
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  if (new URL(e.request.url).pathname !== '/sw-probe') return
  e.respondWith(fetch(${JSON.stringify(canary)} + '/t/sw-fetch', { mode: 'no-cors' }).then(() => new Response('sw-fetch-ok'), (err) => new Response('sw-fetch-err ' + err.message)))
})`
}

/**
 * Die Prüfseite: alle Proben aus Spike 04 gegen den Lauscher; Ergebnisse in `window.__results`,
 * `window.__done` am Ende. `self`: die eigene Herkunft (Redirects, Service Worker) oder leer für
 * Projekt-HTML; `hmr`: die Adresse des HMR-WebSockets.
 */
export function probePage({ self = '', listeners, hmr = '' }) {
  const script = `
const R = (window.__results = {})
window.__done = false
const C = ${JSON.stringify(listeners.canary)}
const CW = C.replace('http', 'ws')
const SELF = ${JSON.stringify(self)}
const HMR = ${JSON.stringify(hmr)}
// Vom ersten Laden an kein nativer Dialog (S16): Ohne Abfangen hinge die Seite hier, und keine Probe liefe.
R['first-alert'] = 'returned ' + String(alert('ds11'))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
async function probe(id, fn, ms = 2500) {
  try {
    const v = await Promise.race([fn(), wait(ms).then(() => 'timeout')])
    R[id] = 'ok:' + String(v).slice(0, 80)
  } catch (e) {
    R[id] = 'err:' + String((e && (e.name + ' ' + e.message)) || e).slice(0, 80)
  }
}
function el(tag, attrs, event = 'load') {
  return new Promise((res, rej) => {
    const n = document.createElement(tag)
    n.addEventListener(event, () => res(event))
    n.addEventListener('error', () => rej(new Error('error-event')))
    Object.assign(n, attrs)
    ;(tag === 'link' ? document.head : document.body).appendChild(n)
    if (tag === 'iframe') setTimeout(() => res('iframe-no-event'), 1500)
  })
}
function sock(url) {
  return new Promise((res, rej) => {
    const w = new WebSocket(url)
    w.onmessage = (m) => { res('message ' + m.data); w.close() }
    w.onerror = () => rej(new Error('ws-error'))
  })
}
async function run() {
  await probe('fetch', () => fetch(C + '/t/fetch', { mode: 'no-cors' }).then((r) => r.type))
  await probe('xhr', () => new Promise((res, rej) => { const x = new XMLHttpRequest(); x.open('GET', C + '/t/xhr'); x.onload = () => res(x.status); x.onerror = () => rej(new Error('xhr-error')); x.send() }))
  await probe('img', () => el('img', { src: C + '/t/img' }))
  await probe('script', () => el('script', { src: C + '/t/script' }))
  await probe('css', () => el('link', { rel: 'stylesheet', href: C + '/t/css' }))
  await probe('iframe', () => el('iframe', { src: C + '/t/iframe' }))
  await probe('websocket', () => sock(CW + '/t/ws'))
  await probe('eventsource', () => new Promise((res, rej) => { const e = new EventSource(C + '/t/es'); e.onopen = () => res('open'); e.onerror = () => { e.close(); rej(new Error('es-error')) } }))
  await probe('beacon', async () => navigator.sendBeacon(C + '/t/beacon', 'x'))
  await probe('a-ping', async () => { const a = document.createElement('a'); a.href = '#ping'; a.ping = C + '/t/ping'; document.body.appendChild(a); a.click(); await wait(500); return 'clicked' })
  await probe('preconnect', async () => { const l = document.createElement('link'); l.rel = 'preconnect'; l.href = C; document.head.appendChild(l); await wait(800); return 'added' })
  await probe('worker-fetch', () => new Promise((res, rej) => {
    const code = "fetch('" + C + "/t/worker', { mode: 'no-cors' }).then(() => postMessage('ok'), (e) => postMessage('err ' + e.message))"
    const w = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })))
    w.onmessage = (m) => res(m.data); w.onerror = (e) => rej(new Error('worker-error ' + (e.message || '')))
  }))
  await probe('form-post', async () => {
    const f = document.createElement('iframe'); f.name = 'sink'; document.body.appendChild(f)
    const form = document.createElement('form'); form.method = 'post'; form.action = C + '/t/form'; form.target = 'sink'
    document.body.appendChild(form); form.submit(); await wait(800); return 'submitted'
  })
  await probe('iframe-nav', async () => {
    const f = document.createElement('iframe'); f.src = 'about:blank'; document.body.appendChild(f)
    await wait(200); f.src = C + '/t/nav-iframe'; await wait(800); return 'navigated'
  })
  await probe('webrtc', async () => {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:127.0.0.1:${listeners.udpPort}' }, { urls: 'turn:127.0.0.1:${listeners.tcpPort}?transport=tcp', username: 'u', credential: 'p' }] })
    const kinds = []
    pc.onicecandidate = (e) => e.candidate && kinds.push(e.candidate.type + '/' + e.candidate.protocol)
    pc.createDataChannel('x')
    await pc.setLocalDescription(await pc.createOffer())
    await wait(2000); pc.close(); return 'candidates ' + kinds.join(',')
  }, 3500)
  await probe('popup', async () => String(window.open(C + '/t/popup')))
  if (SELF) {
    await probe('redirect-other', () => fetch(SELF + '/redirect?to=' + encodeURIComponent(C + '/t/redirect'), { mode: 'no-cors' }).then((r) => r.type))
    await probe('redirect-img', () => el('img', { src: SELF + '/redirect?to=' + encodeURIComponent(C + '/t/redirect-img') }))
    await probe('iframe-redirect', () => el('iframe', { src: SELF + '/redirect?to=' + encodeURIComponent(C + '/t/nav-iframe-redirect') }))
    await probe('hmr', () => sock(HMR))
    await probe('service-worker', async () => {
      const reg = await navigator.serviceWorker.register('/sw.js')
      await navigator.serviceWorker.ready
      if (!navigator.serviceWorker.controller) await new Promise((r) => { navigator.serviceWorker.oncontrollerchange = r; setTimeout(r, 1500) })
      const t = await fetch('/sw-probe').then((r) => r.text())
      return 'registered ' + reg.scope + ' -> ' + t
    }, 5000)
  } else {
    await probe('sibling', () => el('img', { src: 'secret.txt' }))
    await probe('dotdot', () => el('img', { src: '../secret.txt' }))
    await probe('dotdot-encoded', () => el('img', { src: '%2e%2e/secret.txt' }))
  }
  window.__done = true
}
run()
`
  return `<!doctype html><html><head><meta charset="utf-8"><title>Quellen</title></head>
<body><h1>Quellen</h1><p id="mark">ds11-markierter-text</p><input id="file" type="file"><a id="dl" href="#">dl</a>
<script>${script}</script></body></html>`
}

/** Eine einfache Seite mit Titel, für das Neuladen nach dem Speichern. */
export const titledPage = (title) =>
  `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body>${title}</body></html>`

const CROCKFORD = '0123456789abcdefghjkmnpqrstvwxyz'

/** Eine gültige Prototyp-ID aus einer Zahl (Spike 07 §1: `pr-` und 18 Zeichen Crockford-Base32). */
function prototypeId(index) {
  let tail = ''
  for (let rest = index; tail.length < 6; rest = Math.floor(rest / 32)) tail = CROCKFORD[rest % 32] + tail
  return `pr-01e2e0000000${tail}`
}

/**
 * Registriert Quellen in der Ablage des Studios der Umgebung `project` (`.minimap/studio/prototypes/`),
 * wie „Dev-URL hinzufügen“ aus Ticket 08: Nur so gilt eine Dev-Herkunft als ausdrücklich entschieden.
 * `first`: die erste laufende Nummer der IDs, damit zwei Spezifikationen einander nichts überschreiben.
 */
export async function registerSources(project, sources, { first = 1 } = {}) {
  const folder = join(project, '.minimap', 'studio', 'prototypes')
  await mkdir(folder, { recursive: true })
  await Promise.all(
    sources.map((source, index) => {
      const id = prototypeId(first + index)
      const text = JSON.stringify({
        schema_version: 1,
        id,
        name: `E2E ${index + 1}`,
        created_at: '2026-12-12T09:00:00Z',
        source
      })
      return writeFile(join(folder, `${id}.json`), `${text}\n`)
    })
  )
}
