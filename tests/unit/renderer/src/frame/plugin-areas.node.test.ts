/**
 * Probe „Entfernen“ für Ribbon-Bereiche in der Oberfläche (erweiterungen/18): Die Probe-Erweiterung steht hier in
 * der Liste. Ribbon, „Gehe zu“, Kopfzeile der Seitenleiste und Zähler lesen ihren Bereich aus den Daten und dem
 * Renderer-Teil; keine Datei des Kerns nennt sie. Die Bereiche des Kerns bleiben, wie sie sind (ihre Tests laufen
 * ohne Probe).
 */
import { describe, expect, it, vi } from 'vitest'
import { planGo, type GoState } from '@src/renderer/src/frame/go-commands'
import { areaName, areaOfPage, chooseArea, hasOverview } from '@src/renderer/src/frame/ribbon'
import { areaCounts, attentionTotal, ribbonBadges, type CountSources } from '@src/renderer/src/frame/ribbon-counts'
import { ribbonGroups } from '@src/renderer/src/frame/ribbon-entries'
import { orderedAreas } from '@src/renderer/src/frame/ribbon-order'
import { headingLink } from '@src/renderer/src/frame/sidebar-heading'
import type { GoCommand } from '@src/shared/app-menu-commands'
import type { SessionId } from '@src/shared/brands'
import { de } from '@src/shared/i18n/de'
import type { RibbonArea } from '@src/shared/ribbon-areas'

vi.mock('@src/shared/plugins', async () => (await import('@tests/support/ribbon-probe')).withBothProbes())
vi.mock('@src/shared/plugins/messages', async () => (await import('@tests/support/ribbon-probe')).withProbeTexts())

// Mit leerer Liste der Kern-Erweiterungen kennt der Typ die Probe nicht.
const probe = 'probe' as RibbonArea
const list = 'list-probe' as RibbonArea
const texts = de.sidebar.ribbon
const goState: GoState = {
  covered: false,
  hasLayout: false,
  multiplePanes: false,
  sessions: [],
  currentId: undefined,
  canOpen: () => true
}
const sources: CountSources = {
  sessions: [],
  features: 0,
  runs: 0,
  panes: 0
}

describe('Ribbon-Bereich einer Erweiterung in der Oberfläche (erweiterungen/18)', () => {
  it('Ribbon: Name aus ihrem Katalog, ihr Symbol, ihr Platz; die gemerkte Folge nimmt sie auf', () => {
    expect(areaName(texts.areas, probe)).toBe('Probe')
    expect(areaName(texts.areas, 'workflows')).toBe(texts.areas.workflows)
    const [areas] = ribbonGroups(
      texts,
      {
        host: { id: 'win32' },
        current: probe,
        visible: orderedAreas([]),
        onImports: false,
        onSettings: false,
        expanded: true,
        narrow: false,
        counts: { [probe]: { text: '2 neu', spoken: true } },
        badges: {},
        focused: undefined
      },
      { pick: vi.fn(), imports: vi.fn(), settings: vi.fn(), setExpanded: vi.fn() }
    )
    const entry = areas?.entries.find(({ id }) => id === 'ribbon-probe')
    expect(entry).toMatchObject({ area: 'probe', icon: 'list', name: 'Probe', current: 'true', tabindex: 0 })
    expect(entry?.label).toBe(texts.areaLabel('Probe', '2 neu'))
    // Vor Workflows; die Inbox fehlt, denn hier steht nur die Probe in der Liste (erweiterungen/08).
    expect(areas?.entries.map(({ id }) => id).indexOf('ribbon-probe')).toBe(2)
  })

  it('Übersicht und Seite: ein Klick zeigt ihre Übersicht, zeigt der Hauptbereich ihre Seite, folgt der Bereich', () => {
    expect(hasOverview(probe)).toBe(true)
    expect(chooseArea(probe, 'workspace')).toEqual({ do: 'show', area: 'probe', overview: true })
    const shown = { kind: 'probe-page', page: 'probe-page' as never, workflowView: undefined, fullscreen: false }
    expect(areaOfPage(shown)).toBe('probe')
  })

  it('„Gehe zu“: wählt den Bereich, zeigt die Übersicht und bringt den Fokus in die Liste, wie die Daten sagen', () => {
    expect(planGo(probe as GoCommand, goState)).toEqual({ do: 'area', area: 'probe', overview: true, focus: true })
    expect(planGo('workflows', goState)).toEqual({ do: 'area', area: 'workflows', overview: true, focus: false })
  })

  it('Kopfzeile der Seitenleiste: der Name führt zur Übersicht und ist aktuell, solange ihre Seite steht', () => {
    expect(headingLink(probe, { kind: 'probe-page', sessionOpen: false })).toEqual({ current: true, back: false })
    expect(headingLink(probe, { kind: 'grid', sessionOpen: false })).toEqual({ current: false, back: false })
  })

  it('Zähler: was dich braucht in Amber mit Zahl auf dem Symbol und in der Summe, sonst ein Wort', () => {
    const needing = { ...sources, plugins: { [probe]: { needs: 2, word: 'egal' } } }
    expect(areaCounts(needing)[probe]).toEqual({ text: de.workflow.needsYou.count(2), tone: 'needs-you', spoken: true })
    expect(ribbonBadges(needing)).toEqual({ [probe]: 2 })
    expect(
      attentionTotal({ ...needing, sessions: [{ id: 'a' as SessionId, archived: false, status: 'needs-you' }] })
    ).toBe(3)
    const word = { ...sources, plugins: { [probe]: { word: '4 neu' } } }
    expect(areaCounts(word)[probe]).toEqual({ text: '4 neu', spoken: true })
    expect(ribbonBadges(word)).toEqual({})
    expect(areaCounts({ ...sources, plugins: { [probe]: {} } })[probe]).toBeUndefined()
  })

  it('ohne Übersicht (`overview: false`): ein Klick und „Gehe zu“ zeigen nur die Liste mit dem Fokus darin', () => {
    expect(hasOverview(list)).toBe(false)
    expect(chooseArea(list, 'workspace')).toEqual({ do: 'show', area: 'list-probe', overview: false })
    expect(planGo(list as GoCommand, goState)).toEqual({ do: 'area', area: 'list-probe', overview: false, focus: true })
    expect(headingLink(list, { kind: 'grid', sessionOpen: false })).toBeUndefined()
  })

  it('Zähler als bloße Zahl (`count`): ohne Ton, nicht gesprochen, ohne Zahl auf dem Symbol; 0 zeigt nichts', () => {
    const counted = { ...sources, plugins: { [list]: { count: 2 } } }
    expect(areaCounts(counted)[list]).toEqual({ text: '2', spoken: false })
    expect(ribbonBadges(counted)).toEqual({})
    expect(areaCounts({ ...sources, plugins: { [list]: { count: 0 } } })[list]).toBeUndefined()
  })
})
