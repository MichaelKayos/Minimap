/** Löschen aus dem Explorer (dateien/24): Rückfrage, Papierkorb, offene Dateien schließen. */
import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import {
  affectedBy,
  collapseSelection,
  isWithin,
  listed,
  sensitiveIn,
  type DeleteOutcome
} from '../../../shared/explorer-delete'
import { fileReasonText } from '../../../shared/file-problem'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { m } from '../composables/use-i18n'
import { fileOf } from '../frame/content-queries'
import type { PaneId } from '../../../shared/pane'
import { useEditingStore } from './editing'
import { useEntryMenuStore } from './entry-menu'
import { useLeaveGuardsStore } from './leave-guards'
import { useNoticesStore } from './notices'
import { useViewStore } from './view'
import { useViewPanesStore } from './view-panes'

/** Ein Löschen, von der Rückfrage bis zum Ergebnis. Der Explorer setzt danach Fokus und Auswahl. */
interface DeleteRun {
  targets: string[]
  /** Fehlt, solange es läuft. Leer, wenn abgebrochen. */
  deleted?: string[]
}

const nameOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1)

/** Warum ein Eintrag blieb, aus dem Grund des Datei-Ports (reliability/09). */
function failureText({ reason, leftAs }: Extract<DeleteOutcome, { result: 'failed' }>): string {
  const text = m().failures.file
  const problem = fileReasonText(reason, text)
  return leftAs === undefined ? problem : text.leftAs(problem, leftAs)
}

/** Ist der Eintrag jetzt fort, gelöscht oder schon vorher? */
const isGone = (outcome: DeleteOutcome): boolean => outcome.result === 'deleted' || outcome.result === 'gone'

export const useDeletingStore = defineStore('deleting', () => {
  const editing = useEditingStore()
  const mainView = useViewStore()
  const mainViewPanes = useViewPanesStore()
  const guards = useLeaveGuardsStore()
  const notices = useNoticesStore()
  const entryMenu = useEntryMenuStore()
  const current = shallowRef<DeleteRun>()
  /** Die Einträge, die gerade wirklich gelöscht werden (nach der Rückfrage), für die Anzeige im Baum. */
  const inProgress = shallowRef<string[]>([])

  /** Die Dateien der Felder, die das Löschen mitnimmt, und ob sie Ungespeichertes haben. */
  function openFiles(targets: string[]): { path: string; pane: PaneId; unsaved: boolean }[] {
    const shown = mainView.panes.map(({ id, content }): [PaneId, string | undefined] => [id, fileOf(content)])
    return shown.flatMap(([pane, path]) =>
      path !== undefined && affectedBy([path], targets).length
        ? [{ path, pane, unsaved: editing.hasUnsaved([pane]) || guards.hasGuardedUnsaved(pane) }]
        : []
    )
  }

  async function confirm(targets: string[]): Promise<boolean> {
    const text = m().files.deleting
    const { shown, more } = listed(targets)
    const open = openFiles(targets)
    const unsaved = open.filter((file) => file.unsaved)
    const lines = [...shown, ...(more ? [text.more(more)] : []), '', text.toTrash]
    if (open.length) lines.push(text.open([...new Set(open.map((file) => file.path))].join(', ')))
    if (unsaved.length) lines.push(text.unsaved([...new Set(unsaved.map((file) => file.path))].join(', ')))
    const warnings = sensitiveIn(targets).map((folder) => text.warning[folder === '.git' ? 'git' : 'minimap'])
    const answer = await editing.ask({
      message: targets.length === 1 ? text.question(nameOf(targets[0]!)) : text.questionMany(targets.length),
      detail: lines.join('\n'),
      ...(warnings.length ? { warning: warnings.join('\n') } : {}),
      choices: [
        { id: 'delete', label: unsaved.length ? text.deleteAnyway : text.delete },
        { id: 'cancel', label: text.cancel }
      ],
      cancelId: 'cancel',
      // Bei heiklen Ordnern und Ungespeichertem soll Enter nicht gleich löschen.
      ...(warnings.length || unsaved.length ? { defaultId: 'cancel' } : {})
    })
    return answer === 'delete'
  }

  async function confirmPermanent(paths: string[]): Promise<boolean> {
    const text = m().files.deleting
    const { shown, more } = listed(paths)
    const answer = await editing.ask({
      message: text.permanentQuestion(paths.length),
      detail: [...shown, ...(more ? [text.more(more)] : []), '', text.permanentDetail].join('\n'),
      choices: [
        { id: 'delete', label: text.deletePermanently },
        { id: 'cancel', label: text.cancel }
      ],
      cancelId: 'cancel',
      defaultId: 'cancel'
    })
    return answer === 'delete'
  }

  function reportFailures(outcomes: DeleteOutcome[]): void {
    const text = m().files.deleting
    const lines = outcomes.flatMap((outcome) => {
      if (outcome.result === 'failed') return [text.failedEntry(outcome.path, failureText(outcome))]
      if (outcome.result === 'refused') return [text.failedEntry(outcome.path, text.refused)]
      return []
    })
    if (lines.length) notices.showNotice(text.failed(lines.length), lines.join('\n'))
  }

  /**
   * Löscht die Einträge nach einer Rückfrage in den Papierkorb. Gibt zurück, was
   * gelöscht ist; ihre Ansichten sind dann zu.
   */
  async function remove(paths: readonly string[]): Promise<string[]> {
    const targets = collapseSelection(paths)
    // Eine Rückfrage zur Zeit: Ein zweites Entf während der ersten zählt nicht.
    if (!targets.length || (current.value && current.value.deleted === undefined)) return []
    current.value = { targets }
    const deleted: string[] = []
    try {
      if (await confirm(targets)) await deleteConfirmed(targets, deleted)
      return deleted
    } finally {
      current.value = { targets, deleted }
    }
  }

  /**
   * Löscht nach der Zustimmung, ohne Papierkorb erst nach einer zweiten Rückfrage. Schreibt
   * das Gelöschte nach und nach in `deleted`: Bricht es ab, steht dort, was schon fort ist.
   */
  async function deleteConfirmed(targets: string[], deleted: string[]): Promise<void> {
    inProgress.value = targets
    try {
      await deleteTargets(targets, deleted)
    } finally {
      inProgress.value = []
    }
  }

  async function deleteTargets(targets: string[], deleted: string[]): Promise<void> {
    const outcomes = await api.explorer.delete({ paths: targets, permanent: false })
    const noTrash = outcomes.filter((outcome) => outcome.result === 'no-trash').map(({ path }) => path)
    const failures: DeleteOutcome[] = outcomes.filter(
      (outcome) => outcome.result === 'failed' || outcome.result === 'refused'
    )
    for (const outcome of outcomes) if (isGone(outcome)) deleted.push(outcome.path)
    if (noTrash.length && (await confirmPermanent(noTrash))) {
      const permanent = await api.explorer.delete({ paths: noTrash, permanent: true })
      for (const outcome of permanent) {
        if (isGone(outcome)) deleted.push(outcome.path)
        else failures.push(outcome)
      }
    }
    reportFailures(failures)
    if (deleted.length) {
      mainViewPanes.closeDeletedFiles((path) => deleted.some((target) => isWithin(path, target)))
    }
  }

  /** Hört auf „Löschen …“ im Menü eines Eintrags. */
  const follow = followOnce(() => [
    api.explorer.onDeleteChosen((path) => {
      const targets = entryMenu.entryMenuTargets(path)
      if (targets) void remove(targets)
    })
  ])

  return { current, inProgress, remove, follow }
})
