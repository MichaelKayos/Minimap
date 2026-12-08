/**
 * Was nach dem Start im Hintergrund läuft (app-rahmen/32): die Prüfung von
 * Claude Code, die der Hauptprozess hält, und weitere Ladevorgänge, die eine
 * Ansicht hier anmeldet. Der Statusbereich unten rechts (`BackgroundStatus.vue`)
 * zeigt sie als Wort; scheitert die Prüfung, öffnet seine Warnung das Fenster
 * zur Fehlerbehebung. Was Claude Code braucht, fragt vorher `requireClaude`:
 * Solange geprüft wird oder die Prüfung scheiterte, startet keine Session.
 */
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { ClaudeProblem, ClaudeStatus } from '../../../shared/claude-check'
import { announce } from '../announcer'
import { api } from '../app/api'
import { m } from '../i18n'
import { reportError } from '../report-error'

/** Was der Statusbereich außer der Prüfung nennen kann. */
export type BackgroundTask = 'overviews'
/** Was der Statusbereich nennt, in dieser Reihenfolge. */
export type BackgroundLabel = 'claude' | BackgroundTask

export const useStartupStore = defineStore('startup', () => {
  /** `undefined`, solange der Hauptprozess nichts gesagt hat: Dann sperrt nichts. */
  const claude = ref<ClaudeStatus>()
  /**
   * Was zuletzt fehlte. Es bleibt, während neu geprüft wird (der Hauptprozess
   * meldet dazwischen `checking`), und geht erst mit einem Erfolg.
   */
  const problem = ref<ClaudeProblem>()
  /** Das Fenster zur Fehlerbehebung ist offen. */
  const troubleshooting = ref(false)
  /** „Erneut prüfen“ läuft. */
  const rechecking = ref(false)
  /** Angemeldete Ladevorgänge, je Art gezählt. */
  const tasks = ref<Partial<Record<BackgroundTask, number>>>({})
  /** Das Fenster folgt der Prüfung (`App.vue`). Erst dann zählt ein fehlender Stand als „wird geprüft“. */
  const following = ref(false)
  let heardChange = false

  const claudeUnavailable = computed(() => problem.value !== undefined)
  /** Die Prüfung läuft gerade, die erste oder eine erneute. */
  const checking = computed(() => claude.value?.state === 'checking' || rechecking.value)
  /** Noch nicht bereit, ohne dass schon ein Problem bekannt ist: Die Prüfung läuft oder hat noch nichts gesagt. */
  const claudePending = computed(() =>
    !claudeUnavailable.value && (checking.value || (following.value && claude.value === undefined)))
  /**
   * Warum gerade keine Session starten kann, als Schlüssel der Texte unter
   * `environment.background`; `undefined`, wenn sie kann. Jeder Einstieg in eine
   * neue Session und „Fortsetzen“ sind dann aus und sagen das im Tooltip.
   */
  const sessionBlock = computed<'claudePending' | 'claudeUnavailable' | undefined>(() =>
    claudeUnavailable.value ? 'claudeUnavailable' : claudePending.value ? 'claudePending' : undefined)
  /** Der Satz zu `sessionBlock`, für Tooltips. */
  const sessionBlockText = computed(() => (sessionBlock.value ? m().environment.background[sessionBlock.value] : undefined))
  /** Was gerade noch läuft, als Schlüssel der Texte. Leer: Der Statusbereich verschwindet. */
  const running = computed<BackgroundLabel[]>(() => [
    ...(checking.value ? (['claude'] as const) : []),
    ...(Object.keys(tasks.value) as BackgroundTask[]).filter((task) => (tasks.value[task] ?? 0) > 0)
  ])

  function apply(next: ClaudeStatus): void {
    const hadProblem = problem.value !== undefined
    claude.value = next
    if (next.state === 'failed') {
      problem.value = { missing: next.missing, fix: next.fix, details: next.details }
      // Das Scheitern einmal ansagen, nicht jede erneute Prüfung (ruhig statt aufdringlich).
      if (!hadProblem) announce(m().environment.background.claudeFailed)
    } else if (next.state === 'ok') {
      problem.value = undefined
      troubleshooting.value = false
      if (hadProblem) announce(m().environment.background.claudeReady)
    }
  }

  /** Einmal je Fenster: Stand holen und Änderungen folgen. */
  function follow(): void {
    if (following.value) return
    following.value = true
    api.app.onClaudeStatusChanged((next) => {
      heardChange = true
      apply(next)
    })
    api.app
      .claudeStatus()
      .then((status) => {
        // Eine Meldung, die schneller war, ist neuer.
        if (status && !heardChange) apply(status)
      })
      .catch((error: unknown) => reportError('Stand der Prüfung von Claude Code', error))
  }

  async function recheck(): Promise<void> {
    if (rechecking.value) return
    rechecking.value = true
    try {
      const status = await api.app.recheckClaude()
      if (status) apply(status)
    } catch (error) {
      reportError('Claude Code erneut prüfen', error)
    } finally {
      rechecking.value = false
    }
  }

  /**
   * Darf etwas starten, das Claude Code braucht? Solange die Prüfung läuft,
   * nein: Ein Start ohne geprüftes `claude` schlüge womöglich fehl. Das sagt
   * die Ansage. Nach einem Scheitern öffnet sich die Fehlerbehebung.
   */
  function requireClaude(): boolean {
    if (claudeUnavailable.value) {
      troubleshooting.value = true
      return false
    }
    if (claudePending.value) {
      announce(m().environment.background.claudePending)
      return false
    }
    return true
  }

  /** Meldet einen Ladevorgang an, solange `work` läuft. */
  function track<T>(task: BackgroundTask, work: Promise<T>): Promise<T> {
    tasks.value = { ...tasks.value, [task]: (tasks.value[task] ?? 0) + 1 }
    const done = (): void => {
      tasks.value = { ...tasks.value, [task]: Math.max(0, (tasks.value[task] ?? 1) - 1) }
    }
    work.then(done, done)
    return work
  }

  return {
    claude,
    problem,
    checking,
    claudeUnavailable,
    claudePending,
    sessionBlock,
    sessionBlockText,
    troubleshooting,
    rechecking,
    running,
    follow,
    recheck,
    requireClaude,
    track,
    openTroubleshooting: () => (troubleshooting.value = true),
    closeTroubleshooting: () => (troubleshooting.value = false)
  }
})
