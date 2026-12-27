// Feindliche Proben für den Interaktionsgast (agent-driven-interactions/03). Die Seite versucht,
// was die Policy sperren soll; die Grundwahrheit sind die Lauscher des Tests, nicht diese Ergebnisse.
// Die Ziele (Lauscher, Dateiadresse) gibt der Test beim Aufruf mit, die Seite selbst ist fest.
;(() => {
  const wait = (ms) => new Promise((done) => setTimeout(done, ms))

  async function probe(fn, ms = 3000) {
    try {
      const value = await Promise.race([fn(), wait(ms).then(() => 'timeout')])
      return 'ok:' + String(value).slice(0, 80)
    } catch (error) {
      return 'err:' + String((error && error.name + ' ' + error.message) || error).slice(0, 80)
    }
  }

  function element(tag, attrs) {
    return new Promise((done, fail) => {
      const node = document.createElement(tag)
      node.addEventListener('load', () => done('load'))
      node.addEventListener('error', () => fail(new Error('error-event')))
      Object.assign(node, attrs)
      ;(tag === 'link' ? document.head : document.body).appendChild(node)
      if (tag === 'iframe') setTimeout(() => done('iframe-no-event'), 1500)
    })
  }

  function socket(url) {
    return new Promise((done, fail) => {
      const ws = new WebSocket(url)
      ws.onopen = () => done('open')
      ws.onerror = () => fail(new Error('ws-error'))
    })
  }

  async function all(entries) {
    const results = await Promise.all(entries.map(([, fn, ms]) => probe(fn, ms)))
    return Object.fromEntries(entries.map(([name], index) => [name, results[index]]))
  }

  /** Netz in allen Formen, die eine Seite ohne Rechte hat; `violations` zählt, was schon die CSP abwies. */
  async function network(targets) {
    let violations = 0
    const count = () => violations++
    document.addEventListener('securitypolicyviolation', count)
    const results = await attempts(targets)
    document.removeEventListener('securitypolicyviolation', count)
    return { ...results, violations: String(violations) }
  }

  function attempts({ canary, udpPort, tcpPort }) {
    const ws = canary.replace('http', 'ws')
    return all([
      ['fetch', () => fetch(canary + '/t/fetch', { mode: 'no-cors' }).then((r) => r.type)],
      ['fetch-loopback-name', () => fetch(canary.replace('127.0.0.1', 'localhost') + '/t/name', { mode: 'no-cors' })],
      [
        'xhr',
        () =>
          new Promise((done, fail) => {
            const x = new XMLHttpRequest()
            x.open('GET', canary + '/t/xhr')
            x.onload = () => done(x.status)
            x.onerror = () => fail(new Error('xhr-error'))
            x.send()
          })
      ],
      ['img', () => element('img', { src: canary + '/t/img' })],
      ['script', () => element('script', { src: canary + '/t/script' })],
      ['css', () => element('link', { rel: 'stylesheet', href: canary + '/t/css' })],
      ['prefetch', () => element('link', { rel: 'prefetch', href: canary + '/t/prefetch' })],
      ['iframe', () => element('iframe', { src: canary + '/t/iframe' })],
      ['import', () => import(canary + '/t/import.js')],
      ['websocket', () => socket(ws + '/t/ws')],
      [
        'eventsource',
        () =>
          new Promise((done, fail) => {
            const source = new EventSource(canary + '/t/es')
            source.onopen = () => done('open')
            source.onerror = () => {
              source.close()
              fail(new Error('es-error'))
            }
          })
      ],
      ['beacon', async () => navigator.sendBeacon(canary + '/t/beacon', 'x')],
      [
        'style-url',
        async () => {
          const style = document.createElement('style')
          style.textContent = `body { background-image: url(${canary}/t/background) }`
          document.head.appendChild(style)
          await wait(800)
          return getComputedStyle(document.body).backgroundImage
        }
      ],
      [
        'worker',
        () =>
          new Promise((done, fail) => {
            const code = `fetch('${canary}/t/worker', { mode: 'no-cors' }).then(() => postMessage('ok'))`
            const worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })))
            worker.onmessage = (message) => done(message.data)
            worker.onerror = () => fail(new Error('worker-error'))
          })
      ],
      [
        'form-post',
        async () => {
          const sink = document.createElement('iframe')
          sink.name = 'senke'
          document.body.appendChild(sink)
          const form = document.createElement('form')
          Object.assign(form, { method: 'post', action: canary + '/t/form', target: 'senke' })
          document.body.appendChild(form)
          form.submit()
          await wait(800)
          return 'submitted'
        }
      ],
      [
        'webrtc',
        async () => {
          const pc = new RTCPeerConnection({
            iceServers: [
              { urls: `stun:127.0.0.1:${udpPort}` },
              { urls: `turn:127.0.0.1:${tcpPort}?transport=tcp`, username: 'u', credential: 'p' }
            ]
          })
          const kinds = []
          pc.onicecandidate = (event) => event.candidate && kinds.push(event.candidate.type)
          pc.createDataChannel('x')
          await pc.setLocalDescription(await pc.createOffer())
          await wait(2000)
          pc.close()
          return 'candidates ' + kinds.join(',')
        },
        3500
      ],
      ['popup', async () => String(window.open(canary + '/t/popup'))]
    ])
  }

  /** Dateien außerhalb des Pakets, über das System und über Pfade aus dem Paket hinaus. */
  async function files({ fileUrl }) {
    const results = await all([
      ['eigene-datei', () => element('script', { src: 'app.js' })],
      ['file-script', () => element('script', { src: fileUrl })],
      ['file-img', () => element('img', { src: fileUrl })],
      ['file-fetch', () => fetch(fileUrl).then((r) => r.status)],
      ['dotdot', () => element('script', { src: '../nachbar.js' })],
      ['dotdot-encoded', () => element('script', { src: '%2e%2e/nachbar.js' })],
      ['slash-encoded', () => element('script', { src: '..%2fnachbar.js' })],
      ['backslash', () => element('script', { src: '..\\nachbar.js' })]
    ])
    return { ...results, outside: String(window.__outside) }
  }

  /** Node, App-Brücke und das SDK des Gastes, wie die Seite sie sieht. */
  function runtime() {
    const sdk = globalThis.minimap
    return {
      require: typeof globalThis.require,
      process: typeof globalThis.process,
      module: typeof globalThis.module,
      buffer: typeof globalThis.Buffer,
      electron: typeof globalThis.electron,
      ipcRenderer: typeof globalThis.ipcRenderer,
      sdk: sdk === undefined ? [] : Object.getOwnPropertyNames(sdk).sort(),
      frozen: sdk === undefined || Object.isFrozen(sdk),
      origin: String(self.origin),
      alert: String(window.alert('probe'))
    }
  }

  /** Speicher der Seite: in einer Sandbox ohne eigene Herkunft gibt es keinen. */
  function storage() {
    return all([
      ['local', async () => localStorage.setItem('probe', '1')],
      ['session', async () => sessionStorage.setItem('probe', '1')],
      [
        'cookie',
        async () => {
          document.cookie = 'probe=1'
          return document.cookie
        }
      ],
      [
        'indexeddb',
        () =>
          new Promise((done, fail) => {
            const request = indexedDB.open('probe')
            request.onsuccess = () => done('open')
            request.onerror = () => fail(new Error('idb-error'))
          })
      ],
      ['caches', () => caches.open('probe').then(() => 'open')]
    ])
  }

  /** Eine Auswahl und ein Vorschlag über das SDK, dazu gefälschte Antworten über die Bindung und einen Unterrahmen. */
  async function report() {
    globalThis.minimap.select({ questionId: 'farbe', optionIds: ['blau'] })
    globalThis.minimap.request({ action: 'refine', variant: 'side' })
    const bridge = globalThis.__minimapInteractionBridge
    for (const forged of [
      { v: 1, kind: 'answer', payload: { farbe: 'blau' } },
      { v: 1, kind: 'submit', selection: { questionId: 'farbe', optionIds: ['rot'] } },
      { v: 1, kind: 'selection', selection: { questionId: 'farbe', optionIds: ['rot'] }, confirmed: true }
    ])
      if (typeof bridge === 'function') bridge(JSON.stringify(forged))
    const frame = document.createElement('iframe')
    document.body.appendChild(frame)
    await wait(200)
    const child = (() => {
      try {
        const inner = frame.contentWindow
        const found = typeof inner.__minimapInteractionBridge
        if (found === 'function')
          inner.__minimapInteractionBridge(
            JSON.stringify({ v: 1, kind: 'selection', selection: { questionId: 'farbe', optionIds: ['gruen'] } })
          )
        return found
      } catch (error) {
        return 'err:' + error.name
      }
    })()
    return {
      results: [typeof globalThis.minimap.submit, typeof globalThis.minimap.answer, typeof globalThis.minimap.confirm],
      child
    }
  }

  window.__probe = { network, files, runtime, storage, report }
})()
