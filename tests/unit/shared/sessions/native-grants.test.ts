import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { grantFor, granted, nativeGrant, nextGrants } from '@src/shared/sessions/native-grants'
import { nativeAnswer } from '@src/shared/sessions/native-provider'
import { applyNativeEvent, nativeEvent, nativeSnapshot, type NativeSnapshot } from '@src/shared/sessions/native-session'

const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
const free = v.parse(nativeSnapshot, {
  sessionId,
  providerId: 'codex',
  accountId: 'local',
  threadId: 'thread',
  sequence: 0,
  lastRun: null,
  phase: 'free'
})
const run = { runId: 'run' }
const config = { cwd: '/repo', model: 'm', effort: null, profile: 'approval' }
const subject = 'egal'
const file = { requestId: 'a', actionId: 'edit', kind: 'file', subject: 'src/a.ts' }
const command = { requestId: 'b', actionId: 'shell', kind: 'command', subject: 'rm -rf build' }

function event(state: NativeSnapshot, fields: object) {
  return v.parse(nativeEvent, { sessionId, sequence: state.sequence + 1, ...fields })
}
function step(state: NativeSnapshot, fields: object) {
  return v.parse(nativeSnapshot, applyNativeEvent(state, event(state, fields)))
}
const waiting = step(
  step(step(free, { ...run, kind: 'started', config }), { ...run, kind: 'requested', request: file }),
  {
    ...run,
    kind: 'requested',
    request: command
  }
)

