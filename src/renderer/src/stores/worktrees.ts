import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api } from '../app/api'
import type { WorktreeMenuState } from '../../../shared/commands'
import type { CleanUpReason, RemoveEntriesReason } from '../../../shared/git/worktree-cleanup'
import type { WorktreeSupport, WorktreeView } from '../../../shared/git/worktrees'
import { m } from '../composables/use-i18n'
import { reportError } from '../shell/report-error'
import { useNewSessionStore } from './new-session'
import { useNoticesStore } from './notices'

/**
 * Was an einem Worktree schon geht (worktree-management/09). Die Einträge
 * stehen im Menü ⋯ und in der Ansicht, gesperrt, bis ihr Ticket sie bringt:
 * Shell im Worktree (terminal/29), Zusammenführen (worktree-management/10);
 * Aufräumen und Eintrag entfernen kamen mit worktree-management/11. Neue Session im
 * Worktree geht über den Start aus worktree-management/04. Jedes Ticket schaltet seinen Schalter ein
 * und füllt seine Funktion unten.
 */
const OFFERS: WorktreeMenuState['offers'] & { startIn: boolean } = {
  shell: false,
  merge: false,
  cleanUp: true,
  removeEntry: true,
  startIn: true
}

/**
 * Die Worktrees der Umgebung dieses Fensters (worktree-management/08): Branch
 * und Zustand für Kopfzeile und Reiter „Worktrees“. Die Umgebung beobachtet
 * sie, solange das Fenster offen ist (`EnvironmentView.vue`); erst damit
 * gehören Sessions in Worktrees neben dem Ordner zur Umgebung.
 */
export const useWorktreesStore = defineStore('worktrees', () => {
  const notices = useNoticesStore()
  /** Leer ohne nutzbares Git: Dann ist alles wie ohne Worktrees. */
  const worktrees = ref<WorktreeView[]>([])
  /** Wie Worktrees hier gehen (worktree-management/09); `undefined`, bis der Hauptprozess es sagt. */
  const support = ref<WorktreeSupport>()
  let following = false

  /** Beginnt zu beobachten, einmal je Fenster. */
  function follow(): void {
    if (following) return
    following = true
    api.git.onWorktreeSupport((now) => (support.value = now))
    api.git.onWorktrees((now) => (worktrees.value = now))
    api.git.watchWorktrees()
  }

  /** „Im Explorer öffnen“: der Worktree oder, mit dem Pfad der Umgebung, der Hauptordner im Dateimanager. */
  async function openFolder(path: string): Promise<void> {
    try {
      const opened = await api.git.openFolder({ path })
      if (!opened.ok) notices.showNotice(m().sidebar.worktreeList.openFailed)
    } catch (error) {
      reportError('Ordner eines Worktrees öffnen', error)
    }
  }

  /** „Pfad kopieren“ (Q30): der Pfad, wie Git ihn nennt. */
  function copyPath(path: string): void {
    api.clipboard.writeText(path).catch((error: unknown) => reportError('Pfad eines Worktrees kopieren', error))
  }

  /** „Im Terminal öffnen“: eine Shell im Worktree; kommt mit der Shell (terminal/29), bis dahin gesperrt. */
  function openShell(_path: string): void {}

  /** „Zusammenführen …“ (Q16): die Vorlage „Worktree zusammenführen“; kommt mit worktree-management/10. */
  function merge(_path: string): void {}

  /** Der Worktree, dessen Rückfrage „Aufräumen“ offen ist (worktree-management/11). */
  const cleaning = ref<string>()
  /** Die Rückfrage „Eintrag entfernen …“ ist offen. */
  const removingEntries = ref(false)

  /** „Aufräumen“ (Q17, Q25): erst die Rückfrage; Minimap fragt nie von selbst. */
  function cleanUp(path: string): void {
    cleaning.value = path
  }

  function closeCleanUp(): void {
    cleaning.value = undefined
  }

  /**
   * Nach der Rückfrage: Worktree und Branch entfernen. `undefined`: erledigt,
   * die Rückfrage schließt; sonst der Grund für die Rückfrage.
   */
  async function confirmCleanUp(path: string): Promise<CleanUpReason | undefined> {
    try {
      const done = await api.git.cleanUp({ path })
      if (done.ok) closeCleanUp()
      return done.ok ? undefined : done.reason
    } catch (error) {
      reportError('Worktree aufräumen', error)
      return 'git'
    }
  }

  /** „Eintrag entfernen …“ bei „fehlt“ (Q30): Die Rückfrage nennt alle verwaisten Einträge, nicht nur diesen. */
  function removeEntry(_path: string): void {
    removingEntries.value = true
  }

  function closeRemoveEntries(): void {
    removingEntries.value = false
  }

  /** Nach der Rückfrage: genau die genannten Einträge entfernen; sonst der Grund für die Rückfrage. */
  async function confirmRemoveEntries(paths: string[]): Promise<RemoveEntriesReason | undefined> {
    try {
      const done = await api.git.removeEntries({ paths })
      if (done.ok) closeRemoveEntries()
      return done.ok ? undefined : done.reason
    } catch (error) {
      reportError('Verwaiste Worktree-Einträge entfernen', error)
      return 'git'
    }
  }

  /**
   * „Neue Session“ in der Ansicht eines Worktrees (Q28): ein Schnellstart mit
   * der gemerkten Wahl, aber in diesem Worktree (worktree-management/04, `existing`).
   */
  async function startSessionIn(path: string): Promise<void> {
    try {
      const choices = await api.newSession.choices()
      await useNewSessionStore().startNewSession({
        ...choices,
        name: '',
        prompt: '',
        worktree: { kind: 'existing', path }
      })
    } catch (error) {
      reportError('Neue Session in einem Worktree starten', error)
    }
  }

  return {
    worktrees,
    support,
    follow,
    offers: OFFERS,
    openFolder,
    copyPath,
    openShell,
    merge,
    cleanUp,
    cleaning,
    closeCleanUp,
    confirmCleanUp,
    removeEntry,
    removingEntries,
    closeRemoveEntries,
    confirmRemoveEntries,
    startSessionIn
  }
})
