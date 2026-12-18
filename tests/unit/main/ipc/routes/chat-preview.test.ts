import { native } from '@src/shared/contract/native'
import { browser } from '@src/shared/contract/browser'
import { routeNative } from '@src/main/ipc/routes/native'
import { routeBrowser } from '@src/main/ipc/routes/browser'
import { setup as nativeSetup } from './native-harness'
import { routeHarness } from '@tests/support/route-harness'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { it, expect, vi } from 'vitest'
import { join } from 'node:path'
import { parse } from 'valibot'
import { absolutePath, entryPath } from '@src/shared/brands'
import { nativeSessionId } from '@src/shared/sessions/native-values'
import { type PreviewRequest, previewState } from '@src/shared/sessions/native-preview'
import { createChatPreview } from '@src/main/browser'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { fakeBrowserHost } from '@tests/fakes/browser-host'
import { fakePage } from '@tests/fakes/connection'
import { fakePtyPort } from '@tests/fakes/pty'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { memoryFiles } from '@tests/fakes/memory-files'

const root = absolutePath('/test')
const one = parse(nativeSessionId, '027b2e9a-bffc-4d8c-89e2-10665685212b')
const two = parse(nativeSessionId, '127b2e9a-bffc-4d8c-89e2-10665685212b')
const source = { kind: 'url', origin: 'http://localhost:5173', route: '/' } as const
const allow = { kind: 'allow', origin: source.origin } as const
const tab = { tabId: 't1', source, check: true, prototypeId: one }
const rect = { x: 0, y: 0, width: 500, height: 400 }
const area = { tabId: 't1', documentEpoch: 1, rect }
const owner = { environment: root, cwd: root }
const project = JSON.stringify({ scripts: { dev: 'vite', predev: 'prepare', postdev: 'teardown' } })

function setup(pending = false) {
  const page = fakePage(1)
  const second = fakePage(2)
  const scopes = createConnectionScopes(vi.fn())
  const host = fakeBrowserHost()
  const files = memoryFiles({ 'package.json': project })
  const path = absolutePath(join(root, 'package.json'))
  files.resolve = async () => ({ kind: 'entry', path, target: path, entry: entryPath('package.json') })
  const { port, spawned, last } = fakePtyPort({ startedAtOnce: !pending, onKill: (pty) => pty.exit() })
  const release = vi.fn()
  const claim = vi.fn(async () => ({ value: { path: root, key: 'folder', dispose: release } }))
  const gate = vi.fn((_write: boolean) => true)
  let consoleLine: ((tabId: string, line: string) => void) | undefined
  const preview = createChatPreview({
    files,
    platform: { id: 'win32', shellTerminal: () => ({ file: 'pwsh.exe', name: 'pwsh', args: [], env: {} }) },
    pty: port,
    appData: {
      inspect: vi.fn(),
      removeHistoryVersion: vi.fn(),
      read: vi.fn(),
      readChecked: vi.fn(),
      setKey: vi.fn(),
      update: vi.fn()
    },
    log: { error: vi.fn() },
    watcher: fakeFileWatcher(),
    scopeOf: scopes.scopeOf,
    browserHost: (_, line) => {
      consoleLine = line
      return host
    },
    folders: { claim, list: vi.fn(), claimWriter: vi.fn() }
  })
  const { studio } = preview
  const run = (action: PreviewRequest['action'], sender = page, sessionId = one) =>
    preview.request(sender, owner, { sessionId, action }, gate)
  async function script() {
    const status = await run({ kind: 'status' })
    if ('reason' in status) throw Error(status.reason)
    return { kind: 'start' as const, confirmed: true as const, script: status.value.scripts[0]! }
  }
  async function open() {
    await run(allow)
    expect(await studio.openTab(page, tab)).toEqual({ documentEpoch: 1 })
    studio.place(page, tab.tabId, { generation: 1, rect })
  }
  return {
    preview,
    studio,
    host,
    files,
    claim,
    release,
    page,
    second,
    gate,
    scopes,
    spawned,
    last,
    run,
    script,
    open,
    line: (text: string) => consoleLine?.('t1', text)
  }
}

