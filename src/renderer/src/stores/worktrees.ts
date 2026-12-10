import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api } from '../app/api'
import type { WorktreeMenuState } from '../../../shared/commands'
import type { WorktreeSupport, WorktreeView } from '../../../shared/git/worktrees'
import { m } from '../composables/use-i18n'
import { mergeRequest } from '../sessions/worktree-merge'
import { reportError } from '../shell/report-error'
import { useNewSessionStore } from './new-session'
import { useNoticesStore } from './notices'

/**
 * Was an einem Worktree schon geht (worktree-management/09). Die Einträge
 * stehen im Menü ⋯ und in der Ansicht, gesperrt, bis ihr Ticket sie bringt:
 * Shell im Worktree (terminal/29), Zusammenführen (worktree-management/10),
 * Aufräumen und Eintrag entfernen (worktree-management/11). Neue Session im
 * Worktree geht über den Start aus worktree-management/04. Jedes Ticket schaltet seinen Schalter ein
 * und füllt seine Funktion unten.
 */
const OFFERS: WorktreeMenuState['offers'] & { startIn: boolean } = {
  shell: false,
  merge: true,
  cleanUp: false,
  removeEntry: false,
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

  /**
   * Der Worktree, für den die Auswahl der Vorlage von „Zusammenführen …“
   * offen ist (`WorktreeMergePicker.vue` in `EnvironmentDialogs.vue`).
   */
  const merging = ref<string>()

  /** „Zusammenführen …“ (Q16, worktree-management/10): öffnet die Auswahl mit der Vorlage „Worktree zusammenführen“. */
  function merge(path: string): void {
    merging.value = path
  }

  function closeMerge(): void {
    merging.value = undefined
  }

  /**
   * Startet die gewählte Vorlage im Worktree der Auswahl, ohne einen neuen
   * anzulegen (`existing`), mit der gemerkten Wahl. Die Auswahl schließt
   * vorher. Minimap selbst startet dafür kein `git` (ADR 0016).
   */
  async function startMerge(name: string, prompt: string): Promise<void> {
    const path = merging.value
    if (path === undefined) return
    merging.value = undefined
    try {
      const choices = await api.newSession.choices()
      await useNewSessionStore().startNewSession(mergeRequest(choices, path, name, prompt))
    } catch (error) {
      reportError('Worktree über eine Session zusammenführen', error)
    }
  }

  /** „Aufräumen“ mit Rückfrage (Q17, Q25); kommt mit worktree-management/11. */
  function cleanUp(_path: string): void {}

  /** „Eintrag entfernen …“ bei „fehlt“ (Q30); kommt mit worktree-management/11. */
  function removeEntry(_path: string): void {}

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
    merging,
    merge,
    closeMerge,
    startMerge,
    cleanUp,
    removeEntry,
    startSessionIn
  }
})
