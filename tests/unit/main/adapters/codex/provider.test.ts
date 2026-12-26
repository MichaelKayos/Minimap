import { it, expect, vi } from 'vitest'
import * as v from 'valibot'
import { threadId } from '@src/shared/sessions/native-values'
import { nativeStart, providerAnswer } from '@src/shared/sessions/native-provider'
import { applyNativeEvent } from '@src/shared/sessions/native-session'
import { createCodex } from '@src/main/adapters/codex/provider'
import { open, config, bound, setup } from './test-server'
const input = v.parse(nativeStart, { sessionId: open.sessionId, runId: 'one', prompt: 'Test', references: [], config })

it('prüft bei gleichem Zugang erneut, ob das Konto das gewählte Modell verwenden darf', async () => {
  const { provider, models, emit, latest } = setup()
  await provider.open(open, emit)
  models.mockResolvedValue({ value: [] })
  expect(await provider.start(input)).toEqual({ reason: 'unsupported' })
  expect(latest().sent.some((event) => event['method'] === 'turn/start')).toBe(false)
})

it('misst das letzte Kontextfenster mit Zeitpunkt nur im gebundenen Lauf, meldet Verdichtung als Beobachtung und verwirft den Stand', async () => {
  const { provider, events, emit, latest } = setup()
  await provider.open(open, emit)
  await provider.start(input)
  const method = 'thread/tokenUsage/updated'
  const tokenUsage = { last: { totalTokens: 200 }, total: { totalTokens: 9000 }, modelContextWindow: 2048 }
  const update = { ...bound, tokenUsage }
  latest().send(method, { ...update, threadId: 'other' })
  latest().send(method, { ...update, turnId: 'other' })
  for (const patch of [
    { last: null },
    { last: { totalTokens: -1 } },
    { last: { totalTokens: '1' } },
    { last: { totalTokens: 0.5 } },
    { modelContextWindow: 0 },
    { modelContextWindow: null }
  ]) {
    latest().send(method, { ...bound, tokenUsage: { ...tokenUsage, ...patch } })
  }
  latest().send(method, update)
  latest().send('item/completed', { ...bound, item: { type: 'contextCompaction', id: 'compact' } })
  latest().send(method, { ...bound, tokenUsage: { ...tokenUsage, last: { totalTokens: 0 } } })
  latest().send('thread/compacted', bound)
  expect(events.slice(1)).toMatchObject([
    {
      kind: 'context-usage',
      usage: { used: 200, limit: 2048, origin: 'reported', measuredAt: expect.any(Number) },
      sequence: 2,
      runId: 'one',
      sessionId: open.sessionId
    },
    // Erst die Beobachtung ohne Auftrags-ID, dann das Zurücksetzen der Messung (Ticket 71).
    { kind: 'compacted', outcome: 'completed', sequence: 3, runId: 'one' },
    { kind: 'context-usage', usage: null, sequence: 4 },
    { kind: 'context-usage', usage: { used: 0, limit: 2048, origin: 'reported' }, sequence: 5 },
    { kind: 'compacted', outcome: 'completed', sequence: 6 },
    { kind: 'context-usage', usage: null, sequence: 7 }
  ])
  expect(events.filter((event) => event.kind === 'compacted' && 'requestId' in event)).toEqual([])
  provider.dispose()
})

it.each([true, false])('übergibt Bilddaten nur an ein passendes Modell, Bildunterstützung %s', async (images) => {
  const { provider, emit, latest } = setup(false, images)
  await provider.open(open, emit)
  const url = 'data:image/png;base64,iVBORw0KGgo='
  const result = await provider.start(
    v.parse(nativeStart, {
      ...input,
      references: [{ kind: 'attachment', name: 'screen.png' }],
      contents: [{ index: 0, text: url }]
    })
  )
  const turn = latest().sent.find((item) => item['method'] === 'turn/start')
  if (images)
    expect(turn?.['params']).toMatchObject({
      input: [{ type: 'text' }, { type: 'image', url }, { type: 'text', text: 'Test' }]
    })
  else {
    expect(result).toEqual({ reason: 'unsupported' })
    expect(turn).toBeUndefined()
  }
})