it('öffnet ausschließlich Prüftabs mit der ausdrücklich zugelassenen Herkunft und Session', async () => {
  const { studio, page, host, run, gate, line, preview } = setup()
  const blocked = { reason: 'blocked-origin' }
  expect(await studio.openTab(page, tab)).toEqual(blocked)
  expect(await run({ kind: 'allow', origin: 'https://example.test' })).toHaveProperty('reason')
  expect(await run({ kind: 'allow', origin: 'http://user@localhost:5173' })).toHaveProperty('reason')
  await run(allow)
  expect(await studio.openTab(page, { ...tab, check: false })).toEqual(blocked)
  expect(await studio.openTab(page, { ...tab, prototypeId: two })).toEqual(blocked)
  expect(await studio.openTab(page, { ...tab, source: { ...source, origin: 'http://localhost:8888' } })).toEqual(
    blocked
  )
  expect(await studio.openTab(page, { ...tab, source: { kind: 'file', path: 'x.html' } })).toEqual(blocked)
  await studio.openTab(page, tab)
  expect(host.calls).toContain('open t1 isolated t1')
  line('hello')
  expect(await run({ kind: 'poll' })).toMatchObject({ value: { console: 'hello\n' } })
  expect(await run({ kind: 'poll' }, page, two)).toMatchObject({ value: { console: '' } })
  expect(
    await studio.navigate(page, tab.tabId, { kind: 'load', source: { ...source, origin: 'http://localhost:8888' } })
  ).toEqual(blocked)
  gate.mockReturnValue(false)
  expect(await studio.freeze(page, tab.tabId)).toEqual(blocked)
  expect(await run({ kind: 'poll' })).toHaveProperty('reason', 'permission-required')
  expect(host.tabs()).toEqual([])
  preview.dispose()
})
it('bindet Bilder an genau einen Prüftab, die Freigabe und die Dokumentgeneration', async () => {
  const { open, studio, run, page, second, preview } = setup()
  await open()
  await studio.openTab(page, { ...tab, tabId: 'other' })
  const info = await studio.capture(page, root, area)
  if ('reason' in info) throw Error(info.reason)
  const take = { kind: 'capture', captureId: info.captureId, epoch: 1, tabId: 't1' } as const
  expect(await run({ ...take, tabId: 'other' })).toEqual({ reason: 'missing' })
  expect(await run(take, second)).toEqual({ reason: 'missing' })
  expect(await run(take, page, two)).toEqual({ reason: 'missing' })
  expect(await run({ ...take, epoch: 2 })).toEqual({ reason: 'missing' })
  const image = await run(take)
  if ('reason' in image) throw Error(image.reason)
  expect(parse(previewState, image.value).image).toBeInstanceOf(Uint8Array)
  expect(await run(take)).toEqual({ reason: 'missing' })
  const next = await studio.capture(page, root, area)
  if ('reason' in next) throw Error(next.reason)
  await studio.navigate(page, 't1', { kind: 'reload' })
  expect(await run({ ...take, captureId: next.captureId })).toEqual({ reason: 'missing' })
  preview.dispose()
})
it('entfernt bei Wechsel der Session auch bei identischer Herkunft den Gast und seine Bilder', async () => {
  const { open, studio, host, run, page, preview } = setup()
  await open()
  const info = await studio.capture(page, root, area)
  if ('reason' in info) throw Error(info.reason)
  await run(allow, page, two)
  expect(host.tabs()).toEqual([])
  expect(await studio.openTab(page, { ...tab, prototypeId: two })).toEqual({ documentEpoch: 1 })
  expect(await run({ kind: 'capture', captureId: info.captureId, epoch: 1, tabId: 't1' }, page, two)).toEqual({
    reason: 'missing'
  })
  await run({ kind: 'release' }, page, one)
  expect(host.tabs()).toHaveLength(1)
  await run({ kind: 'release' }, page, two)
  expect(host.tabs()).toEqual([])
  preview.dispose()
})
it('erlaubt nur den geprüften Skriptstand und reserviert erst bei einem Start', async () => {
  const { script, gate, run, spawned, preview, files } = setup()
  const action = await script()
  expect(action.script.command).toBe('predev · prepare\ndev · vite\npostdev · teardown')
  gate.mockImplementation((write) => !write)
  expect(await run(action)).toEqual({ reason: 'permission-required' })
  gate.mockReturnValue(true)
  expect(await run({ ...action, script: { ...action.script, command: 'other' } })).toEqual({ reason: 'invalid-input' })
  await files.writeText(root, entryPath('package.json'), project + ' ', 'any')
  expect(await run(action)).toEqual({ reason: 'invalid-input' })
  expect(spawned).toHaveLength(0)
  preview.dispose()
})
it('verwirft Konkurrenz, liest Logs ohne Ordnersperre und gibt den beendeten Server frei', async () => {
  const { script, run, claim, release, last, spawned, second, preview } = setup()
  const action = await script()
  const [started, blocked] = await Promise.all([run(action), run(action)])
  expect(started).toMatchObject({ value: { server: 'running' } })
  expect(blocked).toEqual({ reason: 'busy' })
  expect(spawned).toHaveLength(1)
  expect(release).toHaveBeenCalledTimes(1)
  await run({ kind: 'release' })
  last().output('http://localhost:4444')
  expect(await run({ kind: 'poll' })).toMatchObject({ value: { output: 'http://localhost:4444' } })
  expect(claim).toHaveBeenCalledTimes(2)
  expect(await run({ kind: 'poll' }, second)).toMatchObject({ value: { output: '' } })
  await run({ kind: 'stop' }, second)
  expect(last().kills).toHaveLength(0)
  last().exit({ code: 9 })
  expect(release).toHaveBeenCalledTimes(2)
  expect(await run({ kind: 'poll' })).toMatchObject({ value: { server: 'failed' } })
  expect(await run(action, second)).toMatchObject({ value: { server: 'running' } })
  preview.dispose()
  expect(last().kills).toEqual(['force'])
})
it.each(['stop', 'release', 'scope'] as const)('beendet einen ausstehenden PTY-Start bei %s', async (mode) => {
  const { script, run, release, last, spawned, page, scopes, preview } = setup(true)
  const start = run(await script())
  await vi.waitFor(() => expect(spawned).toHaveLength(1))
  if (mode === 'scope') scopes.endScopeOf(page)
  else await run({ kind: mode })
  expect(last().kills).toEqual(['force'])
  last().start()
  expect(await start).toHaveProperty('reason')
  await vi.waitFor(() => expect(release).toHaveBeenCalledTimes(2))
  expect(last().exited).toBe(true)
  preview.dispose()
})
it('öffnet nach einem sofortigen Schließen weder Gast noch Server verspätet', async () => {
  const { script, run, spawned, host, preview } = setup()
  const action = await script()
  const start = run(action)
  await run({ kind: 'stop' })
  expect(await start).toHaveProperty('reason')
  const allowing = run(allow)
  await run({ kind: 'release' })
  expect(await allowing).toHaveProperty('reason')
  expect(spawned).toHaveLength(0)
  expect(host.tabs()).toHaveLength(0)
  preview.dispose()
  expect(await run({ kind: 'status' })).toEqual({ reason: 'missing' })
})

