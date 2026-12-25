import { describe, it, expect, vi } from 'vitest'
import type { SessionStatus } from '@src/shared/session'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import { terminalAccess } from '@src/main/remote-control/terminal'
import { nativeComputer, page } from './native-computer'

/** Ein verbundenes Terminal, dessen Eingabe, Lauf und Verbindung der Test ändert. */
function connected(first: SessionStatus = 'free') {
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
  const listed = async () => ({ location: 'background' as const, status: state.status })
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
  const access = terminal({ id: sid('a'), cwd: '/repo', archived: false, lastActivity: 1 }, environment, () => true)
  return { access, state, write, readOnly }
}

it('sendet nur an die noch geöffnete Eingabe und lehnt Befehle und doppelte Eingaben ab', async () => {
  const { access, state, write, readOnly } = connected()
  const shown = await access.read()
  expect(shown?.writable).toBe(true)
  expect(await access.send('/exit', shown!.sequence)).toEqual({ reason: 'unsuited' })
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
