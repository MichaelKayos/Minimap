import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import { api } from '../app/api'
import type { WorktreeDetails, WorktreeDetailsReason } from '../../../shared/git/worktree-details'
import { reportError } from '../errors/report-error'
import { latest } from '../util/latest'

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

  return { shown, load, readOf, clear }
})