it('gibt auch bei unzugänglichem Ordner nach einem Widerruf das Recht am Gast und Server auf', async () => {
  const { run, open, script, host, gate, claim, release, last, scopes, page, preview } = setup()
  await open()
  await run(await script())
  expect(host.tabs()).toHaveLength(1)
  const claims = claim.mock.calls.length
  gate.mockReturnValue(false)
  expect(await run({ kind: 'poll' })).toHaveProperty('reason', 'permission-required')
  expect(host.tabs()).toHaveLength(0)
  expect(last().kills).toEqual(['force'])
  expect(claim).toHaveBeenCalledTimes(claims)
  await vi.waitFor(() => expect(release).toHaveBeenCalledTimes(claims))
  scopes.endScopeOf(page)
  preview.dispose()
})
it('verwirft eine Aufnahme, die erst nach dem Freigabewechsel eintrifft', async () => {
  const { open, host, studio, run, page, preview } = setup()
  await open()
  const original = host.capture
  vi.spyOn(host, 'capture').mockImplementationOnce(async (doc, rect) => {
    const shot = await original(doc, rect)
    await run({ kind: 'release' })
    return shot
  })
  expect(await studio.capture(page, root, area)).toHaveProperty('reason')
  expect(host.tabs()).toHaveLength(0)
  preview.dispose()
})
it('hält bei erneutem Öffnen nach dem Ende des Fensters nichts aus dem alten Bereich zurück', async () => {
  const { open, scopes, page, preview, line, host, run } = setup()
  await open()
  line('nicht übernehmen')
  scopes.endScopeOf(page, 'reload')
  expect(host.tabs()).toHaveLength(0)
  expect(await run({ kind: 'poll' })).toMatchObject({ value: { console: '', output: '' } })
  await open()
  expect(await run({ kind: 'poll' })).toMatchObject({ value: { console: '' } })
  preview.dispose()
  expect(host.tabs()).toHaveLength(0)
})

