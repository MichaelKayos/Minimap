/**
 * Die eine Quelle der Ereignisse `session.*` (session-ereignisse/01): Was die Abfrage von `claude agents` an
 * Änderungen findet, geht hier mit `kind`, `provider` und der Umgebung aus `cwd` an den Sink.
 */
import { resolve } from 'node:path'
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { createSessionEvents } from '@src/main/sessions/session-events'
import type { EnvironmentFolders } from '@src/main/sessions/session-list'
import { absolutePath } from '@src/shared/brands'
import { recordingEvents } from '@tests/fakes/event-sink'
import { asObject } from '@src/shared/util/as-object'
import { sid } from '@tests/fakes/session-id'
import { nativeEntry } from '@tests/fakes/native-entry'
import { config as configSchema, runId } from '@src/shared/sessions/native-values'
import type { SessionId } from '@src/shared/brands'

const project = absolutePath(resolve('projekt'))
const inside = absolutePath(resolve('projekt', 'src'))
const worktree = absolutePath(resolve('projekt.worktrees', 'x'))
const open: EnvironmentFolders[] = [{ path: project, roots: [worktree], removed: [] }]

const run = (text: string) => v.parse(runId, text)
const config = () => v.parse(configSchema, { model: 'm', effort: null, profile: 'read-only', cwd: project })

const nativeEntryIn = (sessionId: SessionId) => nativeEntry({ sessionId, environment: project })

function setup(environments: readonly EnvironmentFolders[] = open) {
  const sink = recordingEvents()
  const lookup = vi.fn(() => environments)
  const source = createSessionEvents({ sink, environments: lookup })
  const payloads = () => sink.events.map(({ name, payload }) => [name, payload])
  return { source, payloads, lookup }
}

describe('CLI-Seite: Änderungen aus der Abfrage', () => {
  it('ein neuer Status kommt mit kind cli, provider claude und der Umgebung des Arbeitsordners', () => {
    const { source, payloads } = setup()

    source.cliChanged({ kind: 'status', sessionId: sid('s1'), status: 'needs-you' }, inside)

    expect(payloads()).toEqual([
      [
        'session.status-changed',
        { sessionId: 's1', status: 'needs-you', kind: 'cli', provider: 'claude', environment: project }
      ]
    ])
  })

  it('ein Arbeitsordner in einem Worktree gehört zur Umgebung, wie in der Liste der Sessions', () => {
    const { source, payloads } = setup()

    source.cliChanged({ kind: 'status', sessionId: sid('s1'), status: 'free' }, absolutePath(resolve(worktree, 'sub')))

    expect(payloads()).toEqual([
      [
        'session.status-changed',
        { sessionId: 's1', status: 'free', kind: 'cli', provider: 'claude', environment: project }
      ]
    ])
  })

  it('ohne Arbeitsordner fehlt die Umgebung, und niemand wird gefragt', () => {
    const { source, payloads, lookup } = setup()

    source.cliChanged({ kind: 'status', sessionId: sid('s1'), status: 'running' }, undefined)

    expect(lookup).not.toHaveBeenCalled()
    expect(payloads()).toEqual([
      ['session.status-changed', { sessionId: 's1', status: 'running', kind: 'cli', provider: 'claude' }]
    ])
  })

  it('außerhalb jeder offenen Umgebung fehlt das Feld, statt leer zu sein', () => {
    const { source, payloads } = setup()

    source.cliChanged({ kind: 'status', sessionId: sid('s1'), status: 'free' }, absolutePath(resolve('anderswo')))

    const [[, payload]] = payloads() as [[string, object]]
    expect(payload).not.toHaveProperty('environment')
    expect(payload).not.toHaveProperty('parent')
  })

  it('das Ende trägt kind und provider, keine Umgebung', () => {
    const { source, payloads, lookup } = setup()

    source.cliChanged({ kind: 'ended', sessionId: sid('s1') }, inside)

    expect(lookup).not.toHaveBeenCalled()
    expect(payloads()).toEqual([['session.ended', { sessionId: 's1', kind: 'cli', provider: 'claude' }]])
  })

  it('meldet nie session.run-finished: die CLI kennt kein Ergebnis eines Laufs (session-ereignisse/03)', () => {
    const { source, payloads } = setup()
    source.cliChanged({ kind: 'status', sessionId: sid('s1'), status: 'running' }, inside)
    source.cliChanged({ kind: 'status', sessionId: sid('s1'), status: 'free' }, inside)
    source.cliChanged({ kind: 'ended', sessionId: sid('s1') }, inside)
    expect(payloads().map(([name]) => name)).toEqual([
      'session.status-changed',
      'session.status-changed',
      'session.ended'
    ])
  })

  it('ohne Sink meldet sie nichts und wirft nicht', () => {
    const source = createSessionEvents({ sink: undefined, environments: () => open })
    expect(() => source.cliChanged({ kind: 'ended', sessionId: sid('s1') }, undefined)).not.toThrow()
  })
})

