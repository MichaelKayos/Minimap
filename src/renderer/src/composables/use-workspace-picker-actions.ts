import { computed, shallowRef } from 'vue'
import { menuEntries, workspaceMenuCommands } from '../../../shared/commands'
import { api } from '../app/api'
import { toMenuItems } from '../menus/menu-items'
import type { StoredLayout } from '../../../shared/contract/stored-layout'
import type { LayoutPreset } from '../../../shared/contract/workspace-library'
import { layoutPreview, type WorkspaceMenuEntry } from '../frame/workspace-switcher'
import { workspaceGeometry } from '../frame/layout-memory'
import { useDialogsStore } from '../stores/dialogs'
import { useEditingStore } from '../stores/editing'
import { useViewStore } from '../stores/view'
import { useWorkspaceLibraryStore } from '../stores/workspace-library'
import { useWorkspaceSwitcherStore } from '../stores/workspace-switcher'
import { useMessages } from './use-i18n'

type ViewStore = ReturnType<typeof useWorkspaceLibraryStore>
type Result = Awaited<ReturnType<ViewStore['saveView']>>
type Entry = WorkspaceMenuEntry
type Purpose = 'new' | 'edit' | 'preset' | 'view' | 'rename' | 'duplicate'

export interface NameRequest {
  purpose: Purpose
  entry?: Entry | undefined
  layout?: StoredLayout | undefined
  /** Nur `view`: der Workspace-Tab, der den Namen bekommt (app-rahmen/93); ohne ihn der vordere. */
  tab?: number | undefined
}

interface ApplyRequest {
  preset: LayoutPreset
  usage: NonNullable<ReturnType<ViewStore['presetUsage']>>
}

export function useWorkspacePickerActions(onOpened: () => void) {
  const library = useWorkspaceLibraryStore()
  const main = useViewStore()
  const ui = useWorkspaceSwitcherStore()
  const t = useMessages()
  const name = shallowRef<NameRequest>()
  const apply = shallowRef<ApplyRequest>()
  const error = shallowRef('')
  const report = (result: Result): void => {
    if (!result.ok && result.reason !== 'cancelled' && result.reason !== 'draft-exists')
      error.value = t.value.workspace.errors[result.reason]
  }

  function suspend(): void {
    error.value = ''
    ui.open = false
  }

  /** Zurück in den Umschalter; ohne ihn (Kontextmenü der Seitenleiste) bleibt nur der Fehler. */
  function returnToPicker(): void {
    name.value = undefined
    apply.value = undefined
    if (ui.anchor) ui.open = true
  }

  function cancel(): void {
    name.value = undefined
    apply.value = undefined
    ui.close(true)
  }

  function finish(result: Result, moved: boolean): void {
    if (!result.ok && result.reason !== 'cancelled') {
      report(result)
      returnToPicker()
      return
    }
    if (!result.ok || !moved) return cancel()
    name.value = undefined
    apply.value = undefined
    ui.closeAfterSwitch()
    onOpened()
  }

  async function select(id: string | null): Promise<void> {
    const moved = id !== library.activeId || main.view.kind !== 'open'
    suspend()
    finish(await library.openView(id), moved)
  }

  async function confirmDraft(): Promise<string> {
    const w = t.value.workspace
    return useEditingStore().ask({
      message: w.replaceDraftTitle,
      ...(library.draft && { detail: library.draft.name }),
      choices: [
        { id: 'open', label: w.openDraft },
        { id: 'replace', label: w.replaceDraft },
        { id: 'cancel', label: t.value.sessionDialogs.cancel }
      ],
      cancelId: 'cancel',
      defaultId: 'open'
    })
  }

  async function openPreset(id: string, mode: 'empty' | 'keep'): Promise<void> {
    apply.value = undefined
    let result = await library.applyPreset(id, mode)
    if (!result.ok && result.reason === 'draft-exists') {
      const answer = await confirmDraft()
      if (answer === 'open' && library.draft) {
        await select(library.draft.id)
        return
      }
      result = answer === 'replace' ? await library.applyPreset(id, mode, true) : { ok: false, reason: 'cancelled' }
    }
    finish(result, true)
  }

  async function choosePreset(preset: LayoutPreset): Promise<void> {
    const usage = library.presetUsage(preset.id)
    if (!usage) return
    suspend()
    if (usage.used) apply.value = { preset, usage }
    else await openPreset(preset.id, 'empty')
  }

  function askName(purpose: Purpose, entry?: Entry, layout?: StoredLayout, tab?: number): void {
    suspend()
    name.value = { purpose, entry, layout, ...(tab !== undefined && { tab }) }
  }

  async function storeName(request: NameRequest, value: string, shape: StoredLayout | undefined): Promise<Result> {
    const { entry, purpose } = request
    if (purpose === 'view') return library.saveView(value, request.tab)
    if (purpose === 'preset' && main.arrangement)
      return library.createPreset(value, workspaceGeometry(main.arrangement))
    if (purpose === 'new' && shape) return library.createPreset(value, shape)
    return changeEntry(purpose, entry, value, shape)
  }

  /** Bearbeiten, Duplizieren und Umbenennen eines gespeicherten Eintrags. */
  async function changeEntry(
    purpose: Purpose,
    entry: Entry | undefined,
    value: string,
    shape: StoredLayout | undefined
  ): Promise<Result> {
    // Die ungespeicherte Ansicht bekommt Name und Kopie erst mit „Als Ansicht speichern …“.
    if (!entry || entry.kind === 'draft') return { ok: false, reason: 'invalid-layout' }
    if (purpose === 'edit') return library.editPreset(entry.id, value, shape)
    if (purpose === 'duplicate') return library.duplicate(entry.kind, entry.id, value)
    return library.rename(entry.kind, entry.id, value)
  }

  async function submit(value: string, shape: StoredLayout | undefined): Promise<void> {
    const request = name.value
    if (!request) return
    const result = await storeName(request, value, shape)
    if (result.ok) {
      cancel()
      return
    }
    report(result)
  }

  async function remove(entry: Entry): Promise<void> {
    suspend()
    const w = t.value.workspace
    const confirmed = await useDialogsStore().confirm({
      title: w.removeTitle(entry.name),
      action: w.removeAction,
      destructive: true,
      name: 'workspace-remove'
    })
    if (!confirmed) return cancel()
    const moved = entry.id === library.activeId
    finish(await library.remove(entry.kind, entry.id), moved)
  }

  /** Das Menü eines Eintrags im Umschalter und in der Seitenleiste: bearbeiten (Vorlage), umbenennen, duplizieren (nicht ungespeichert), löschen. */
  function entryMenu(entry: Entry) {
    return toMenuItems(menuEntries(workspaceMenuCommands, t.value, entry.kind, api.host.id), {
      'workspace-edit': () => askName('edit', entry, library.presets.find(({ id }) => id === entry.id)?.layout),
      'workspace-rename': () => askName('rename', entry),
      'workspace-duplicate': () => askName('duplicate', entry),
      'workspace-remove': () => void remove(entry)
    })
  }

  const applyLayout = computed(() => apply.value && layoutPreview(apply.value.preset.layout))
  return {
    name,
    apply,
    applyLayout,
    error,
    cancel,
    returnToPicker,
    select,
    choosePreset,
    openPreset,
    askName,
    submit,
    remove,
    entryMenu
  }
}
