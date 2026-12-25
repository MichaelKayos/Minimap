/** Was eine Zeile der Autopiloten in Worten sagt (workflows/74, workflows/76). */
import { describe, expect, it } from 'vitest'
import { PAUSE_REASONS } from '@src/shared/contract/workflow-runs'
import { messagesFor } from '@src/shared/i18n'
import { listAutopilots } from '@src/shared/workflows/autopilots/list'
import { activationLine, detailsOf, githubRead, stateLine } from '@src/renderer/src/workflows/autopilots/lines'
import { active, entry, run } from '@tests/support/autopilot-runs'

const { monitor } = messagesFor('de').workflows
const minutes = (count: number) => count * 60_000

describe('Zustand', () => {
  it('steht als Wort da, ausgesetzt mit seinem Grund', () => {
    expect(stateLine({ state: 'needs-you' })).toBe('braucht dich')
    expect(stateLine({ state: 'halted' })).toBe('angehalten')
    expect(stateLine({ state: 'paused', reason: 'version' })).toBe('ausgesetzt · neue Fassung')
    expect(stateLine({ state: 'paused', reason: 'check' })).toBe('ausgesetzt · nicht startbar')
  })

  it('nennt jeden Pausengrund mit eigenen Worten, auch außerhalb der Autopiloten', () => {
    const lines = PAUSE_REASONS.map((reason) => activationLine({ status: 'paused', reason }, monitor.triggers))
    expect(new Set(lines).size).toBe(PAUSE_REASONS.length)
    expect(lines).toContain('ausgesetzt · nicht mehr dir zugewiesen')
    expect(activationLine({ status: 'active' }, monitor.triggers)).toBe('Aktiv')
  })
})

describe('Was hinter dem Zustand steht', () => {
  const now = 1 + minutes(24)
  it('nennt Pull Request, Titel und Beginn des Laufs', () => {
    const trigger = { kind: 'event', event: 'pull-requests.merged', inputs: { pr: 'number' } }
    const [row] = listAutopilots([entry('a', 'v1')], [active('a')], [run('a', 'running', 1, {}, trigger)])
    expect(row && detailsOf(row, { title: 'Suche' }, now, monitor)).toEqual(['PR 341 · Suche · gestartet vor 24 Min.'])
  })

  it('nennt bei einem angehaltenen Lauf, worauf er wartet, sonst nicht (workflows/90)', () => {
    const until = 'bis PR 352 fertig ist'
    const lines = (phase: 'halted' | 'running') =>
      detailsOf(
        { run: { id: 'r', phase, blockedBy: undefined, pull: 341, at: 1 }, activation: undefined },
        { until },
        now,
        monitor
      )
    expect(lines('halted')).toEqual(['PR 341 · gestartet vor 24 Min.', until])
    expect(lines('running')).toEqual(['PR 341 · gestartet vor 24 Min.'])
  })

  it('nennt, was den Lauf anhält, und wie viele Ereignisse warten', () => {
    const held = { id: 'r', phase: 'needs-you', blockedBy: 'branch-name', pull: undefined, at: 1 } as const
    expect(detailsOf({ run: held, activation: active('a', 'v1', { queued: 3 }) }, {}, now, monitor)).toEqual([
      'gestartet vor 24 Min.',
      'Der Name des Branches enthält Zeichen, die eine Shell auswertet.',
      '3 im Stapel'
    ])
  })

  it.each([
    [{ pull: 12, reason: 'claimed', machine: 'Büro' }, 'PR 12 · beansprucht von Büro'],
    [{ pull: 12, reason: 'claimed', machine: null }, 'PR 12 · beansprucht von unbekanntem Rechner'],
    [{ pull: 12, reason: 'limit' }, 'PR 12 · kein Platz frei'],
    [{ pull: 12, reason: 'offline' }, 'PR 12 · offline'],
    [{ pull: 12, reason: 'forbidden' }, 'PR 12 · kein Schreibrecht']
  ] as const)('nennt, worauf ein Pull Request wartet: %j (workflows/85)', (claim, line) => {
    const activation = active('a', 'v1', { queued: 1, claim })
    expect(detailsOf({ run: undefined, activation }, {}, now, monitor)).toEqual([line, '1 im Stapel'])
  })

  it('nennt verpasste Termine, die auf eine Entscheidung warten, sonst nichts', () => {
    const waiting = active('a', 'v1', { status: 'waiting', missed: 2 })
    expect(detailsOf({ run: undefined, activation: waiting }, {}, now, monitor)).toEqual(['Verpasste Termine · 2'])
    expect(detailsOf({ run: undefined, activation: active('a') }, {}, now, monitor)).toEqual([])
  })
})

it('sagt, wann Minimap GitHub las', () => {
  expect(githubRead({ on: true, at: 0 }, 1000)).toBe('eben gelesen')
  expect(githubRead({ on: true, at: 0 }, minutes(5))).toBe('gelesen vor 5 Min.')
  expect(githubRead({ on: true, at: null }, 0)).toBeUndefined()
})