describe('Keine Doppelmeldung (Q11)', () => {
  const nativeId = sid('11111111-1111-4111-8111-111111111111')

  it('eine native Kennung, die auch die Abfrage listet, kommt nur von der nativen Seite', () => {
    const sink = recordingEvents()
    const source = createSessionEvents({ sink, environments: () => open, cliIgnores: () => [nativeId] })
    const entry = nativeEntryIn(nativeId)
    const watch = source.watchNative(entry)

    source.cliChanged({ kind: 'status', sessionId: nativeId, status: 'running' }, inside)
    entry.conversation.snapshot = { ...entry.conversation.snapshot, phase: 'ended' }
    watch.changed()
    source.cliChanged({ kind: 'ended', sessionId: nativeId }, inside)

    expect(sink.events.map(({ name, payload }) => [name, payload])).toEqual([
      ['session.ended', { sessionId: nativeId, kind: 'native', provider: 'claude' }]
    ])
  })

  it('die Session einer Erweiterung steht nicht im Register und kommt weiter von der CLI-Seite', () => {
    const sink = recordingEvents()
    const source = createSessionEvents({ sink, environments: () => open, cliIgnores: () => [nativeId] })

    source.cliChanged({ kind: 'status', sessionId: sid('erweiterung'), status: 'running' }, inside)

    expect(sink.events.map(({ payload }) => payload)).toEqual([
      { sessionId: 'erweiterung', status: 'running', kind: 'cli', provider: 'claude', environment: project }
    ])
  })
})

describe('Native Seite: Wechsel des Status', () => {
  function watched() {
    const sink = recordingEvents()
    const entry = nativeEntryIn(sid('22222222-2222-4222-8222-222222222222'))
    const watch = createSessionEvents({ sink, environments: () => open }).watchNative(entry)
    const statuses = () => sink.events.map((event) => asObject(event.payload)['status'] ?? event.name)
    return { sink, entry, watch, statuses }
  }

  it('der Stand beim Beobachten ist der Ausgangspunkt: ohne Wechsel keine Meldung', () => {
    const { watch, statuses } = watched()
    watch.changed()
    watch.changed()
    expect(statuses()).toEqual([])
  })

  it('announce meldet den Status einer neuen Session auch ohne Wechsel, danach nur Wechsel', () => {
    const { watch, statuses } = watched()
    watch.announce()
    watch.changed()
    expect(statuses()).toEqual(['free'])
  })

  it('reconnecting und interrupting zählen als running: der Wechsel dorthin meldet nichts', () => {
    const { entry, watch, statuses } = watched()
    const free = entry.conversation.snapshot
    const active = { ...free, phase: 'active' as const, runId: run('r1'), config: config(), pending: [] }
    const steps = [
      active,
      { ...active, control: 'reconnecting' as const },
      active,
      { ...active, control: 'interrupting' as const }
    ]
    for (const step of steps) {
      entry.conversation.snapshot = step
      watch.changed()
    }
    expect(statuses()).toEqual(['running'])
  })

  it('trägt Umgebung, Anbieter und bei einer Subsession die Elternsession', () => {
    const { sink, entry, watch } = watched()
    const parent = sid('33333333-3333-4333-8333-333333333333')
    entry.parentLink = { kind: 'task', id: 'link', sessionId: parent }
    watch.announce()
    expect(sink.events[0]?.payload).toEqual({
      sessionId: entry.conversation.snapshot.sessionId,
      kind: 'native',
      provider: 'claude',
      status: 'free',
      environment: project,
      parent
    })
  })
})
