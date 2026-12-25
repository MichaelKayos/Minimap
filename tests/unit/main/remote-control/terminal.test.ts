import { describe, it, expect, vi } from 'vitest'
import type { SessionLocation, SessionStatus } from '@src/shared/session'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import { terminalAccess } from '@src/main/remote-control/terminal'
import { nativeComputer, page } from './native-computer'

/** Ein Anbieter nur aus Daten, dessen Sessions anders als bei Claude Code als *Terminal* in der Liste stehen. */
vi.mock('@src/shared/rename/prompt-patterns', async (original) => {
  const module = await original<typeof import('@src/shared/rename/prompt-patterns')>()
  const own = { ...module.claudePrompt, listedAs: 'terminal' }
  return { ...module, promptPatterns: { ...module.promptPatterns, eigen: own } }
})

/** Ein verbundenes Terminal, dessen Eingabe, Lauf und Verbindung der Test ändert. */
function connected(first: SessionStatus = 'free', providerId?: string, location: SessionLocation = 'background') {
  const environment = { path: absolutePath('/repo'), name: 'Repo' }
  const owner = page(1)
  const state = { attached: true, value: '', status: first, identity: 'eins' }
  const screen = async () => {
    const line = '─'.repeat(30)
    return {
      rows: [line, '❯ ' + state.value, line].map((text) => ({ text, solid: text })),
      cursorRow: 1,
      cursorColumn: 2 + state.value.length
    }
  }
  const write = vi.fn((data: string) => {
    state.value = data === '\r' ? '' : data.slice(6, -6)
    return true
  })
  const listed = async () => ({ location, status: state.status })
  const readOnly = { sequence: 0, status: 'free' as const, writable: false, turns: [] }
  const { sources } = nativeComputer()
  sources.registry = { environmentPages: () => [{ page: owner, environment }] }
  Object.assign(sources.list, { listedNow: listed, listedAfresh: listed })
  Object.assign(sources.terminals, {
    terminalOwner: () => (state.attached ? owner : undefined),
    terminalForInput: () => ({ identity: state.identity, screen, write }),
    beginPrompt: () => true
  })
  const terminal = terminalAccess(sources, async () => readOnly)
  const access = terminal(
    { id: sid('a'), providerId, cwd: '/repo', archived: false, lastActivity: 1 },
    environment,
    () => true
  )
  return { access, state, write, readOnly }
}

it('sendet nur an die noch geöffnete Eingabe und lehnt Befehle und doppelte Eingaben ab', async () => {
  const { access, state, write, readOnly } = connected()
  const shown = await access.read()
  expect(shown?.writable).toBe(true)
  expect(await access.send('/exit', shown!.sequence)).toEqual({ reason: 'command' })
  expect(await access.send('Weiter', shown!.sequence)).toEqual({ value: true })
  expect(await access.send('Weiter', shown!.sequence)).toEqual({ reason: 'changed' })
  const next = await access.read()
  state.value = 'Lokal'
  expect(await access.act({ id: 'a', decision: 'key', key: 'enter', sequence: next!.sequence })).toEqual({
    reason: 'changed'
  })
  const updated = await access.read()
  expect(await access.act({ id: 'a', decision: 'key', key: 'escape', sequence: updated!.sequence })).toEqual({
    value: true
  })
  state.attached = false
  expect(await access.send('Falsch', next!.sequence)).toEqual({ reason: 'changed' })
  expect(await access.read()).toBe(readOnly)
  expect(write.mock.calls).toEqual([['\x1b[200~Weiter\x1b[201~'], ['\r'], ['\x1b']])
})

it.each(['claude', 'claude:2f0c7f0e-6c1e-4b59-9d6f-0d9f5b1f2a11'])('tippt einen Auftrag an %s', async (providerId) => {
  const { access, write } = connected('free', providerId)
  const { sequence } = (await access.read())!
  expect(await access.send('Weiter', sequence)).toEqual({ value: true })
  expect(write.mock.calls).toEqual([['\x1b[200~Weiter\x1b[201~'], ['\r']])
})

it('tippt mit dem Muster des Anbieters der Session, nicht mit dem von Claude Code', async () => {
  const { access, write } = connected('free', 'eigen', 'terminal')
  const { sequence } = (await access.read())!
  expect(await access.send('Weiter', sequence)).toEqual({ value: true })
  expect(write).toHaveBeenCalledTimes(2)
})

it.each(['unbekannt'])('lehnt einen Auftrag an %s ohne Muster ab und tippt nichts; Tasten gehen', async (id) => {
  const { access, write } = connected('free', id)
  const { sequence, writable } = (await access.read())!
  expect(writable).toBe(false)
  expect(await access.send('Weiter', sequence)).toEqual({ reason: 'unsuited' })
  expect(write).not.toHaveBeenCalled()
  expect(await access.act({ id: 'a', decision: 'key', key: 'escape', sequence })).toEqual({ value: true })
})

describe('Strg+C meint das Laufende, nicht einen Bildschirm', () => {
  type Access = ReturnType<typeof connected>['access']
  const press = (access: Access, key: 'interrupt' | 'enter', sequence: number) =>
    access.act({ id: 'a', decision: 'key', key, sequence })

  it('gilt auch, wenn der Bildschirm inzwischen weiterlief, Enter nicht', async () => {
    const { access, state, write } = connected('running')
    const { sequence } = (await access.read())!
    state.value = 'mehr Ausgabe'
    expect(await press(access, 'enter', sequence)).toEqual({ reason: 'changed' })
    await access.read()
    state.value = 'noch mehr'
    expect(await press(access, 'enter', sequence)).toEqual({ reason: 'changed' })
    expect(await press(access, 'interrupt', sequence)).toEqual({ value: true })
    expect(write.mock.calls).toEqual([['\x03']])
    // Ein zweites Strg+C beendete die CLI: Es braucht einen neuen Stand.
    expect(await press(access, 'interrupt', sequence)).toEqual({ reason: 'changed' })
  })

  it.each([
    ['ein anderes Terminal hängt', { identity: 'zwei' }],
    ['der Lauf endete', { status: 'free' as const }]
  ])('gilt nicht mehr, wenn %s', async (_name, change) => {
    for (const readBetween of [false, true]) {
      const { access, state, write } = connected('running')
      const { sequence } = (await access.read())!
      Object.assign(state, change)
      if (readBetween) await access.read()
      expect(await press(access, 'interrupt', sequence)).toEqual({ reason: 'changed' })
      expect(write).not.toHaveBeenCalled()
    }
  })

  it('erkennt auch einen neuen Lauf nach einem beendeten', async () => {
    const { access, state } = connected('running')
    const { sequence } = (await access.read())!
    state.status = 'free'
    await access.read()
    state.status = 'running'
    const now = (await access.read())!
    expect(await press(access, 'interrupt', sequence)).toEqual({ reason: 'changed' })
    state.status = 'needs-you'
    await access.read()
    expect(await press(access, 'interrupt', now.sequence)).toEqual({ value: true })
  })
})

it.each(['# Titel', '!ls', '\n /exit'])(
  'nennt den Anfang als Grund, wenn der Auftrag als Befehl gälte: %s',
  async (text) => {
    const { access, write } = connected()
    const { sequence } = (await access.read())!
    expect(await access.send(text, sequence)).toEqual({ reason: 'command' })
    expect(write).not.toHaveBeenCalled()
    // Der Stand bleibt gültig: Der verbesserte Auftrag geht gleich hinaus.
    expect(await access.send('Weiter', sequence)).toEqual({ value: true })
  }
)
