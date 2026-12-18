import { describe, expect, it } from 'vitest'
import { pickerGroups, workspaceShapes, type PickerSources } from '@src/renderer/src/frame/workspace-switcher'
import { de } from '@src/shared/i18n/de'
import type { LayoutPreset, SavedView, WorkspaceDraft } from '@src/shared/contract/workspace-library'

const layout = workspaceShapes[1].layout
const view = { id: 'v1', name: 'Review', layout } as SavedView
const preset = { id: 'p1', name: 'Zwei nebeneinander', layout } as LayoutPreset
const draft = { id: 'd1', name: 'Entwurf', presetId: 'p1', initial: layout, layout } as WorkspaceDraft

function groups(patch: Partial<PickerSources> = {}) {
  return pickerGroups({
    titles: de.workspace,
    remembered: null,
    arrangement: undefined,
    activeId: null,
    draft: null,
    views: [view],
    presets: [preset],
    query: '',
    locale: 'de-DE',
    ...patch
  })
}

describe('pickerGroups: Gruppen der Workspace-Auswahl (app-rahmen/60, infrastructure/24)', () => {
  it('ordnet Arbeitsanordnung, Entwurf, Ansichten und Vorlagen und lässt leere Gruppen weg', () => {
    expect(groups().map(({ key, title }) => [key, title])).toEqual([
      ['currentGroup', de.workspace.currentGroup],
      ['views', de.workspace.views],
      ['presets', de.workspace.presets]
    ])
    expect(groups({ draft }).map(({ key }) => key)).toEqual(['currentGroup', 'drafts', 'views', 'presets'])
  })

  it('markiert Ansichten und Vorlagen zum Verwalten, nur Vorlagen tragen ihre Vorlage', () => {
    const [, views, presets] = groups()
    expect(views!.rows[0]).toMatchObject({ key: 'v1', manage: 'view' })
    expect(views!.rows[0]!.preset).toBeUndefined()
    expect(presets!.rows[0]).toMatchObject({ key: 'p1', manage: 'preset', preset })
    expect(presets!.rows[0]!.layout).toBeDefined()
  })

  it('zeigt mit offenem Workspace die behaltene Anordnung, sonst die im Hauptbereich', () => {
    const arrangement = { kind: 'pane', id: 'p1' } as unknown as PickerSources['arrangement']
    expect(groups({ arrangement })[0]!.rows[0]).toMatchObject({ key: 'current', id: null, layout: arrangement })
    const remembered = groups({ arrangement, activeId: 'v1', remembered: layout })[0]!.rows[0]!.layout
    expect(remembered).toBeDefined()
    expect(remembered).not.toBe(arrangement)
    expect(groups({ arrangement, activeId: 'v1' })[0]!.rows[0]!.layout).toBeUndefined()
  })

  it('filtert nach dem Suchtext ohne Groß- und Kleinschreibung', () => {
    expect(groups({ query: '  REVIEW ' }).map(({ key }) => key)).toEqual(['views'])
    expect(groups({ query: 'nichts' })).toEqual([])
  })
})
