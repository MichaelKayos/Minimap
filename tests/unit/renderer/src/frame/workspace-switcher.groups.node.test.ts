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
    open: new Set(),
    draft: null,
    views: [view],
    presets: [preset],
    query: '',
    locale: 'de-DE',
    ...patch
  })
}

describe('pickerGroups: Gruppen der Workspace-Auswahl (app-rahmen/60, infrastructure/24)', () => {
  it('ordnet Entwurf, Ansichten und Vorlagen ohne „Aktuelle Anordnung“ und lässt leere Gruppen weg (app-rahmen/93)', () => {
    expect(groups().map(({ key, title }) => [key, title])).toEqual([
      ['views', de.workspace.views],
      ['presets', de.workspace.presets]
    ])
    expect(groups({ draft }).map(({ key }) => key)).toEqual(['drafts', 'views', 'presets'])
  })

  it('markiert Ansichten und Vorlagen zum Verwalten, nur Vorlagen tragen ihre Vorlage', () => {
    const [views, presets] = groups()
    expect(views!.rows[0]).toMatchObject({ key: 'v1', manage: 'view' })
    expect(views!.rows[0]!.preset).toBeUndefined()
    expect(presets!.rows[0]).toMatchObject({ key: 'p1', manage: 'preset', preset })
    expect(presets!.rows[0]!.layout).toBeDefined()
  })

  it('gibt auch der ungespeicherten Ansicht ein Menü', () => {
    const [drafts] = groups({ draft })
    expect(drafts!.rows[0]).toMatchObject({ key: 'd1', manage: 'draft' })
  })

  it('markiert, was als Workspace-Tab offen ist, Entwurf wie Ansicht', () => {
    const [drafts, views] = groups({ draft, open: new Set(['v1', 'd1']) })
    expect(drafts!.rows[0]!.open).toBe(true)
    expect(views!.rows[0]!.open).toBe(true)
    expect(groups()[0]!.rows[0]!.open).toBe(false)
  })

  it('filtert nach dem Suchtext ohne Groß- und Kleinschreibung', () => {
    expect(groups({ query: '  REVIEW ' }).map(({ key }) => key)).toEqual(['views'])
    expect(groups({ query: 'nichts' })).toEqual([])
  })
})
