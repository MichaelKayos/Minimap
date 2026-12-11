import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import { api } from '../app/api'
import type { WorktreeDetails, WorktreeDetailsReason } from '../../../shared/git/worktree-details'
import { m } from '../composables/use-i18n'
import { reportError } from '../errors/report-error'
import type { FileTarget } from '../sessions/worktree-details'
import { latest } from '../util/latest'
import { useNoticesStore } from './notices'
import { useViewStore } from './view'

/** Was die Ansicht gerade weiß: noch beim Lesen, gelesen oder ein Grund. */
type DetailsRead =
  | { kind: 'reading' }
  | { kind: 'read'; details: WorktreeDetails }
  | { kind: 'failed'; reason: WorktreeDetailsReason }

/**
 * Was im gezeigten Worktree passiert ist (worktree-management/16), für Kopf und
 * Abschnitt unter dem Raster: einmal gelesen, beide lesen es hier. Neu gelesen
 * wird, wenn die Ansicht es sagt (`use-worktree-details.ts`), nie in einem
 * eigenen Abstand; nur die letzte Antwort zählt.
 */
export const useWorktreeDetailsStore = defineStore('worktree-details', () => {
  const notices = useNoticesStore()
  /** Der Worktree (`null` der Hauptordner) und was über ihn feststeht. */
  const shown = shallowRef<{ path: string | null; read: DetailsRead }>()
  const next = latest()

  /** Liest neu; beim Wechsel des Worktrees erst „Wird gelesen …“, beim selben bleibt der Stand bis zur Antwort. */
  async function load(path: string | null): Promise<void> {
    const current = next()
    if (shown.value?.path !== path) shown.value = { path, read: { kind: 'reading' } }
    let read: DetailsRead
    try {
      const result = await api.git.worktreeDetails({ path })
      read = result.ok ? { kind: 'read', details: result } : { kind: 'failed', reason: result.reason }
    } catch (error) {
      reportError('Ansicht eines Worktrees lesen', error)
      read = { kind: 'failed', reason: 'git' }
    }
    if (current()) shown.value = { path, read }
  }

  /** Was über den Worktree `path` feststeht; `undefined`, solange die Ansicht einen anderen zeigt. */
  function readOf(path: string | null): DetailsRead | undefined {
    return shown.value?.path === path ? shown.value.read : undefined
  }

  /** Die Ansicht ist zu: Ihr Stand verfällt, eine laufende Antwort zählt nicht mehr. */
  function clear(): void {
    next()
    shown.value = undefined
  }

  /**
   * Öffnet eine Datei der Ansicht: in der Vorschau, nur lesend in der Vorschau
   * des Worktrees (Programmcode neben dem Ordner) oder mit dem Programm des Systems.
   */
  async function openFile(target: FileTarget): Promise<void> {
    if (target.kind === 'preview') return useViewStore().showFile(target.entry)
    if (target.kind === 'worktree')
      return void useViewStore().open({ kind: 'worktreeFile', path: target.file, worktree: target.worktree })
    try {
      const opened = await api.git.openWorktreeFile({ path: target.worktree, file: target.file })
      if (!opened.ok) notices.showNotice(m().environment.worktree.details.openFailed)
    } catch (error) {
      reportError('Datei eines Worktrees öffnen', error)
    }
  }

  return { shown, load, readOf, clear, openFile }
})