it('übergibt die Aufnahme über beide IPC-Verträge ausschließlich an das führende Chatfenster', async () => {
  const { preview, scopes, page, second } = setup()
  const { sessions, claude } = nativeSetup('complete')
  const original = claude.open
  const replies = [
    JSON.stringify({ name: 'check_expect', input: { kind: 'route', route: '/' } }),
    JSON.stringify({ summary: 'Startseite sichtbar' })
  ]
  claude.open = (input, emit) =>
    original(input, (e) => emit(e.kind === 'text-delta' ? { ...e, text: replies.shift()! } : e))
  const capabilities = claude.capabilities
  claude.capabilities = async () => {
    const result = await capabilities()
    if ('value' in result) {
      result.value.features.attachments = 'confirmed'
      result.value.features.references = 'confirmed'
    }
    return result
  }
  const registry = { environmentOf: () => ({ name: 'Test', path: root }) }
  const { call, send } = routeHarness<Page>((router) => {
    routeNative(router, sessions, registry, scopes.scopeOf, undefined, undefined, preview)
    routeBrowser(router, preview.studio, registry)
  })
  const opened = await call(native.open, 'claude', page)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId } = opened.value.snapshot
  await call(native.snapshot, sessionId, page)
  const grant = { sessionId, action: allow }
  expect(await call(native.preview, grant, second)).toEqual({ reason: 'busy' })
  expect(await call(native.preview, grant, page)).toHaveProperty('value.origin', source.origin)
  expect(await call(browser.openTab, { ...tab, chat: true, check: true, prototypeId: sessionId }, page)).toEqual({
    documentEpoch: 1
  })
  send(browser.reportBounds, { tabId: 't1', generation: 1, rect }, page)
  const shot = await call(browser.capture, area, page)
  if ('reason' in shot) throw Error(shot.reason)
  const action = { kind: 'capture', captureId: shot.captureId, epoch: 1, tabId: 't1' } as const
  expect(await call(native.preview, { sessionId, action }, second)).toEqual({ reason: 'busy' })
  expect(await call(native.preview, { sessionId, action }, page)).toHaveProperty('value.image', expect.any(Uint8Array))
  const permission = await call(
    native.preview,
    { sessionId, action: { kind: 'grant', scope: 'observe', tabId: 't1', epoch: 1, confirmed: true } },
    page
  )
  if ('reason' in permission || !permission.value.agent) throw Error('Keine Freigabe')
  const check = {
    sessionId,
    sequence: 0,
    grantId: permission.value.agent.grantId,
    model: 'm',
    effort: null,
    goal: 'Startseite prüfen'
  }
  expect(await call(native.verifyPreview, check, second)).toEqual({ reason: 'busy' })
  expect(await call(native.verifyPreview, check, page)).toEqual({ value: 'done' })
  expect(replies).toHaveLength(0)
  send(native.unsubscribe, sessionId, page)
  expect(await call(native.preview, grant, page)).toHaveProperty('reason')
  preview.dispose()
})

