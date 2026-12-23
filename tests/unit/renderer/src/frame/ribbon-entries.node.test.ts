import { describe, expect, it, vi } from 'vitest'
import { dropClass, ribbonGroups, type RibbonState } from '@src/renderer/src/frame/ribbon-entries'
import { de } from '@src/shared/i18n/de'
import { RIBBON_AREAS, ribbonAreas } from '@src/shared/ribbon-areas'

const texts = de.sidebar.ribbon

function setup(patch: Partial<RibbonState> = {}) {
  const actions = { pick: vi.fn(), imports: vi.fn(), settings: vi.fn(), setExpanded: vi.fn() }
  const state: RibbonState = {
    host: { id: 'win32' },
    current: 'features',
    visible: RIBBON_AREAS,
    onImports: false,
    onSettings: false,
    expanded: true,
    narrow: false,
    counts: {},
    badges: {},
    focused: undefined,
    ...patch
  }
  const [areas, end] = ribbonGroups(texts, state, actions)
  return { areas: areas!.entries, end: end!.entries, actions }
}

describe('ribbonGroups: die Knöpfe des Ribbons (app-rahmen/65, infrastructure/24)', () => {
  it('nennt jeden Bereich mit Symbol und markiert den gewählten', () => {
    const { areas } = setup()
    expect(areas.map(({ id }) => id)).toEqual(ribbonAreas.map(({ id }) => `ribbon-${id}`))
    const features = areas.find(({ id }) => id === 'ribbon-features')!
    expect(features).toMatchObject({ icon: 'board', name: texts.areas.features, current: 'true' })
    expect(areas.filter(({ current }) => current)).toHaveLength(1)
  })

  it('trägt das Wort des Zählers in den Namen für Vorleser und die Zahl als Abzeichen', () => {
    const { areas } = setup({
      counts: { inbox: { text: '3 offen', spoken: true } },
      badges: { inbox: 12 }
    })
    const inbox = areas.find(({ id }) => id === 'ribbon-inbox')!
    expect(inbox.label).toBe(texts.areaLabel(de.inbox.title, '3 offen'))
    expect(inbox.badge).toBe('9+')
  })

  it('nennt das Kürzel eines Bereichs im Titel und für Vorleser, nur wo es eins gibt', () => {
    const { areas } = setup()
    const withKeys = areas.filter(({ keys }) => keys)
    expect(withKeys.length).toBeGreaterThan(0)
    for (const entry of withKeys) expect(entry.title).toMatch(new RegExp(`^${entry.name} \\(.+\\)$`))
    for (const entry of areas.filter(({ keys }) => !keys)) expect(entry.title).toBe(entry.name)
  })

  it('gibt den Tabstopp dem gewählten Bereich, mit Fokus dem fokussierten Knopf', () => {
    const chosen = setup()
    const all = [...chosen.areas, ...chosen.end]
    expect(all.filter(({ tabindex }) => tabindex === 0).map(({ id }) => id)).toEqual(['ribbon-features'])
    const focused = setup({ focused: 'ribbon-settings' })
    expect([...focused.areas, ...focused.end].find(({ tabindex }) => tabindex === 0)?.id).toBe('ribbon-settings')
  })

  it('zeigt nur die sichtbaren Bereiche in ihrer Reihenfolge; ist der gewählte ausgeblendet, trägt der erste Knopf den Tabstopp (app-rahmen/77)', () => {
    const { areas, end } = setup({ visible: ['inbox', 'explorer'] })
    expect(areas.map(({ id, area }) => [id, area])).toEqual([
      ['ribbon-inbox', 'inbox'],
      ['ribbon-explorer', 'explorer']
    ])
    expect(end.every(({ area }) => area === undefined)).toBe(true)
    expect([...areas, ...end].filter(({ tabindex }) => tabindex === 0).map(({ id }) => id)).toEqual(['ribbon-inbox'])
  })

  it('löst Bereich, Einstellungen und Einklappen mit ihren Argumenten aus', () => {
    const { areas, end, actions } = setup()
    void areas[2]!.run()
    expect(actions.pick).toHaveBeenCalledWith(ribbonAreas[2]!.id)
    void end[0]!.run()
    expect(actions.imports).toHaveBeenCalled()
    void end[1]!.run()
    expect(actions.settings).toHaveBeenCalled()
    void end[2]!.run()
    expect(actions.setExpanded).toHaveBeenCalledWith(false)
  })

  it('beschriftet Ein-/Ausklappen nach dem Zustand und lässt es im schmalen Fenster weg', () => {
    expect(setup({ expanded: false }).end[2]).toMatchObject({ icon: 'right', name: texts.expand })
    expect(setup({ expanded: true }).end[2]).toMatchObject({ icon: 'left', name: texts.collapse })
    expect(setup({ narrow: true }).end.map(({ id }) => id)).toEqual(['ribbon-imports', 'ribbon-settings'])
  })

  it('markiert die Einstellungen als Seite, wenn sie offen sind', () => {
    expect(setup({ onSettings: true }).end[1]!.current).toBe('page')
    expect(setup().end[1]!.current).toBeUndefined()
  })
})

describe('dropClass: der Strich beim Ziehen eines Bereichs (app-rahmen/77)', () => {
  it('vor dem Bereich an der Lücke, hinter dem letzten auch nach ihm, sonst keiner', () => {
    expect(dropClass('inbox', 1, 1, 3)).toBe('drop-before')
    expect(dropClass('inbox', 2, 3, 3)).toBe('drop-after')
    expect(dropClass('inbox', 1, 2, 3)).toBeUndefined()
    expect(dropClass('inbox', 1, undefined, 3)).toBeUndefined()
    expect(dropClass(undefined, 0, 0, 3)).toBeUndefined()
  })
})
