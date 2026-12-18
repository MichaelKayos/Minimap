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

  it('die Gespräche der Prüfung kommen von der Erweiterung, die sie bietet; abgeschaltet keine', () => {
    const all = createPluginContributions({ error: vi.fn() })
    expect(all.reviewInbox()).toBeUndefined()
    const reviewInbox = {
      current: () => undefined,
      reviewRoot: async () => ({ reason: 'unavailable' as const })
    }
    const added = all.add('inbox', { reviewInbox })

    expect(all.reviewInbox()).toBe(reviewInbox)
    added.dispose()
    expect(all.reviewInbox()).toBeUndefined()
  })
})