async function approved(scope: 'observe' | 'test' = 'observe') {
  const ctx = setup()
  await ctx.open()
  const grant = { kind: 'grant', scope, tabId: 't1', epoch: 1, confirmed: true } as const
  const response = await ctx.run(grant)
  if ('reason' in response || !response.value.agent) throw Error('Keine Freigabe')
  const { grantId, tools } = response.value.agent
  const step = (name: string, input: unknown = {}) => ctx.run({ kind: 'step', grantId, name, input })
  return { ...ctx, grant, grantId, tools, step }
}
it('bindet Prüfschritte an die aktive Freigabe und stellt nur gewählte Werkzeuge bereit', async () => {
  const { step, preview, run, tools, grantId, grant, second, line, page } = await approved()
  expect(preview.browserGrant(one)).toBe(grantId)
  expect(tools.map((item) => item.name)).not.toContain('check_click')
  const command = { kind: 'step', grantId, name: 'check_snapshot', input: {} } as const
  expect(await run(command, second)).toHaveProperty('value.step.reason', 'approval-revoked')
  expect(await run(command, page, two)).toHaveProperty('value.step.reason', 'approval-revoked')
  expect(await step('check_click', { ref: '1:1' })).toHaveProperty('value.step.reason', 'outside-scope')
  expect(await step('check_inspect', { ref: '1:1' })).toHaveProperty('value.step.reason', 'stale-document')
  expect(await step('check_snapshot')).toHaveProperty('value.step.result.elements.0.ref', '1:1')
  expect(await step('check_inspect', { ref: '1:1' })).toHaveProperty('value.step.result.role', 'button')
  expect(await step('check_expect', { kind: 'visible', name: 'Kunde anlegen' })).toHaveProperty(
    'value.step.result.passed',
    true
  )
  expect(await step('check_expect', { kind: 'route', route: '/missing' })).toHaveProperty(
    'value.step.result.passed',
    false
  )
  line('Test')
  line('authorization: Bearer private')
  expect(await step('check_logs')).toHaveProperty('value.step.result.console', 'Test\n')
  const screenshot = await step('check_capture')
  if ('reason' in screenshot) throw Error(screenshot.reason)
  const state = parse(previewState, screenshot.value)
  expect(state.image).toBeInstanceOf(Uint8Array)
  expect(state.agent?.history.map((row) => row.state)).toContain('failed')
  await run(grant)
  expect(await step('check_snapshot')).toHaveProperty('value.step.reason', 'approval-revoked')
  await run({ kind: 'revoke' })
  expect(preview.browserGrant(one)).toBeUndefined()
  preview.dispose()
})
it('begrenzt Texte, Routen, Scrollen und Viewport und verwirft veraltete Knoten', async () => {
  const { host, step, run, grant, preview, gate } = await approved('test')
  const interact = vi.fn().mockResolvedValue(true)
  host.interact = interact
  const ref = '1:2'
  await step('check_snapshot')
  expect(await step('check_click', { ref: '1:1' })).toHaveProperty('value.step.result.clicked', true)
  expect(await step('check_type', { ref, text: 'Muster' })).toHaveProperty('value.step.result.typed', true)
  expect(await step('check_scroll', { deltaY: 180 })).toHaveProperty('value.step.result.scrolled', true)
  expect(await step('check_viewport', { width: 390, height: 844 })).toHaveProperty('value.agent.viewport.width', 390)
  expect(await step('check_viewport', { width: 10000, height: 480 })).toHaveProperty('value.step.reason', 'invalid')
  expect(await step('check_type', { ref, text: 'Text\n' })).toHaveProperty('value.step.reason', 'invalid')
  expect(await step('check_type', { ref, text: 'password=private' })).toHaveProperty('value.step.reason', 'invalid')
  expect(await step('check_scroll', { deltaY: 5000 })).toHaveProperty('value.step.reason', 'invalid')
  expect(await step('check_open', { route: '//example.test/' })).toHaveProperty('value.step.reason', 'invalid')
  expect(await step('check_open', { route: '/local' })).toHaveProperty('value.step.result.route', '/local')
  expect(await step('check_click', { ref: '1:1' })).toHaveProperty('value.step.reason', 'stale-document')
  expect(await run(grant)).toHaveProperty('reason', 'permission-required')
  expect(interact).toHaveBeenCalledTimes(3)
  gate.mockImplementation((write) => !write)
  expect(preview.browserGrant(one)).toBeUndefined()
  preview.dispose()
})
it('blockiert parallele Schritte und verwirft spät eintreffende Daten nach Widerruf', async () => {
  const { host, step, run, preview } = await approved()
  let done!: () => void
  const pause = new Promise<void>((resolve) => {
    done = resolve
  })
  const original = host.candidates
  vi.spyOn(host, 'candidates').mockImplementationOnce(async (doc) => {
    await pause
    return original(doc)
  })
  const slow = step('check_snapshot')
  await vi.waitFor(() => expect(host.candidates).toHaveBeenCalled())
  expect(await run({ kind: 'poll' })).toHaveProperty('value.agent.running', 'check_snapshot')
  expect(await step('check_logs')).toHaveProperty('value.step.reason', 'busy')
  await run({ kind: 'revoke' })
  done()
  expect(await slow).toHaveProperty('value.step.reason', 'approval-revoked')
  preview.dispose()
})
it('beendet die Freigabe nach 15 Minuten, Absturz oder Verlust des Fensters', async () => {
  vi.useFakeTimers()
  try {
    const { preview, host, run, grant, scopes, page } = await approved()
    vi.advanceTimersByTime(15 * 60000)
    expect(preview.browserGrant(one)).toBeUndefined()
    await run(grant)
    expect(preview.browserGrant(one)).toBeTruthy()
    host.crash('t1')
    expect(preview.browserGrant(one)).toBeUndefined()
    scopes.endScopeOf(page)
    preview.dispose()
  } finally {
    vi.useRealTimers()
  }
})