it('weist nicht zuordenbare Serveranfragen auch außerhalb eines Laufs zurück', async () => {
  const { provider, emit, latest, events } = setup()
  await provider.open(open, emit)
  latest().send('unknown', {}, 11)
  await provider.start(input)
  latest().send('unknown', {}, 12)
  latest().send('item/fileChange/requestApproval', { ...bound, turnId: 'other' }, 13)
  latest().send('turn/completed', { ...bound, turn: { id: 'turn', status: 'completed' } }, 14)
  for (const id of [11, 12, 13, 14])
    expect(latest().sent).toContainEqual({ id, error: { code: -32601, message: 'Unsupported' } })
  expect(events.map((event) => event.kind)).toEqual(['started', 'unknown-message'])
})

it('startet mit bestätigtem Anbieter, streamt und wartet nach dem Interrupt auf das Ende', async () => {
  const { provider, events, emit, latest } = setup()
  const result = await provider.open(open, emit)
  if ('reason' in result) throw new Error(result.reason)
  expect(await provider.start(input)).toEqual({ value: true })
  latest().send('item/agentMessage/delta', { ...bound, delta: 'Text' })
  latest().send('turn/completed', { threadId: 'thread', turn: { id: 'other', status: 'completed' } })
  await provider.interrupt(input)
  expect(events.map((e) => e.kind)).toEqual(['started', 'text-delta'])
  latest().send('turn/completed', { threadId: 'thread', turn: { id: 'turn', status: 'interrupted' } })
  let state = result.value
  for (const event of events) {
    const next = applyNativeEvent(state, event)
    if ('reason' in next) throw new Error(next.reason)
    state = next
  }
  expect(state.lastRun?.result.kind).toBe('interrupted')
  expect(latest().sent.find((x) => x['method'] === 'turn/start')?.['params']).toMatchObject({
    model: config.model,
    effort: 'low',
    approvalPolicy: 'never',
    sandboxPolicy: { type: 'readOnly' }
  })
})

it('bindet nach Wechsel des Zugangs denselben Thread und ignoriert den alten Prozess', async () => {
  const { provider, events, emit, latest, rotate } = setup()
  await provider.open(open, emit)
  await provider.start(input)
  const old = latest()
  old.send('turn/completed', { threadId: 'thread', turn: { id: 'turn', status: 'completed' } })
  rotate()
  expect(await provider.start(v.parse(nativeStart, { ...input, runId: 'two' }))).toEqual({ value: true })
  expect(latest().sent.find((x) => x['method'] === 'thread/resume')?.['params']).toMatchObject({ threadId: 'thread' })
  old.send('turn/completed', { threadId: 'thread', turn: { id: 'turn', status: 'completed' } })
  latest().end()
  expect(events.map((e) => e.kind)).toEqual(['started', 'completed', 'started', 'connection-lost'])
})

it.each([false, true])(
  'bindet Schreibzugriff an die qualifizierte Laufzeit und genau den Arbeitsordner (%s)',
  async (workspace) => {
    const { provider, emit, latest } = setup(false, false, workspace)
    await provider.open(open, emit)
    const result = await provider.start(v.parse(nativeStart, { ...input, config: { ...config, profile: 'workspace' } }))
    const turn = latest().sent.find((item) => item['method'] === 'turn/start')
    if (!workspace) {
      expect(result).toEqual({ reason: 'unsupported' })
      expect(turn).toBeUndefined()
      return
    }
    expect(result).toEqual({ value: true })
    expect(turn?.['params']).toMatchObject({
      approvalPolicy: 'never',
      sandboxPolicy: {
        type: 'workspaceWrite',
        writableRoots: [open.cwd],
        networkAccess: false,
        excludeTmpdirEnvVar: true,
        excludeSlashTmp: true
      }
    })
  }
)
it('zählt ein Fehlerereignis mit nachfolgendem Abschluss nicht als Erfolg', async () => {
  const { provider, events, emit, latest } = setup()
  await provider.open(open, emit)
  await provider.start(input)
  latest().send('error', { ...bound, error: { codexErrorInfo: 'usageLimitExceeded' } })
  latest().send('turn/completed', { threadId: 'thread', turn: { id: 'turn', status: 'completed' } })
  expect(events.at(-1)).toMatchObject({ kind: 'failed', reason: 'rate-limited' })
})

