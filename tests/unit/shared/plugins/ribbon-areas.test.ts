/**
 * Ribbon-Bereiche aus den Daten der Erweiterungen (erweiterungen/18): Name, Symbol, Platz, Übersicht und Seite
 * stehen in `ribbonAreas`; die Folge des Ribbons leitet `inRibbonOrder` ab. Ohne Erweiterung mit Bereich bleiben
 * die Bereiche des Kerns, wie sie sind.
 */
import { describe, expect, it } from 'vitest'
import { checkedPlugins, definePlugin } from '@src/shared/plugins/define'
import { ribbonAreasOf, stoppedCommands } from '@src/shared/plugins/registry'
import { CORE_PLUGIN_RIBBON_AREAS } from '@src/shared/core-ribbon-areas'
import { areaRuns, inRibbonOrder, pluginRibbonAreas, RIBBON_AREAS, ribbonOrderWith } from '@src/shared/ribbon-areas'
import mitRibbon from '@fixtures/erweiterungen/manifeste/gueltig/mit-ribbon.json'
import { ribbonProbe, ribbonProbeMessages } from '@tests/support/ribbon-probe'
import { userProbe } from '@tests/support/user-probe'

const core = ['workspace', 'features', 'inbox', 'workflows', 'explorer', 'workContexts']

describe('Ribbon-Bereiche aus der Liste (erweiterungen/18)', () => {
  it('kommen aus den Daten der Erweiterung, der Name aus ihrem Katalog; ohne sie aus der Liste keine', () => {
    const [area, ...rest] = ribbonAreasOf([ribbonProbe])
    expect(rest).toEqual([])
    expect(area).toMatchObject({
      id: 'probe',
      icon: 'list',
      before: 'workflows',
      overview: true,
      page: 'probe-page',
      focus: true,
      // Die Erweiterung, zu der er gehört: Ist sie aus, zeigt das Ribbon ihn nicht (erweiterungen/08).
      plugin: 'probe'
    })
    expect(area?.title(ribbonProbeMessages.de)).toBe('Probe')
    expect(ribbonAreasOf([])).toEqual([])
  })

  it('die Inbox bringt als Kern-Erweiterung ihren Bereich mit (erweiterungen/08), das Studio (erweiterungen/36) und der Systemmonitor ihre vor der Projektkarte und am Ende (systemmonitor/04), Arbeitsstände stehen im Kern (M15, 74)', () => {
    expect(pluginRibbonAreas.map(({ id, before }) => ({ id, before }))).toEqual([
      { id: 'studio', before: 'projectMap' },
      { id: 'monitor', before: undefined },
      { id: 'inbox', before: 'workflows' },
      { id: 'whiteboards', before: 'explorer' },
      { id: 'pull-requests', before: 'studio' },
      { id: 'azure-devops', before: 'studio' }
    ])
    expect(RIBBON_AREAS).toEqual([
      ...core.toSpliced(core.indexOf('explorer'), 0, 'whiteboards'),
      'pull-requests',
      'azure-devops',
      'studio',
      'projectMap',
      'monitor'
    ])
  })

  it('ohne Studio bleibt der PR-Bereich vor der Projektkarte', () => {
    const withoutStudio = pluginRibbonAreas.filter((area) => area.id !== 'studio')
    expect(inRibbonOrder([...core.filter((id) => id !== 'inbox'), 'projectMap'], withoutStudio)).toEqual([
      ...core.toSpliced(core.indexOf('explorer'), 0, 'whiteboards'),
      'pull-requests',
      'azure-devops',
      'projectMap',
      'monitor'
    ])
  })

  it('der Platz im Ribbon: vor dem genannten Bereich des Kerns, ohne Angabe am Ende; ein unbekannter scheitert', () => {
    expect(inRibbonOrder(core, [{ id: 'probe', before: 'workflows' }, { id: 'last' }])).toEqual([
      'workspace',
      'features',
      'inbox',
      'probe',
      'workflows',
      'explorer',
      'workContexts',
      'last'
    ])
    expect(inRibbonOrder(core, [])).toEqual(core)
    expect(() => inRibbonOrder(core, [{ id: 'probe', before: 'nirgends' }])).toThrow(
      'plugin-unknown-before:probe:nirgends'
    )
  })

  it('zwei Erweiterungen mit demselben Bereich scheitern beim Start; eine Nutzer-Erweiterung bekommt ihren Namensraum', () => {
    const twin = definePlugin({ ...ribbonProbe, id: 'twin' })
    expect(() => ribbonAreasOf([ribbonProbe, twin])).toThrow('plugin-duplicate:ribbon-area:probe')
    // Ribbon-Bereiche aus dem Manifest (erweiterungen/29) bekommen den Namensraum der Erweiterung.
    expect(ribbonAreasOf([userProbe(mitRibbon)]).map(({ id }) => id)).toEqual([
      'notiz-stapel.liste',
      'notiz-stapel.stapel'
    ])
  })

  it('Übersicht nur mit eigener Seite, der Name liest nur den eigenen Katalog', () => {
    const base = { ...ribbonProbe, ribbonAreas: undefined }
    definePlugin({
      ...base,
      // @ts-expect-error Eine Übersicht braucht ihre Seite, und die muss unter `pages` stehen.
      ribbonAreas: { probe: { title: (m) => m.probe.area, icon: 'list', overview: true, page: 'fehlt' } }
    })
    definePlugin({
      ...base,
      // @ts-expect-error Der Name kennt nur den Katalog der eigenen Erweiterung, nicht `Messages`.
      ribbonAreas: { probe: { title: (m) => m.menu.go.inbox, icon: 'list', overview: false } }
    })
    expect(() => checkedPlugins([{ ...base, ribbonAreas: { 'Probe Bereich': {} as never } }])).toThrow(
      'plugin-command-id:probe:Probe Bereich'
    )
  })
})

