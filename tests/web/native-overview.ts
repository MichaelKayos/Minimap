import * as v from 'valibot'
import { contract } from '../../src/shared/contract'
import { storedLayout } from '../../src/shared/contract/stored-layout'
import { conversation } from '../../src/shared/contract/native'
import { sampleSettings } from './sample-settings'
import type { FakeTransport } from '../support/fake-transport'

/** Eine App-Daten-Ablage im Testfenster überlebt den Neuaufbau der Seite. */
export function mixedSessions(fake: FakeTransport, sent?: () => void) {
  const { native, app, newSession, settings } = contract
  const { answer, emit } = fake
  const cwd = '/beispiel/nordlicht'
  const treeMode = new URLSearchParams(location.search).has('tree')
  const names = {
    name: 'session-1234',
    branch: 'minimap/session-1234',
    path: '/beispiel/nordlicht.worktrees/session-1234'
  }
  let created = false
  let activeFolder = cwd
  const value = v.parse(conversation, {
    snapshot: {
      phase: 'free',
      sequence: 0,
      lastRun: null,
      providerId: sessionStorage.getItem('provider') ?? 'codex',
      accountId: 'local',
      threadId: 'demo',
      sessionId: 'aa34714f-80e9-4cec-9f7b-8c5c6e48b71e'
    },
    history: []
  })
  const id = value.snapshot.sessionId
  let revision = 0
  function overview() {
    const title = sessionStorage.getItem('agent')
    return {
      revision: ++revision,
      sessions: title
        ? [
            {
              id,
              title,
              cwd: activeFolder,
              kind: 'native' as const,
              providerId: value.snapshot.providerId,
              archived: false,
              status: 'free' as const,
              location: 'app' as const,
              lastActivity: 1,
              model: value.snapshot.providerId === 'claude' ? 'claude-demo' : 'demo'
            }
          ]
        : []
    }
  }
  let claudeSignedIn = false
  answer(native.connection, (provider) => {
    if (provider === 'claude' && !claudeSignedIn) {
      claudeSignedIn = true
      return { state: 'sign-in-required', subscription: false, reason: 'signed-out' }
    }
    return { state: 'ready', subscription: true, accountId: value.snapshot.accountId }
  })
  answer(native.capabilities, (provider) => ({
    value: {
      version: '1',
      features: {
        stream: 'confirmed',
        sandbox: 'confirmed',
        'file-approval': 'confirmed',
        'command-approval': 'confirmed'
      },
      models:
        provider === 'claude'
          ? [{ id: 'claude-demo', defaultEffort: null, efforts: [] }]
          : [
              { id: 'demo', defaultEffort: null, efforts: [] },
              { id: 'review', defaultEffort: null, efforts: [] }
            ],
      profiles: ['read-only', 'approval']
    }
  }))
  answer(native.overview, overview)
  answer(native.folders, () => ({
    value: [
      { key: 'root', path: cwd, busy: false },
      ...(created ? [{ key: 'linked', path: names.path, busy: false }] : [])
    ]
  }))
  answer(native.open, (input) => {
    if (treeMode) {
      if (!created || typeof input === 'string' || input.folder !== 'linked') return { reason: 'missing-folder' }
      activeFolder = names.path
    }
    const provider = typeof input === 'string' ? input : input.providerId
    value.snapshot.providerId = provider
    sessionStorage.setItem('provider', provider)
    if (sent) {
      sessionStorage.setItem('agent', 'Simulierte Überarbeitung')
      emit(native.overviewChanged, overview())
    }
    return { value }
  })
  if (sent) {
    answer(native.list, () => ({ value: sessionStorage.getItem('agent') ? [value.snapshot] : [] }))
    answer(native.start, ({ prompt, commandId, sessionId, expectedSequence }) => {
      if (sessionId !== id || expectedSequence !== value.snapshot.sequence) return { reason: 'wrong-run' as const }
      const event = () => ({ sessionId, runId: commandId, sequence: ++value.snapshot.sequence })
      const config = { model: 'demo', cwd, effort: null, profile: 'read-only' }
      value.history.push(
        v.parse(conversation.entries.history.item, {
          commandId,
          prompt,
          events: [
            { ...event(), kind: 'started', config },
            { ...event(), kind: 'text-delta', text: 'Simulierte Änderung am Pegelbuch' },
            { ...event(), kind: 'completed' }
          ]
        })
      )
      sent()
      return { value }
    })
  }
  answer(native.rename, ({ name }) => {
    sessionStorage.setItem('agent', name)
    emit(native.overviewChanged, overview())
    return { value: true }
  })
  answer(native.saveDraft, () => ({ value: true }))
  answer(native.snapshot, () => ({ value }))
  answer(newSession.worktreeForm, () =>
    treeMode
      ? { base: 'main', bases: ['main', 'develop'], names, dirty: true, short: '1234' }
      : { unavailable: 'no-git', bases: [], dirty: false, short: 'x' }
  )
  answer(newSession.provision, ({ worktree }) => {
    if (created || worktree.base !== 'develop' || worktree.expected.path !== names.path)
      throw Error('Unerwartete Arbeitskopie')
    created = true
    return {
      ok: false,
      worktree: names.path,
      setup: ['npm ci'],
      failure: { kind: 'setup-approval', message: 'npm ci' }
    }
  })
  answer(contract.git.prepareWorktree, ({ path, approved }) =>
    path === names.path && approved?.[0] === 'npm ci' ? { ok: true } : { ok: false, reason: 'unknown' }
  )
  answer(settings.all, () => ({
    ...sampleSettings(),
    preferredSessionKind: sessionStorage.getItem('kind') === 'native' ? 'native' : 'terminal'
  }))
  answer(settings.set, (change) => {
    if (change.key === 'preferredSessionKind') sessionStorage.setItem('kind', change.value)
  })
  answer(app.layout, () => {
    const read = v.safeParse(storedLayout, JSON.parse(sessionStorage.getItem('layout') ?? 'null'))
    return read.success ? { layout: read.output, missing: [] } : null
  })
  answer(app.setLayout, (input) => {
    sessionStorage.setItem('layout', JSON.stringify(input && 'layout' in input ? input.layout : input))
    return 'stored'
  })
}
