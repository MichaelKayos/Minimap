import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { WorktreeDiffTarget } from '../../../shared/git/worktree-diff'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { reportError } from '../errors/report-error'
import type { Content } from '../frame/layout'
import type { FileTarget } from '../sessions/worktree-details'
import { useNoticesStore } from './notices'
import { useViewStore } from './view'
import { useViewOpenStore } from './view-open'

type FileContent = Extract<Content, { kind: 'file' | 'worktreeFile' }>

/** Eine Datei in der Vorschau, als Schlüssel; ein Pfad enthält kein Nullzeichen. */
const keyOf = (content: FileContent): string =>
  `${content.kind === 'worktreeFile' ? content.worktree : ''}\0${content.path}`

const isFile = (content: Content): content is FileContent => content.kind === 'file' || content.kind === 'worktreeFile'

const noFilter = () => ({ files: '', uncommitted: '' })

/**
 * Die Dateilisten in der Ansicht eines Worktrees (worktree-management/30): ihr
 * Filter, der Weg zur Datei und welche Datei der Vorschau aus welcher Liste kam.
 * Nichts davon wird gemerkt; gelesen werden die Listen in `worktree-details.ts`.
 */
export const useWorktreeFilesStore = defineStore('worktree-files', () => {
  const notices = useNoticesStore()
  const view = useViewStore()
  const viewOpen = useViewOpenStore()

  /** Der Filter je Liste; er gilt bis zum Wechsel des Worktrees (Q54). */
  const filters = ref(noFilter())
  let place: string | undefined

  /**
   * Die Ansicht zeigt `worktree` in der Umgebung; ist es ein anderer als zuletzt, sind die Filter leer und `true`:
   * Dann schließt die Ansicht auch ihre Commits (`worktree-commits.ts`, Teil der Erweiterung Worktrees).
   */
  function showPlace(environmentPath: string, worktree: string | null): boolean {
    const next = JSON.stringify([environmentPath, worktree])
    const changed = next !== place
    if (changed) filters.value = noFilter()
    place = next
    return changed
  }

  /** Aus diesem Diff geht es zur Ansicht zurück: Den Fokus bekommt seine Datei in der Liste. */
  const returnTo = shallowRef<WorktreeDiffTarget>()

  /** Der Diff zu jeder Datei, die aus einer Liste in die Vorschau kam, solange sie in einem Feld steht. */
  const diffs = shallowRef<ReadonlyMap<string, WorktreeDiffTarget>>(new Map())
  view.onNavigated(({ left }) => {
    const gone = new Set(left.filter(isFile).map(keyOf))
    if ([...gone].some((key) => diffs.value.has(key)))
      diffs.value = new Map([...diffs.value].filter(([key]) => !gone.has(key)))
  })

  /** Der Diff zur Datei im Feld; ohne, wenn sie nicht aus einer Liste kam. */
  const diffOf = (content: FileContent): WorktreeDiffTarget | undefined => diffs.value.get(keyOf(content))

  /**
   * Öffnet eine Datei der Ansicht: in der Vorschau, nur lesend in der Vorschau
   * des Worktrees (Programmcode neben dem Ordner) oder mit dem Programm des Systems.
   */
  async function openFile(target: FileTarget, diff: WorktreeDiffTarget | undefined): Promise<void> {
    if (target.kind === 'system') return openWithSystem(target.worktree, target.file)
    const content: FileContent =
      target.kind === 'preview'
        ? { kind: 'file', path: target.entry }
        : { kind: 'worktreeFile', path: target.file, worktree: target.worktree }
    if ((await viewOpen.open(content)) && diff) diffs.value = new Map(diffs.value).set(keyOf(content), diff)
  }

  async function openWithSystem(path: string, file: string): Promise<void> {
    try {
      const opened = await api.git.openWorktreeFile({ path, file })
      if (!opened.ok) notices.showNotice(m().environment.worktree.details.openFailed)
    } catch (error) {
      reportError('Datei eines Worktrees öffnen', error)
    }
  }

  return { filters, showPlace, returnTo, diffOf, openFile }
})