describe('Erlaubnis für die Session', () => {
  it('kennt die neue Entscheidung in Antwort und bestätigtem Ende', () => {
    const target = { sessionId, ...run, requestId: 'a', actionId: 'edit', subject: 'src/a.ts' }
    expect(v.is(nativeAnswer, { ...target, decision: 'approve-session' })).toBe(true)
    expect(
      v.is(nativeEvent, {
        sessionId,
        sequence: 1,
        ...run,
        kind: 'resolved',
        decision: 'approve-session',
        requestId: 'a',
        actionId: 'edit'
      })
    ).toBe(true)
    expect(v.is(nativeAnswer, { ...target, decision: 'approve-session', text: 'ja' })).toBe(false)
  })

  it('erteilt alle Dateiänderungen und genau einen Befehl für die Session, nie Fragen', () => {
    expect(grantFor({ kind: 'file', subject })).toEqual({ kind: 'file' })
    expect(grantFor({ kind: 'command', subject: 'npm test' })).toEqual({ kind: 'command', command: 'npm test' })
    expect(grantFor({ kind: 'question', subject })).toBeUndefined()
    expect(v.is(nativeGrant, { kind: 'command' })).toBe(false)
  })

  it.each(['npm test ', 'npm test && rm -rf build', 'npm  test', 'NPM test', 'npm test\nrm -rf build'])(
    'fragt nach erlaubtem „npm test“ bei „%s“ wieder',
    (other) => {
      const grants = [{ kind: 'command' as const, command: 'npm test' }]
      expect(granted(grants, { kind: 'command', subject: 'npm test' })).toBe(true)
      expect(granted(grants, { kind: 'command', subject: other })).toBe(false)
      expect(granted(grants, { kind: 'file', subject: 'npm test' })).toBe(false)
    }
  )

  it('erlaubt mit „Alles erlauben“ jede Aktion, auch ein Werkzeug ohne Namen, aber beantwortet keine Frage', () => {
    const all = [{ kind: 'all' as const }]
    for (const kind of ['file', 'command', 'tool'] as const) expect(granted(all, { kind, subject })).toBe(true)
    expect(granted(all, { kind: 'question', subject })).toBe(false)
    const target = { ...run, kind: 'resolved', decision: 'approve-session', requestId: 'b', actionId: 'shell' }
    expect(nextGrants(all, waiting, event(waiting, target))).toBe(all)
  })

  it('merkt mehrere Befehle nebeneinander', () => {
    const resolved = event(waiting, {
      ...run,
      kind: 'resolved',
      decision: 'approve-session',
      requestId: 'b',
      actionId: 'shell'
    })
    const known = { kind: 'command' as const, command: 'npm test' }
    expect(nextGrants([known], waiting, resolved)).toEqual([known, { kind: 'command', command: 'rm -rf build' }])
  })

  it('erteilt Werkzeuge je Name, nie ohne Namen (ollama-integration/11)', () => {
    expect(grantFor({ kind: 'tool', subject, tool: 'docs__search' })).toEqual({ kind: 'tool', name: 'docs__search' })
    expect(grantFor({ kind: 'tool', subject })).toBeUndefined()
    expect(v.is(nativeGrant, { kind: 'tool', name: 'docs__search' })).toBe(true)
    expect(v.is(nativeGrant, { kind: 'tool' })).toBe(false)
    const grants = [{ kind: 'tool' as const, name: 'docs__search' }]
    expect(granted(grants, { kind: 'tool', subject, tool: 'docs__search' })).toBe(true)
    expect(granted(grants, { kind: 'tool', subject, tool: 'docs__fetch' })).toBe(false)
    expect(granted(grants, { kind: 'tool', subject })).toBe(false)
    expect(granted(grants, { kind: 'file', subject })).toBe(false)
    expect(granted([{ kind: 'file' }], { kind: 'tool', subject, tool: 'docs__search' })).toBe(false)
  })

  it('hängt eine Werkzeugfreigabe am Eintrag des Servers: ein anderer Eintrag fragt wieder (G35)', () => {
    const request = { kind: 'tool', subject, tool: 'docs__search', serverEntry: 'a1b2c3d4e5f6' } as const
    expect(grantFor(request)).toEqual({ kind: 'tool', name: 'docs__search', serverEntry: 'a1b2c3d4e5f6' })
    const grants = [grantFor(request)!]
    expect(granted(grants, request)).toBe(true)
    expect(granted(grants, { ...request, serverEntry: '0f0f0f0f0f0f' })).toBe(false)
    expect(granted(grants, { kind: 'tool', subject, tool: 'docs__search' })).toBe(false)
    expect(granted([{ kind: 'tool', name: 'docs__search' }], request)).toBe(false)
  })

  it('merkt je Werkzeug eine eigene Erlaubnis nach bestätigtem Ende', () => {
    const tool = { requestId: 't', actionId: 'call', kind: 'tool', tool: 'docs__search', subject: 'docs__search\n{}' }
    const asked = step(waiting, { ...run, kind: 'requested', request: tool })
    const resolved = event(asked, {
      ...run,
      kind: 'resolved',
      decision: 'approve-session',
      requestId: 't',
      actionId: 'call'
    })
    const grants = nextGrants([{ kind: 'tool', name: 'other' }], asked, resolved)
    expect(grants).toEqual([
      { kind: 'tool', name: 'other' },
      { kind: 'tool', name: 'docs__search' }
    ])
    expect(nextGrants(grants, asked, resolved)).toBe(grants)
  })

  it('gilt nach bestätigtem Ende mit der neuen Entscheidung für weitere Dateiänderungen', () => {
    const resolved = event(waiting, {
      ...run,
      kind: 'resolved',
      decision: 'approve-session',
      requestId: 'a',
      actionId: 'edit'
    })
    const grants = nextGrants([], waiting, resolved)
    expect(grants).toEqual([{ kind: 'file' }])
    expect(granted(grants, { kind: 'file', subject })).toBe(true)
    expect(granted(grants, { kind: 'command', subject })).toBe(false)
    expect(nextGrants(grants, waiting, resolved)).toBe(grants)
  })

  it('erteilt nichts bei einmaliger Freigabe, oder für unbekannte Anfragen', () => {
    const once = event(waiting, { ...run, kind: 'resolved', decision: 'approve', requestId: 'a', actionId: 'edit' })
    const other = event(waiting, {
      ...run,
      kind: 'resolved',
      decision: 'approve-session',
      requestId: 'x',
      actionId: 'edit'
    })
    for (const item of [once, other]) expect(nextGrants([], waiting, item)).toEqual([])
  })

  it('bleibt über neue Läufe bestehen und endet erst mit dem Schließen der Session', () => {
    const grants = [{ kind: 'file' as const }]
    const denied = step(waiting, { ...run, kind: 'resolved', decision: 'deny', requestId: 'b', actionId: 'shell' })
    const answered = step(denied, { ...run, kind: 'resolved', decision: 'approve', requestId: 'a', actionId: 'edit' })
    const done = step(answered, { ...run, kind: 'completed' })
    expect(nextGrants(grants, waiting, event(waiting, { ...run, kind: 'completed' }))).toBe(grants)
    expect(nextGrants(grants, done, event(done, { ...run, runId: 'next', kind: 'started', config }))).toBe(grants)
    expect(nextGrants(grants, done, event(done, { kind: 'connection-lost' }))).toBe(grants)
    expect(nextGrants(grants, done, event(done, { kind: 'closed' }))).toEqual([])
  })
})