it('nennt am Limit den Zeitpunkt aus dem gemeldeten Fenster und sendet nichts erneut (mehrere-konten/10)', async () => {
  const { provider, events, emit, latest } = setup()
  await provider.open(open, emit)
  await provider.start(input)
  const resetsAt = Math.floor(Date.now() / 1000) + 3600
  const primary = { windowDurationMins: 300, usedPercent: 100, resetsAt }
  latest().send('account/rateLimits/updated', { rateLimits: { limitId: 'codex', primary } })
  latest().send('error', { ...bound, error: { codexErrorInfo: 'usageLimitExceeded' } })
  latest().send('turn/completed', { threadId: 'thread', turn: { id: 'turn', status: 'failed' } })
  expect(events.at(-1)).toMatchObject({ kind: 'failed', reason: 'rate-limited', until: resetsAt * 1000 })
  expect(latest().sent.filter(({ method }) => method === 'turn/start')).toHaveLength(1)
})

it('eine Dateifreigabe allein erlaubt keine Befehlsanfrage', async () => {
  const { provider, events, emit, latest } = setup(true)
  await provider.open(open, emit)
  await provider.start(v.parse(nativeStart, { ...input, config: { ...config, profile: 'approval' } }))
  latest().send(
    'item/commandExecution/requestApproval',
    { ...bound, itemId: 'cmd', command: 'npm test', cwd: open.cwd },
    21
  )
  expect(latest().sent.at(-1)).toEqual({ id: 21, result: { decision: 'decline' } })
  expect(events.map((e) => e.kind)).toEqual(['started'])
})

it('beantwortet eine gebundene Befehlsanfrage einmal und wartet auf die Auflösung', async () => {
  const { provider, events, emit, latest } = setup(true)
  await provider.open(open, emit)
  await provider.start(v.parse(nativeStart, { ...input, config: { ...config, profile: 'approval', shell: true } }))
  latest().send(
    'item/commandExecution/requestApproval',
    { ...bound, itemId: 'cmd', command: 'git status', cwd: open.cwd },
    21
  )
  const request = events.at(-1)
  if (request?.kind !== 'requested') throw new Error('Anfrage fehlt')
  const { actionId, requestId, subject } = request.request
  const answer = v.parse(providerAnswer, {
    actionId,
    requestId,
    subject,
    decision: 'approve',
    runId: input.runId,
    sessionId: open.sessionId
  })
  expect(await provider.answer({ ...answer, subject: 'changed' })).toEqual({ reason: 'wrong-request' })
  expect(await provider.answer(answer)).toEqual({ value: true })
  expect(await provider.answer(answer)).toEqual({ reason: 'wrong-request' })
  expect(events.at(-1)?.kind).toBe('requested')
  latest().send('serverRequest/resolved', { threadId: 'thread', requestId: 21 })
  expect(events.at(-1)).toMatchObject({ kind: 'resolved', decision: 'approve' })
})

