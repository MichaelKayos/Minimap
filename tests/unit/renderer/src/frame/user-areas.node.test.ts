import { registeredArea } from '@tests/unit/renderer/src/frame/registered-area'
/**
 * Ribbon-Bereiche von Nutzer-Erweiterungen im Rahmen (erweiterungen/29): Die reinen Regeln von Ribbon, Reihenfolge,
 * „Gehe zu“, Kopfzeile und Zähler nehmen die Bereiche aus dem Register als `users`. Ein gemerkter Bereich einer
 * entfernten Erweiterung fällt beim Gebrauch still auf die Vorgabe (Kriterium 6), ein Zähler zählt erst, wenn es ihn
 * gibt (Kriterium 4).
 */
import { describe, expect, it } from 'vitest'
import { ribbonAreasOf } from '@src/shared/plugins/registry'
import { areaRuns, ribbonOrderWith } from '@src/shared/ribbon-areas'
import { areaLabel, areaName, areaOfPage, chooseArea, hasOverview } from '@src/renderer/src/frame/ribbon'
import { isCustomised, orderedAreas } from '@src/renderer/src/frame/ribbon-order'
import { planUserGo } from '@src/renderer/src/frame/go-commands'
import { headingLink } from '@src/renderer/src/frame/sidebar-heading'
import { areaCounts, attentionTotal, ribbonBadges } from '@src/renderer/src/frame/ribbon-counts'
import { ribbonGroups } from '@src/renderer/src/frame/ribbon-entries'
import { m } from '@src/renderer/src/composables/use-i18n'
import mitRibbon from '@fixtures/erweiterungen/manifeste/gueltig/mit-ribbon.json'
import { userProbe } from '@tests/support/user-probe'

const users = ribbonAreasOf([userProbe(mitRibbon)])
const areas = () => m().sidebar.ribbon.areas
const grid = { kind: 'grid', page: undefined, workflowView: undefined, fullscreen: false }

describe('Bereiche von Nutzer-Erweiterungen im Rahmen (erweiterungen/29)', () => {
  it('gemerkt ohne die Erweiterung: fällt aus der Reihenfolge und gilt nicht als gewählt', () => {
    expect(orderedAreas(['weg.liste', registeredArea('studio').id])).not.toContain('weg.liste')
    expect(orderedAreas(['weg.liste', registeredArea('studio').id])[0]).toBe('studio')
    expect(areaRuns('weg.liste', new Set(['weg']))).toBe(false)
    // Mit der Erweiterung steht ihr Bereich an seinem gemerkten Platz.
    expect(orderedAreas(['notiz-stapel.stapel', registeredArea('studio').id], users).slice(0, 2)).toEqual([
      'notiz-stapel.stapel',
      'studio'
    ])
    expect(isCustomised(ribbonOrderWith(users), [], ribbonOrderWith(users))).toBe(false)
  })

  it('Übersicht, Seite und Name kommen aus dem Manifest, der Name mit seiner Sprache', () => {
    expect(hasOverview('notiz-stapel.liste', users)).toBe(true)
    expect(hasOverview('notiz-stapel.stapel', users)).toBe(false)
    expect(hasOverview('notiz-stapel.liste')).toBe(false)
    expect(areaOfPage({ ...grid, kind: 'page', page: 'notiz-stapel.uebersicht' } as never, users)).toBe(
      'notiz-stapel.liste'
    )
    expect(chooseArea('notiz-stapel.liste', 'workspace', false, users)).toEqual({
      do: 'show',
      area: 'notiz-stapel.liste',
      overview: true
    })
    expect(areaName(areas(), 'notiz-stapel.liste', users)).toBe('Notizen')
    expect(areaLabel(areas(), 'notiz-stapel.stapel', users)).toEqual({ text: 'Stack', lang: 'en' })
    expect(areaLabel(areas(), registeredArea('studio').id, users)).toEqual({ text: 'Studio' })
    expect(headingLink('notiz-stapel.liste', { kind: 'notiz-stapel.uebersicht' } as never, users)).toEqual({
      current: true,
      back: false
    })
  })

  it('„Gehe zu“ heißt `<id>.go-<bereich>` und zeigt, was das Manifest sagt; überdeckt oder fremd nichts', () => {
    expect(planUserGo('notiz-stapel.go-liste', users, false)).toEqual({
      do: 'area',
      area: 'notiz-stapel.liste',
      overview: true,
      focus: true
    })
    expect(planUserGo('notiz-stapel.go-stapel', users, false)).toMatchObject({ overview: false, focus: false })
    expect(planUserGo('notiz-stapel.go-liste', users, true)).toEqual({ do: 'nothing' })
    expect(planUserGo('go-notiz-stapel.liste', users, false)).toEqual({ do: 'nothing' })
  })

  it('der Zähler zählt in die Summe der Titelzeile wie der des Kerns, erst wenn es ihn gibt; das Wort trägt lang', () => {
    const before = { sessions: [], plugins: { 'notiz-stapel.liste': {} } }
    expect(attentionTotal(before)).toBe(0)
    expect(ribbonBadges(before)).toEqual({})
    const loaded = {
      sessions: [],
      plugins: { 'notiz-stapel.liste': { needs: 2 }, 'notiz-stapel.stapel': { word: 'Stack', lang: 'en' as const } }
    }
    expect(attentionTotal(loaded)).toBe(2)
    expect(ribbonBadges(loaded)).toEqual({ 'notiz-stapel.liste': 2 })
    const counts = areaCounts({ ...loaded, features: 0, runs: 0, panes: 0 })
    expect(counts['notiz-stapel.stapel']).toEqual({ text: 'Stack', spoken: true, lang: 'en' })
  })

  it('der Knopf im Ribbon: Symbol und Name aus dem Manifest, ohne Kürzel', () => {
    const [top] = ribbonGroups(
      m().sidebar.ribbon,
      {
        host: { id: 'linux' },
        current: 'workspace',
        visible: ['workspace', 'notiz-stapel.liste'],
        onImports: false,
        onSettings: false,
        expanded: true,
        narrow: false,
        counts: {},
        badges: {},
        focused: undefined,
        users
      },
      { pick: () => undefined, imports: () => undefined, settings: () => undefined, setExpanded: () => undefined }
    )
    const entry = top?.entries.find(({ area }) => area === 'notiz-stapel.liste')
    expect(entry).toMatchObject({ icon: 'list', name: 'Notizen', lang: 'de', title: 'Notizen', keys: undefined })
  })
})