describe('Ribbon-Bereiche von Nutzer-Erweiterungen (erweiterungen/29)', () => {
  const user = userProbe(mitRibbon)

  it('aus dem Manifest: Bereich, Seite und „Gehe zu“ im Namensraum, Name aus dem eigenen Katalog', () => {
    const [liste, stapel] = ribbonAreasOf([user])
    expect(liste).toMatchObject({
      id: 'notiz-stapel.liste',
      page: 'notiz-stapel.uebersicht',
      command: 'notiz-stapel.go-liste',
      overview: true,
      focus: true,
      before: 'workflows',
      plugin: 'notiz-stapel',
      user: { titleKey: 'notes' }
    })
    expect(liste?.title(user.messages.de)).toBe('Notizen')
    // Ohne deutschen Text gilt der englische (Q19).
    expect(stapel?.title(user.messages.de)).toBe('Stack')
    expect(stapel).toMatchObject({ command: 'notiz-stapel.go-stapel', overview: false, focus: false })
    // Der Kern behält `go-<bereich>`.
    expect(ribbonAreasOf([ribbonProbe])[0]?.command).toBe('go-probe')
  })

  it('in der Folge des Ribbons: vor dem genannten Bereich, ohne Angabe am Ende; vor einer Kern-Erweiterung auch', () => {
    const areas = ribbonAreasOf([user])
    expect(ribbonOrderWith(areas)).toEqual([
      'workspace',
      'features',
      'inbox',
      'notiz-stapel.liste',
      'workflows',
      'whiteboards',
      'explorer',
      'workContexts',
      'pull-requests',
      'azure-devops',
      'studio',
      'projectMap',
      'monitor',
      'notiz-stapel.stapel'
    ])
    const vorInbox = ribbonAreasOf([
      userProbe({
        ...mitRibbon,
        contributes: {
          ...mitRibbon.contributes,
          ribbonAreas: { a: { title: 'notes', icon: 'list', overview: false, before: 'inbox' } }
        }
      })
    ])
    expect(ribbonOrderWith(vorInbox).slice(0, 4)).toEqual(['workspace', 'features', 'notiz-stapel.a', 'inbox'])
    expect(ribbonOrderWith([])).toEqual(RIBBON_AREAS)
  })

  it('steht nur, solange die Erweiterung läuft; einen unbekannten Bereich gibt es nicht', () => {
    const areas = ribbonAreasOf([user])
    expect(areaRuns('notiz-stapel.liste', new Set(['notiz-stapel']), areas)).toBe(true)
    expect(areaRuns('notiz-stapel.liste', new Set(), areas)).toBe(false)
    expect(areaRuns('weg.liste', new Set(['weg']), areas)).toBe(false)
    expect(areaRuns('workspace', new Set(), areas)).toBe(true)
    // Das Studio ist eine Kern-Erweiterung (erweiterungen/36): sein Bereich steht nur, solange sie läuft.
    expect(areaRuns('studio', new Set(), areas)).toBe(false)
    expect(areaRuns('studio', new Set(['design-studio']), areas)).toBe(true)
  })

  it('abgeschaltet fehlt „Gehe zu“ als `<id>.go-<bereich>`, nie als `go-<id>.<bereich>`', () => {
    const stopped = stoppedCommands([user], ['notiz-stapel'])
    expect(stopped.has('notiz-stapel.go-liste')).toBe(true)
    expect(stopped.has('go-notiz-stapel.liste')).toBe(false)
  })

  it('die Liste der Bereiche der Kern-Erweiterungen für `before` gleicht den Daten', () => {
    expect([...CORE_PLUGIN_RIBBON_AREAS].toSorted()).toEqual(pluginRibbonAreas.map(({ id }) => id).toSorted())
  })
})
