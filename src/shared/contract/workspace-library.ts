/** Vorlagen im Profil und Arbeitsstände je Umgebung (app-rahmen/56). */
import * as v from 'valibot'
import { storedLayout, type StoredNode } from './stored-layout'

const id = v.pipe(v.string(), v.uuid())
const name = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(100))

function empty(node: StoredNode): boolean {
  return node.kind === 'pane' ? !node.content && !node.locked : node.children.every(empty)
}

const geometry = v.pipe(
  storedLayout,
  v.check((layout) => empty(layout.root))
)
const identity = { id, name }

export const layoutPreset = v.object({ ...identity, layout: geometry })
export const savedView = v.object({ ...identity, layout: storedLayout })
export const workspaceDraft = v.object({ ...identity, presetId: id, initial: geometry, layout: storedLayout })
export const activeWorkspace = v.nullable(id)

export type LayoutPreset = v.InferOutput<typeof layoutPreset>
export type SavedView = v.InferOutput<typeof savedView>
export type WorkspaceDraft = v.InferOutput<typeof workspaceDraft>

const presetChange = v.variant('kind', [
  v.object({ kind: v.literal('create-preset'), preset: layoutPreset }),
  v.object({ kind: v.literal('update-preset'), preset: layoutPreset }),
  v.object({ kind: v.literal('delete-preset'), id })
])

const viewChange = v.variant('kind', [
  v.pipe(
    v.object({
      kind: v.literal('create-view'),
      view: savedView,
      draftId: v.exactOptional(id),
      activate: v.exactOptional(v.literal(false))
    }),
    v.check((change) => change.activate !== false || !change.draftId)
  ),
  v.object({ kind: v.literal('rename-view'), id, name }),
  v.object({ kind: v.literal('update-view'), id, layout: storedLayout }),
  v.object({ kind: v.literal('delete-view'), id })
])

const draftChange = v.variant('kind', [
  v.object({ kind: v.literal('open-draft'), draft: workspaceDraft, previousId: v.exactOptional(id) }),
  v.object({ kind: v.literal('update-draft'), id, layout: storedLayout }),
  /** Verwirft die ungespeicherte Ansicht; war sie aktiv, gilt danach die Arbeitsanordnung. */
  v.object({ kind: v.literal('discard-draft'), id })
])

export const workspaceChange = v.variant('kind', [
  presetChange,
  viewChange,
  draftChange,
  v.object({ kind: v.literal('activate'), id: activeWorkspace })
])

export type WorkspaceChange = v.InferOutput<typeof workspaceChange>

const library = v.object({
  presets: v.array(layoutPreset),
  views: v.array(savedView),
  draft: v.nullable(workspaceDraft),
  active: activeWorkspace
})

const workspaceFailure = v.object({
  ok: v.literal(false),
  reason: v.picklist([
    'no-environment',
    'not-found',
    'duplicate-name',
    'conflict',
    'unsupported-version',
    'corrupt',
    'io'
  ])
})

export const workspaceLibraryRead = v.variant('ok', [v.object({ ok: v.literal(true), library }), workspaceFailure])
export const workspaceWrite = v.variant('ok', [v.object({ ok: v.literal(true) }), workspaceFailure])

export type WorkspaceLibrary = v.InferOutput<typeof library>
export type WorkspaceLibraryRead = v.InferOutput<typeof workspaceLibraryRead>
export type WorkspaceWrite = v.InferOutput<typeof workspaceWrite>
