/**
 * Der Behälter der Beiträge (erweiterungen/05) beim Schalten (erweiterungen/07, Q11): Was eine Erweiterung je offenem
 * Ordner hält, endet mit ihrem Abschalten; eingeschaltet holt sie die schon offenen Ordner nach.
 */
import { describe, expect, it, vi } from 'vitest'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import { absolutePath } from '@src/shared/brands'

const [one, two] = [absolutePath('/projekte/eins'), absolutePath('/projekte/zwei')]

function probe() {
  const opened = vi.fn<(root: string) => void>()
  const closed = vi.fn<(root: string) => void>()
  const contributions = {
    environmentOpened(root: typeof one) {
      opened(root)
      return { dispose: () => closed(root) }
    }
  }
  return { opened, closed, contributions }
}

describe('Beiträge je offenem Ordner beim Schalten (erweiterungen/07)', () => {
  it('eingeschaltet holt sie die Ordner nach, die schon offen sind', () => {
    const all = createPluginContributions({ error: vi.fn() })
    all.environmentOpened(one)
    all.environmentOpened(two)
    const { opened, contributions } = probe()

    all.add('probe', contributions)

    expect(opened.mock.calls).toEqual([[one], [two]])
  })

  it('abgeschaltet gibt sie frei, was sie je offenem Ordner hielt; der Ordner bleibt offen', () => {
    const all = createPluginContributions({ error: vi.fn() })
    const window = all.environmentOpened(one)
    const { closed, contributions } = probe()
    const added = all.add('probe', contributions)

    added.dispose()
    expect(closed.mock.calls).toEqual([[one]])
    // Schließt das Fenster danach, endet nichts ein zweites Mal.
    window.dispose()
    expect(closed).toHaveBeenCalledTimes(1)
  })

  it('schließt der Ordner, endet sein Beitrag; ein späteres Einschalten holt ihn nicht mehr', () => {
    const all = createPluginContributions({ error: vi.fn() })
    const first = probe()
    all.add('erste', first.contributions)
    all.environmentOpened(one).dispose()
    expect(first.closed.mock.calls).toEqual([[one]])

    const later = probe()
    all.add('spätere', later.contributions)
    expect(later.opened).not.toHaveBeenCalled()
  })

  it('je Erweiterung ihre laufende Arbeit, für die Rückfrage vor dem Abschalten (erweiterungen/08)', () => {
    const all = createPluginContributions({ error: vi.fn() })
    all.add('probe', { running: () => 2, closing: (count) => `${count} Proben enden.` })
    all.add('still', { running: () => 0, closing: () => 'nie' })

    expect(all.runningWorkOf('probe')).toEqual(['2 Proben enden.'])
    expect(all.runningWorkOf('still')).toEqual([])
    expect(all.runningWorkOf('unbekannt')).toEqual([])
    // Arbeit nur für das Abschalten (Interaktionsseiten): Das Beenden sieht sie nicht.
    all.add('nur-aus', { switchOffWork: () => 1, closing: (count) => `${count} getrennt.` })
    expect(all.runningWorkOf('nur-aus')).toEqual(['1 getrennt.'])
    expect(all.runningWork()).toEqual(['2 Proben enden.'])
    expect(all.running()).toBe(2)
  })

  it('die Übergabe über die Inbox kommt von der Erweiterung, die sie bietet; abgeschaltet keine (Ticket 21)', () => {
    const all = createPluginContributions({ error: vi.fn() })
    expect(all.handoverInbox()).toBeUndefined()
    const handoverInbox = { recipients: async () => [], deliver: async () => false }
    const added = all.add('inbox', { handoverInbox })
    expect(all.handoverInbox()).toBe(handoverInbox)
    added.dispose()
    expect(all.handoverInbox()).toBeUndefined()
  })

  it('die Entscheidungen für Workflows kommen von der Erweiterung, die sie bietet; abgeschaltet keine (Ticket 22)', () => {
    const all = createPluginContributions({ error: vi.fn() })
    expect(all.workflowDecisions()).toBeUndefined()
    const workflowDecisions = { verdict: async () => ({ kind: 'open', cause: 'missing' }) as const }
    const added = all.add('interactions', { workflowDecisions })
    expect(all.workflowDecisions()).toBe(workflowDecisions)
    added.dispose()
    expect(all.workflowDecisions()).toBeUndefined()
  })
})

it('der Stand der Pull Requests kommt von der Erweiterung, die ihn liest; ohne sie keiner (workflows/73)', () => {
  const all = createPluginContributions({ error: vi.fn() })
  expect(all.pullRequestFacts()).toBeUndefined()
  const pullRequestFacts = { latest: () => undefined, read: async () => true }
  const added = all.add('probe', { pullRequestFacts })
  expect(all.pullRequestFacts()).toBe(pullRequestFacts)
  added.dispose()
  expect(all.pullRequestFacts()).toBeUndefined()
})

it('Vorlagen für Autopiloten kommen von jeder laufenden Erweiterung, die welche hat (workflows/78)', () => {
  const all = createPluginContributions({ error: vi.fn() })
  const of = () => []
  const added = all.add('probe', { autopilotTemplates: { of } })
  expect(all.autopilotTemplates()).toEqual([of])
  added.dispose()
  expect(all.autopilotTemplates()).toEqual([])
})

it('stellt Rückfragen des Autopiloten nur, solange eine Erweiterung dafür an ist (agent-inbox/13)', () => {
  const all = createPluginContributions({ error: vi.fn() })
  expect(all.asksAutopilotQuestions()).toBe(false)
  const added = all.add('inbox', { askAutopilotQuestion: async () => 'asked' })
  expect(all.asksAutopilotQuestions()).toBe(true)
  added.dispose()
  expect(all.asksAutopilotQuestions()).toBe(false)
})
