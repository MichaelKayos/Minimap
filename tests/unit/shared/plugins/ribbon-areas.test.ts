/**
 * Ribbon-Bereiche aus den Daten der Erweiterungen (erweiterungen/18): Name, Symbol, Platz, Übersicht und Seite
 * stehen in `ribbonAreas`; die Folge des Ribbons leitet `inRibbonOrder` ab. Ohne Erweiterung mit Bereich bleiben
 * die sieben Bereiche des Kerns, wie sie sind.
 */
import { describe, expect, it } from 'vitest'
import { definePlugin } from '@src/shared/plugins/define'
import { ribbonAreasOf } from '@src/shared/plugins/registry'
import { inRibbonOrder, pluginRibbonAreas, RIBBON_AREAS } from '@src/shared/ribbon-areas'
import { ribbonProbe } from '@tests/support/ribbon-probe'

const core = ['workspace', 'features', 'inbox', 'workflows', 'explorer', 'worktrees', 'studio']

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
    expect(area?.title(ribbonProbe.messages.de)).toBe('Probe')
    expect(ribbonAreasOf([])).toEqual([])
  })

  it('Inbox und Worktrees bringen als Kern-Erweiterungen ihre Bereiche mit (erweiterungen/08): dieselben sieben in derselben Folge', () => {
    expect(pluginRibbonAreas.map(({ id, before }) => ({ id, before }))).toEqual([
      { id: 'inbox', before: 'workflows' },
      { id: 'worktrees', before: 'studio' }
    ])
    expect(RIBBON_AREAS).toEqual(core)
  })

  it('der Platz im Ribbon: vor dem genannten Bereich des Kerns, ohne Angabe am Ende; ein unbekannter scheitert', () => {
    expect(inRibbonOrder(core, [{ id: 'probe', before: 'workflows' }, { id: 'last' }])).toEqual([
      'workspace',
      'features',
      'inbox',
      'probe',
      'workflows',
      'explorer',
      'worktrees',
      'studio',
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
    const user = definePlugin({ ...ribbonProbe, id: 'fremd', origin: 'user' })
    expect(ribbonAreasOf([user]).map(({ id }) => id)).toEqual(['fremd.probe'])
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
    expect(() => ribbonAreasOf([{ ...base, ribbonAreas: { 'Probe Bereich': {} as never } }])).toThrow(
      'plugin-command-id:probe:Probe Bereich'
    )
  })
})
