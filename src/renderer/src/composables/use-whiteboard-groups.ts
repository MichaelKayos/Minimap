/**
 * Gruppen verwalten und Boards zuordnen (whiteboards/04, Spec Entscheidungen 6, 13 und 14):
 * der Dialog, den die Seitenleiste (Anlegen, Bearbeiten, Auflösen) und die Übersicht (Gruppe
 * eines Boards) öffnen, und die Anfragen dazu. Jede Änderung trifft nur den Index des gewählten
 * Bereichs; danach lädt die Bibliothek neu. Ein Grund aus dem Hauptprozess steht im Dialog.
 *
 * Wer den Dialog zeigt, ruft `useWhiteboardGroups` selbst auf und bekommt eigenen Zustand.
 */
import { computed, ref, shallowRef } from 'vue'
import type { WhiteboardGroupResult } from '../../../shared/contract/whiteboard-library'
import { fileProblemText } from '../../../shared/file-problem'
import { groupTree, parentChoices } from '../../../shared/whiteboards/group-tree'
import { useWhiteboardLibraryStore } from '../stores/whiteboard-library'
import { useWhiteboardOverviewStore } from '../stores/whiteboard-overview'
import { useWhiteboardScopeStore } from '../stores/whiteboard-scope'
import { useWhiteboardWrites } from '../stores/whiteboard-writes'
import type { OverviewView } from '../whiteboards/overview-filter'
import { useMessages } from './use-i18n'

/** Was der Dialog gerade tut: eine Gruppe anlegen oder bearbeiten, oder ein Board zuordnen. */
export type GroupDialogRequest =
  | { kind: 'create'; parent: string | undefined }
  | { kind: 'edit'; id: string; name: string; parent: string | undefined; children: boolean }
  | { kind: 'assign'; board: { id: string; path: string; name: string }; group: string | undefined }

export function useWhiteboardGroups(show: (view: OverviewView) => Promise<void> | void) {
  const t = useMessages()
  const scope = useWhiteboardScopeStore()
  const library = useWhiteboardLibraryStore()
  const overview = useWhiteboardOverviewStore()
  const writes = useWhiteboardWrites()

  const request = shallowRef<GroupDialogRequest>()
  const busy = ref(false)
  const error = ref('')

  const groups = computed(() => (library.library?.scope === scope.scope ? library.library.groups : []))
  const tree = computed(() => groupTree(groups.value))
  /** Die Ziele im Dialog: beim Bearbeiten ohne die Gruppe selbst und ihre Nachfahren. */
  const choices = computed(() => {
    const open = request.value
    return parentChoices(tree.value, groups.value, open?.kind === 'edit' ? open.id : undefined)
  })

  /** Die Gruppe und ihre Vorfahren, damit nach dem Anlegen oder Verschieben jeder Zweig dahin offen ist. */
  function lineOf(id: string | undefined): string[] {
    const line: string[] = []
    for (let at = id; at !== undefined && !line.includes(at); at = tree.value.parentOf(at)) line.push(at)
    return line
  }

  function textOf(result: Exclude<WhiteboardGroupResult, { ok: true }>): string {
    return 'refused' in result
      ? t.value.whiteboards.grouping.refused[result.refused]
      : fileProblemText(result, t.value.failures.file)
  }

  /** Schickt die Anfrage; geht sie durch, lädt die Bibliothek neu und `done` folgt, sonst steht der Grund im Dialog. */
  async function send(call: () => Promise<WhiteboardGroupResult>, done: (id: string) => Promise<void> | void) {
    busy.value = true
    error.value = ''
    let result: WhiteboardGroupResult
    try {
      result = await call()
    } catch {
      result = { reason: 'failed', entry: '' }
    }
    busy.value = false
    if (!('ok' in result)) {
      error.value = textOf(result)
      return
    }
    request.value = undefined
    await library.load(scope.scope)
    await done(result.id)
  }

  function askCreate(parent?: string): void {
    error.value = ''
    request.value = { kind: 'create', parent }
  }

  function askEdit(id: string): void {
    const group = tree.value.group(id)
    if (!group) return
    error.value = ''
    const parent = tree.value.parentOf(id)
    request.value = { kind: 'edit', id, name: group.name, parent, children: tree.value.children(id).length > 0 }
  }

  function askAssign(board: { id: string; path: string; name: string; group?: string | undefined }): void {
    error.value = ''
    request.value = { kind: 'assign', board: { id: board.id, path: board.path, name: board.name }, group: board.group }
  }

  /** Speichert den Dialog: `name` (nicht beim Zuordnen) und das gewählte Ziel, ohne Ziel die oberste Ebene bzw. keine Gruppe. */
  async function submit(name: string, target: string | undefined): Promise<void> {
    const open = request.value
    if (!open || busy.value) return
    const where = { scope: scope.scope, ...(target !== undefined ? { parent: target } : {}) }
    if (open.kind === 'create') {
      return send(
        () => writes.createGroup({ ...where, name }),
        async (id) => {
          overview.reveal(lineOf(target))
          await show(id)
        }
      )
    }
    if (open.kind === 'edit') {
      return send(
        () => writes.updateGroup({ ...where, id: open.id, name }),
        () => overview.reveal(lineOf(target))
      )
    }
    const { id, path } = open.board
    return send(
      () =>
        writes.setBoardGroup({
          scope: scope.scope,
          id,
          path,
          ...(target !== undefined ? { group: target } : {})
        }),
      () => {}
    )
  }

  /** Löst die Gruppe im Dialog auf; zeigte die Übersicht sie, zeigt sie danach „Alle Whiteboards“. */
  async function dissolve(): Promise<void> {
    const open = request.value
    if (open?.kind !== 'edit' || busy.value) return
    return send(
      () => writes.dissolveGroup({ scope: scope.scope, id: open.id }),
      () => {
        if (overview.view === open.id) overview.show('all')
      }
    )
  }

  function cancel(): void {
    if (busy.value) return
    request.value = undefined
    error.value = ''
  }

  return { request, busy, error, tree, choices, askCreate, askEdit, askAssign, submit, dissolve, cancel }
}
