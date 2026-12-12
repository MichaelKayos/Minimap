import * as v from 'valibot'
import { contract } from '../../src/shared/contract'
import { storedLayout } from '../../src/shared/contract/stored-layout'
import { conversation } from '../../src/shared/contract/native'
import { settingDefaults } from '../../src/shared/settings'
import type { FakeTransport } from '../support/fake-transport'

/** Eine App-Daten-Ablage im Testfenster überlebt den Neuaufbau der Seite. */
export function mixedSessions(fake: FakeTransport) {
  const { native, app, newSession, settings } = contract
  const { answer, emit } = fake
  const cwd = '/beispiel/nordlicht'
  const value = v.parse(conversation, {
    snapshot: {
      phase: 'free',
      sequence: 0,
      lastRun: null,
      providerId: 'codex',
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
              cwd,
              kind: 'native' as const,
              archived: false,
              status: 'free' as const,
              location: 'app' as const,
              lastActivity: 1,
              model: 'demo'
            }
          ]
        : []
    }
  }
  answer(native.connection, () => ({ state: 'ready', subscription: true, accountId: value.snapshot.accountId }))
  answer(native.capabilities, () => ({
    value: {
      version: '1',
      features: { stream: 'confirmed' },
      models: [{ id: 'demo', defaultEffort: null, efforts: [] }],
      profiles: ['read-only']
    }
  }))
  answer(native.overview, overview)
  answer(native.folders, () => ({ value: [{ key: 'root', path: cwd, busy: false }] }))
  answer(native.open, () => ({ value }))
  answer(native.rename, ({ name }) => {
    sessionStorage.setItem('agent', name)
    emit(native.overviewChanged, overview())
    return { value: true }
  })
  answer(native.snapshot, () => ({ value }))
  answer(newSession.worktreeForm, () => ({ unavailable: 'no-git', bases: [], dirty: false, short: 'x' }))
  answer(settings.all, () => ({
    ...settingDefaults(),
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
