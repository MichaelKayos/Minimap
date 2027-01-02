/**
 * Architekturreview am 21.12.2026. Nur für geprüfte lokale Git-Objekte.
 * Aufruf im Repo mit installierten Abhängigkeiten, siehe README.md.
 * Transpiliert ausgewählte Module im Speicher. Keine Fenster, Prozesse von Plugins oder Netzwerkaufrufe.
 */
const ts = require('typescript'),
  { execFileSync } = require('node:child_process'),
  path = require('node:path').posix
const git = (args, input) => execFileSync('git', args, { input, maxBuffer: 64000000 })
function external(name) {
  if (name === 'valibot') return require('valibot')
  throw new Error('Nicht vorgesehener Import: ' + name)
}
function branch(ref) {
  const files = git(['ls-tree', '-r', '--name-only', ref, '--', 'src/shared', 'src/main', 'src/extension-host'])
    .toString()
    .trim()
    .split('\n')
    .filter((f) => f.endsWith('.ts'))
  const buf = git(['cat-file', '--batch'], files.map((p) => ref + ':' + p + '\n').join(''))
  const source = new Map(),
    cache = new Map()
  let i = 0
  for (const file of files) {
    let end = buf.indexOf(10, i),
      n = Number(buf.toString('utf8', i, end).split(' ').at(-1))
    i = end + 1
    source.set(file, buf.toString('utf8', i, i + n))
    i += n + 1
  }
  function load(f) {
    const file = source.has(f + '.ts') ? f + '.ts' : f + '/index.ts'
    if (cache.has(file)) return cache.get(file)
    const src = source.get(file)
    if (!src) throw new Error('module: ' + file)
    const js = ts.transpileModule(src, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true }
    }).outputText
    const out = {}
    cache.set(file, out)
    new Function('exports', 'require', js)(out, (s) =>
      s.startsWith('.') ? load(path.join(path.dirname(file), s)) : external(s)
    )
    return out
  }
  return load
}

const candidate = process.argv.find((arg) => arg.startsWith('--candidate='))?.slice(12)
// Für einen Ereignisstand vor der Integration des Hosts aus #289.
const eventsOnly = process.argv.includes('--events-only')
if (candidate !== undefined && !/^[a-f0-9]{40}$/.test(candidate))
  throw Error('Vollständige lokale Commit-ID für den geprüften Integrationsstand angeben')
const a = branch(candidate ?? 'edf0eb4920072320398a4852e079a8327c1d23d2')
const b = candidate ? a : branch('c7474ec88823467d11b70cda32883de41a8f67bf')
const main = branch('1d784d2ecd18f7654c0748d70cfdf367f115c303')
const strict = process.argv.includes('--check') || Boolean(candidate)
const { isDeepStrictEqual } = require('node:util')
let failures = 0,
  checks = 0
