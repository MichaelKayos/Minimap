import * as v from 'valibot'
import {
  activeWorkspace,
  layoutPreset,
  savedView,
  workspaceDraft,
  type WorkspaceChange,
  type WorkspaceWrite
} from '../../../shared/contract/workspace-library'
import { asObject } from '../../../shared/util/as-object'

type WorkspaceFailure = Extract<WorkspaceWrite, { ok: false }>
type PresetChange = Extract<WorkspaceChange, { kind: 'create-preset' | 'update-preset' | 'delete-preset' }>
type FolderChange = Exclude<WorkspaceChange, PresetChange>
type Change = { patch?: Record<string, unknown> } | WorkspaceFailure
type NamedSchema = v.GenericSchema<unknown, { id: string; name: string }>

const refusal = (reason: WorkspaceFailure['reason']): WorkspaceFailure => ({ ok: false, reason })

function checked<S extends v.GenericSchema>(schema: S, value: unknown): v.InferOutput<S> | undefined {
  const decoded = v.safeParse(schema, value)
  return decoded.success ? decoded.output : undefined
}

function record<S extends NamedSchema>(
  schema: S,
  stored: Record<string, unknown>,
  id: string
): v.InferOutput<S> | undefined {
  const entry = checked(schema, stored[id])
  return entry?.id === id ? entry : undefined
}

function records<S extends NamedSchema>(schema: S, stored: Record<string, unknown>): v.InferOutput<S>[] {
  return Object.keys(stored).flatMap((id) => record(schema, stored, id) ?? [])
}

const sameName = (first: string, second: string): boolean => first.toLowerCase() === second.toLowerCase()

function sameRecord(first: unknown, second: unknown): boolean {
  return JSON.stringify(first) === JSON.stringify(second)
}

function removed(stored: Record<string, unknown>, id: string): Record<string, unknown> {
  const copy = { ...stored }
  delete copy[id]
  return copy
}

function putNamed<S extends NamedSchema>(
  schema: S,
  entries: Record<string, unknown>,
  entry: v.InferOutput<S>,
  create: boolean
): { entries?: Record<string, unknown> } | WorkspaceFailure {
  const existing = record(schema, entries, entry.id)
  if (create && existing) return sameRecord(existing, entry) ? {} : refusal('conflict')
  if (!create && !existing) return refusal('not-found')
  if (records(schema, entries).some(({ id, name }) => id !== entry.id && sameName(name, entry.name))) {
    return refusal('duplicate-name')
  }
  if (create) return { entries: { [entry.id]: entry, ...removed(entries, entry.id) } }
  return { entries: { ...entries, [entry.id]: { ...asObject(entries[entry.id]), ...entry } } }
}

export function isPresetChange(change: WorkspaceChange): change is PresetChange {
  return change.kind === 'create-preset' || change.kind === 'update-preset' || change.kind === 'delete-preset'
}

export function changePresets(stored: unknown, change: PresetChange): Change {
  const presets = asObject(stored)
  if (change.kind === 'delete-preset') {
    if (!record(layoutPreset, presets, change.id)) return refusal('not-found')
    return { patch: { presets: removed(presets, change.id) } }
  }
  const next = putNamed(layoutPreset, presets, change.preset, change.kind === 'create-preset')
  if ('reason' in next) return next
  return next.entries ? { patch: { presets: next.entries } } : {}
}

export function readPresets(stored: unknown) {
  return records(layoutPreset, asObject(stored))
}

export function readFolder(folder: Record<string, unknown>) {
  const views = records(savedView, asObject(folder['views']))
  const draft = checked(workspaceDraft, folder['draft']) ?? null
  const active = checked(activeWorkspace, folder['active']) ?? null
  return { views, draft, active: draft?.id === active || views.some(({ id }) => id === active) ? active : null }
}

function createView(
  folder: ReturnType<typeof readFolder>,
  views: Record<string, unknown>,
  change: Extract<FolderChange, { kind: 'create-view' }>
): Change {
  if (folder.draft?.id === change.view.id) return refusal('conflict')
  const next = putNamed(savedView, views, change.view, true)
  if ('reason' in next) return next
  if (!next.entries) return {}
  if (change.draftId && folder.draft?.id !== change.draftId) return refusal('conflict')
  return {
    patch: {
      views: next.entries,
      ...(change.activate !== false && { active: change.view.id }),
      ...(change.draftId && { draft: null })
    }
  }
}

function editView(
  views: Record<string, unknown>,
  active: string | null,
  change: Extract<FolderChange, { kind: 'rename-view' | 'update-view' | 'delete-view' }>
): Change {
  const old = record(savedView, views, change.id)
  if (!old) return refusal('not-found')
  if (change.kind === 'delete-view') {
    return { patch: { views: removed(views, change.id), ...(active === change.id && { active: null }) } }
  }
  if (change.kind === 'update-view') {
    return { patch: { views: { ...views, [old.id]: { ...asObject(views[old.id]), layout: change.layout } } } }
  }
  const next = putNamed(savedView, views, { ...old, name: change.name }, false)
  return 'reason' in next ? next : { patch: { views: next.entries } }
}

function openDraft(
  folder: ReturnType<typeof readFolder>,
  change: Extract<FolderChange, { kind: 'open-draft' }>
): Change {
  if (sameRecord(folder.draft, change.draft)) return {}
  if (folder.draft?.id !== change.previousId || folder.views.some(({ id }) => id === change.draft.id)) {
    return refusal('conflict')
  }
  return { patch: { draft: change.draft, active: change.draft.id } }
}

export function changeFolder(stored: Record<string, unknown>, change: FolderChange): Change {
  const folder = readFolder(stored)
  const views = asObject(stored['views'])
  switch (change.kind) {
    case 'create-view':
      return createView(folder, views, change)
    case 'rename-view':
    case 'update-view':
    case 'delete-view':
      return editView(views, folder.active, change)
    case 'open-draft':
      return openDraft(folder, change)
    case 'update-draft':
      return folder.draft?.id === change.id
        ? { patch: { draft: { ...asObject(stored['draft']), layout: change.layout } } }
        : refusal('not-found')
    case 'discard-draft':
      return folder.draft?.id === change.id
        ? { patch: { draft: null, ...(folder.active === change.id && { active: null }) } }
        : refusal('not-found')
    case 'activate':
      return change.id === null || folder.draft?.id === change.id || record(savedView, views, change.id)
        ? { patch: { active: change.id } }
        : refusal('not-found')
  }
}