it('zeigt höchstens 32 HTTP-Ergebnisse und trennt aufeinanderfolgende Freigaben', async () => {
  const { run, open, host, preview } = setup()
  const dispose = vi.fn()
  const watch = vi.fn<NonNullable<typeof host.network>>(() => ({ dispose }))
  host.network = watch
  await open()
  expect(watch).not.toHaveBeenCalled()
  const grant = { kind: 'grant', tabId: 't1', epoch: 1, scope: 'observe', confirmed: true } as const
  await run(grant)
  const old = watch.mock.calls[0]![1]
  for (let i = 0; i < 35; i++) old({ method: 'GET', status: 200, path: '/api/' + i })
  const logs = () => run({ kind: 'step', grantId: preview.browserGrant(one)!, name: 'check_logs', input: {} })
  const first = await logs()
  expect(first).toHaveProperty('value.step.result.network.length', 32)
  expect(first).toHaveProperty('value.step.result.network.0.path', '/api/3')
  await run(grant)
  expect(dispose).toHaveBeenCalledOnce()
  old({ method: 'POST', status: 'failed', path: '/old' })
  expect(await logs()).toHaveProperty('value.step.result.network', [])
  await run({ kind: 'revoke' })
  expect(dispose).toHaveBeenCalledTimes(2)
  preview.dispose()
})