function expect(name, actual, expected) {
  checks++
  const ok = isDeepStrictEqual(actual, expected)
  if (!ok) failures++
  console.log(ok ? 'OK' : 'ABWEICHUNG', name, JSON.stringify({ actual, expected }))
}
async function run() {
  {
    const { mainPluginStarter } = main('src/main/ipc/plugins/define')
    let closed = 0,
      extras = []
    const part = {
      plugin: { id: 'probe' },
      provides(ports, used, scope) {
        extras = Object.keys(ports)
        scope.own({ dispose: () => closed++ })
      },
      routes() {
        throw Error('Abbruch in der Testroute')
      }
    }
    const started = mainPluginStarter([part], {}, { needed: {}, sibling: {} }, { error() {} }).start('probe')
    expect('M1 · Startfehler beendet Ressourcen', { closed, ok: started.ok }, { closed: 1, ok: false })
    if (candidate && !eventsOnly) {
      const { coreFields } = a('src/main/ipc/plugins/core-fields')
      const visible = coreFields({ needed: {}, sibling: {} }, { needed: true })
      expect('M2 · Freigegebene Schlüssel', Object.keys(visible), ['needed'])
    } else console.log('M2 · Sichtbare Schlüssel im Test eines Kern-Plugins', extras)
  }
  if (!eventsOnly) {
    const { hostActivation } = b('src/extension-host/activation')
    const listeners = []
    const events = {
      on: (name, fn) => {
        listeners.push({ name, fn })
        return () =>
          listeners.splice(
            listeners.findIndex((l) => l.fn === fn),
            1
          )
      }
    }
    const h = hostActivation(events, () => {}),
      names = ['ticket.created', 'ticket.changed'],
      g = h.gatedEvents(names),
      log = [],
      removed = []
    h.add(
      {
        key: 'demo',
        manifest: { id: 'demo', uses: [], activation: { events: names } },
        async activate() {
          for (const n of names) g.on(n, (event) => log.push(event.id))
          const off = g.on(names[0], (event) => removed.push(event.id))
          off()
          return true
        }
      },
      g
    )
    for (const i of [1, 2, 3]) {
      const name = names[(i + 1) % 2]
      for (const sub of listeners.slice()) if (sub.name === name) sub.fn({ name, id: 'start:' + i })
    }
    await h.activate('demo')
    expect('B1 · Reihenfolge', log, ['start:1', 'start:2', 'start:3'])
    expect('B2 · Abmeldung', removed, [])
  }
  // Am gemeinsamen Stand dieselbe Auslieferung nur einmal prüfen.
  const targets = candidate ? [['main', main], ['Integration', a]] : [['main', main], ['#288', a], ['#289', b]]
  for (const [label, loader] of targets) {
    const { hostEvents } = loader('src/extension-host/events')
    let on,
      log = []
    const h = hostEvents({
      on: (name, fn) => {
        on = fn
      },
      since: async () => ({ events: [], more: false })
    })
    h.on('ticket.created', (e) => log.push(e.id))
    const pending = h.catchUp('start:1')
    on({ name: 'ticket.created', id: 'start:2', payload: {} })
    await pending
    expect(label + ' · Ereignis während des Nachlesens', log, ['start:2'])
  }
  {
    const { eventsApi } = a('src/shared/contract/events/subscribe')
    const { hostEvents } = a('src/extension-host/events')
    let count = 0
    const api = eventsApi(() => () => {}, {
      subscribe: async () => {
        count++
        if (count === 1) throw Error('offline')
        return { refused: [] }
      }
    })
    const h = hostEvents(api)
    h.on('ticket.created', () => {})
    await new Promise((resolve) => setImmediate(resolve))
    h.on('ticket.created', () => {})
    expect('A2 · Zweiter Versuch nach Fehler', count, 2)
  }
  {
    const { createExtensionHost } = a('src/main/ipc/plugins/extension-host')
    const { createInterceptors } = a('src/main/workflows/intercept/registry')
    const { createGates } = a('src/main/workflows/intercept/gate')
    // Auch den gemeinsamen Beschreiber aus #289 mit einem echten Manifest versorgen.
    const read = a('src/shared/extension-api/manifest').readManifest({
      id: 'demo',
      name: 'demo',
      version: '1.0.0',
      minAppVersion: '0.1.0',
      messages: { en: {} },
      intercepts: { run: { reasons: ['no'] } }
    })
    if ('reason' in read) throw Error(read.reason)
    let exit
    const h = createExtensionHost({
      // Der Kandidat fragt je Kennung, die historische Referenz liest die ganze Liste.
      isOff: () => false,
      disabled: () => [],
      safeMode: false,
      log: { error() {} },
      notify() {},
      start() {
        return {
          onExit(fn) {
            exit = fn
          },
          dispose() {}
        }
      },
      parts: async () => [{ id: 'demo', key: 'demo', code: 'demo', manifest: read.manifest }]
    })
    const list = createInterceptors(() => h.interceptors())
    await h.refresh()
    let before = list.list('run').length
    exit(1, '')
    const during = list.list('run').length
    const status = await createGates({ environment: 'A', interceptors: list, secret: () => false }).beforeRun({
      definition: { id: 'check', version: '1', nodes: [], settings: {} },
      runId: 'lauf-1',
      origin: 'start',
      trigger: 'manual',
      test: false,
      values: {}
    })
    await h.refresh()
    const after = list.list('run').length
    h.dispose()
    expect(
      'A3 · Pflichtprüfung beim Neustart',
      { before, during, after, held: status.gate.hold === 'held' },
      { before: 1, during: 1, after: 1, held: true }
    )
  }
  if (!eventsOnly) {
    const { hostCapabilities } = b('src/main/ipc/plugins/host-capabilities')
    const v = require('valibot'),
      cap = 'message-delivery'
    const rows = ['z.A', 'a.B', 'z.B'].map((key) => ({ key, id: key[0], manifest: { capabilities: [cap] } }))
    let provider, chosen
    const handle = hostCapabilities({
      capabilities: {
        add(id, name, proxy) {
          provider = proxy
          return { dispose() {} }
        }
      },
      host: {
        onParts(fn) {
          fn(rows)
          return { dispose() {} }
        },
        async callCapability(key) {
          chosen = key
          return { reason: 'not-sent' }
        }
      },
      order: () => rows.map((r) => r.id),
      // Das Fenster sieht nur die Instanzen des gewählten Ordners. Das globale Register bleibt unverändert.
      shownManifests: (env) => rows.filter((r) => r.key.endsWith('.' + env)),
      keyOf: (id, env) => rows.find((r) => r.key === id + '.' + env)?.key,
      log: { error() {} },
      specs: { [cap]: { main: { methods: { deliver: { input: v.object({ environment: v.string() }) } } } } }
    })
    await provider.deliver({ environment: 'B' })
    handle.dispose()
    expect('B3 · Anbieter in B', chosen, 'a.B')
  }
  {
    const { observe, ownRun } = a('src/main/workflows/triggers/events')
    // Ein eigenes Nutzlastfeld darf die Herkunft des Hosts nicht überschreiben.
    const signal = { name: 'ext.demo.changed', id: 'start:2', origin: { version: 1, environment: 'A' }, payload: { environment: 'B' } }
    const row = { environment: 'B', id: 'example', trigger: { kind: 'event', event: signal.name } }
    expect('A4 · Fremdes Projektereignis', (await observe(row, signal, {}, []))?.events.length ?? 0, 0)
    expect('A5 · Eigenes Feld run', ownRun({ ...signal, payload: { run: 'finished' } }, []), true)
  }
  {
    const { resumeWaits } = a('src/main/workflows/triggers/wait')
    const { ownRun } = a('src/main/workflows/triggers/events')
    const wait = { kind: 'event', event: 'workflow.run-ended' }
    const pending = {
      nodeId: 'wait',
      status: 'waiting',
      questionId: JSON.stringify({ wait: true, stamp: 'boot:1', due: 0 }),
      runId: 'local',
      revision: 1,
      invocationId: 'i'
    }
    const run = {
      runId: 'local',
      definition: { nodes: [{ id: 'wait', settings: { wait } }] },
      checkpoints: [{ sequence: 1, state: { status: 'waiting', pending: [pending] } }]
    }
    const event = { id: 'boot:2', name: 'workflow.run-ended', payload: { run: 'foreign', environment: 'local', outcome: 'completed' } }
    const results = { live: ownRun(event, [run]) }
    async function attempt(since) {
      let answers = 0
      await resumeWaits(
        { environment: 'local', since },
        run,
        {
          apply: () => {
            answers++
          }
        },
        () => {},
        ...(resumeWaits.length === 5 ? [] : [undefined]),
        { kind: 'open' }
      )
      return answers
    }
    results.replay = await attempt(async () => ({ events: [event], more: false }))
    let pages = 0
    // Seit #301 muss auch der Positivfall die Umgebung des Laufs belegen.
    const local = { ...event, id: 'boot:3', payload: { ...event.payload, run: 'local' } }
    const other = { ...local, payload: { ...local.payload, environment: 'other' } }
    expect('A6 · Gleiche Laufkennung in anderer Umgebung', await attempt(async () => ({ events: [other], more: false })), 0)
    results.local = await attempt(async () => ({ events: [local], more: false }))
    results.secondPage = await attempt(async () =>
      ++pages === 1
        ? { events: [{ name: 'ticket.created', id: 'boot:2', payload: {} }], more: true }
        : { events: [local], more: false }
    )
    expect('A6 · Abgleich live und Journal', [results.live, results.replay, results.local], [false, 0, 1])
    expect('A7 · Treffer auf Seite zwei', [results.secondPage, pages], [1, 2])
  }

  console.log({ checks, failures })
  if (strict && failures) process.exitCode = 1
}
run().catch((error) => {
  console.error(error)
  process.exitCode = 2
})