it('übergibt einen zitierten Beitrag getrennt vom Auftrag', async () => {
  const { provider, emit, latest } = setup()
  await provider.open(open, emit)
  const quote = { kind: 'quote', text: 'Antwort' }
  expect(await provider.start(v.parse(nativeStart, { ...input, references: [quote] }))).toEqual({ value: true })
  expect(latest().sent.find((x) => x['method'] === 'turn/start')?.['params']).toMatchObject({
    input: [
      { type: 'text', text: JSON.stringify(quote) + '\n' },
      { type: 'text', text: input.prompt }
    ]
  })
})
it('bindet vor der Dateiantwort nur vorgeschlagene Ziele im Arbeitsordner', async () => {
  const { provider, emit, events, latest } = setup(true)
  await provider.open(open, emit)
  await provider.start(v.parse(nativeStart, { ...input, config: { ...config, profile: 'approval' } }))
  const change = (id: number, path: string) => {
    const itemId = 'file-' + id
    latest().send('item/started', {
      ...bound,
      item: { type: 'fileChange', id: itemId, changes: [{ path, diff: '+x' }] }
    })
    latest().send('item/fileChange/requestApproval', { ...bound, itemId }, id)
  }
  change(77, '../outside')
  expect(latest().sent.at(-1)).toEqual({ id: 77, result: { decision: 'decline' } })
  latest().send('item/started', {
    ...bound,
    item: {
      type: 'fileChange',
      id: 'move',
      changes: [{ path: 'safe.txt', kind: { type: 'update', move_path: '../other.txt' }, diff: '+x' }]
    }
  })
  latest().send('item/fileChange/requestApproval', { ...bound, itemId: 'move' }, 79)
  expect(latest().sent.at(-1)).toEqual({ id: 79, result: { decision: 'decline' } })
  change(78, 'file')
  expect(events.at(-1)).toMatchObject({
    kind: 'requested',
    request: { kind: 'file', subject: 'file\n+x', files: ['file'] }
  })
})

it('erkennt den Katalog und blockiert die ungeprüfte Ausführung', async () => {
  const { provider, emit, latest } = setup()
  expect(await provider.capabilities()).toMatchObject({
    value: { version: '0.175.0', models: [{ id: config.model, efforts: ['low'] }], profiles: ['read-only'] }
  })
  // Verdichtung: nur die Beobachtung ist erkannt, unbestätigt; Auftrag und Abschluss fehlen (Ticket 71).
  expect(await provider.capabilities()).toMatchObject({
    value: {
      features: {
        'compaction-observe': 'unconfirmed',
        'compaction-request': 'unsupported',
        'compaction-completion': 'unsupported'
      }
    }
  })
  expect('compact' in provider).toBe(false)
  await provider.open(open, emit)
  expect(await provider.start(v.parse(nativeStart, { ...input, config: { ...config, profile: 'approval' } }))).toEqual({
    reason: 'unsupported'
  })
  expect(latest().sent.some((data) => data['method'] === 'turn/start')).toBe(false)
})

it('setzt die ursprüngliche Bindung und Zählung beim Öffnen fort', async () => {
  const { provider, emit, events, latest } = setup()
  const first = await provider.open(open, emit)
  if ('reason' in first) throw new Error(first.reason)
  const threadId = first.value.threadId
  await provider.close(open.sessionId)
  expect(await provider.resume({ ...open, threadId, sequence: 11, lastRun: null }, emit)).toMatchObject({
    value: { threadId }
  })
  await provider.start(input)
  expect(events.at(-1)?.sequence).toBe(12)
  latest().send('turn/completed', { threadId, turn: { id: 'turn', status: 'failed' } })
  expect(events.at(-1)).toMatchObject({ kind: 'failed', sequence: 13 })
})

it.each(['not-installed', 'incompatible', 'not-entitled', 'signed-out', 'rate-limited', 'revoked'] as const)(
  'verhindert einen Start bei %s trotz API-Schlüssel',
  async (reason) => {
    const connect = vi.fn()
    const current = vi.fn(async () => ({
      reason: reason === 'not-installed' || reason === 'incompatible' ? ('signed-out' as const) : reason
    }))
    const provider = createCodex({
      access: { current, signIn: current, cancel: vi.fn(), signingIn: () => false, signOut: current },
      server: async () =>
        reason === 'not-installed' || reason === 'incompatible'
          ? { reason }
          : { verified: true, version: '0.175.0', connect },
      version: 'version',
      models: vi.fn()
    })
    vi.stubEnv('OPENAI_API_KEY', 'synthetic')
    try {
      expect(await provider.connection()).toMatchObject({ subscription: false, reason })
      expect(await provider.open(open, vi.fn())).toEqual({ reason })
      expect(connect).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllEnvs()
    }
  }
)

it('führt einen fehlgeschlagenen Befehl getrennt von einer folgenden Dateiänderung', async () => {
  const { provider, events, emit, latest } = setup(true)
  await provider.open(open, emit)
  await provider.start(v.parse(nativeStart, { ...input, config: { ...config, profile: 'approval' } }))
  latest().send('item/completed', {
    ...bound,
    item: {
      id: 'cmd',
      type: 'commandExecution',
      command: 'npm test',
      cwd: open.cwd,
      status: 'failed',
      exitCode: 1,
      aggregatedOutput: 'test failed'
    }
  })
  latest().send('item/completed', {
    ...bound,
    item: { id: 'patch', type: 'fileChange', status: 'completed', changes: [{ path: 'app.ts', diff: '-a\n+b' }] }
  })
  expect(events.slice(1)).toMatchObject([
    {
      kind: 'tool',
      tool: {
        action: 'command',
        status: 'failed',
        target: 'npm test',
        exitCode: 1,
        output: { text: 'test failed', truncated: false }
      }
    },
    {
      kind: 'tool',
      tool: {
        action: 'file',
        status: 'completed',
        target: 'app.ts',
        provenance: 'provider',
        diff: { base: null, coverage: 'unknown', text: '-a\n+b' }
      }
    }
  ])
})

it('verweigert Befehle im Leseprofil und akzeptiert keine zusätzlichen Rechte', async () => {
  const { provider, emit, latest, events } = setup()
  await provider.open(open, emit)
  await provider.start(input)
  latest().send(
    'item/commandExecution/requestApproval',
    { ...bound, itemId: 'cmd', command: 'git status', cwd: open.cwd },
    21
  )
  expect(latest().sent.at(-1)).toEqual({ id: 21, result: { decision: 'decline' } })
  latest().send('item/fileChange/requestApproval', { ...bound, itemId: 'patch' }, 22)
  expect(latest().sent.at(-1)).toEqual({ id: 22, result: { decision: 'decline' } })
  expect(events.map((e) => e.kind)).toEqual(['started'])
})

it('aktiviert nur den geprüften Skill im expliziten Auftrag und belässt das Leseprofil', async () => {
  const { provider, emit, latest } = setup()
  await provider.open(open, emit)
  expect(await provider.skills?.(open.sessionId)).toEqual({ value: ['example'] })
  expect(latest().sent.some((item) => item['method'] === 'turn/start')).toBe(false)
  const start = (id: string) =>
    provider.start(
      v.parse(nativeStart, {
        ...input,
        prompt: '/example Test',
        references: [
          { kind: 'skill', id },
          { kind: 'file', entry: 'code.ts' }
        ],
        contents: [{ index: 1, text: 'hello' }]
      })
    )
  expect(await start('other')).toEqual({ reason: 'unsupported' })
  expect(await start('example')).toEqual({ value: true })
  expect(latest().sent.find((item) => item['method'] === 'turn/start')?.['params']).toMatchObject({
    approvalPolicy: 'never',
    sandboxPolicy: { type: 'readOnly' },
    input: [
      { type: 'text', text: expect.stringContaining('hello') },
      { type: 'text', text: '$example Test' },
      { type: 'skill', name: 'example', path: 'C:/code/.agents/skills/example/SKILL.md' }
    ]
  })
})
it('öffnet bei Abbruch während der Serverprüfung keine verspätete Anmeldung', async () => {
  let finish!: () => void
  const signIn = vi.fn(async () => ({ reason: 'signed-out' as const }))
  const provider = createCodex({
    server: () =>
      new Promise((resolve) => {
        finish = () => resolve({ version: '0.175.0', connect: vi.fn() })
      }),
    access: { signIn, current: signIn, signingIn: () => false, cancel: vi.fn(), signOut: signIn },
    models: vi.fn(),
    version: 'test'
  })
  const result = provider.signIn()
  await provider.cancelSignIn()
  finish()
  expect(await result).toMatchObject({ reason: 'canceled' })
  expect(signIn).not.toHaveBeenCalled()
})
it('verweigert den Wechsel auf eine abweichende Thread-ID beim Fortsetzen', async () => {
  const { provider, emit } = setup()
  const result = await provider.resume(
    { ...open, threadId: v.parse(threadId, 'anderer'), sequence: 0, lastRun: null },
    emit
  )
  expect(result).toEqual({ reason: 'wrong-session' })
})
