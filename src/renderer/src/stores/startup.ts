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
import {
  DEFAULT_PROVIDER_ID,
  type AgentProviderId,
  type ProviderCheckEntry,
  type ProviderCheckState,
  type ProvidersCheckStatus
} from '../../../shared/agent-provider'
import type { ClaudeProblem, ClaudeStatus } from '../../../shared/claude-check'
import { followValue } from '../../../shared/contract/follow-value'
import { announce } from '../composables/use-announcer'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { startText } from '../composables/use-start-i18n'
import { reportError } from '../errors/report-error'
import { receiveNotice } from '../frame/window-notices'

/** Was der Statusbereich außer der Prüfung nennen kann. */
type BackgroundTask = 'overviews'
/** Was der Statusbereich nennt, in dieser Reihenfolge. */
type BackgroundLabel = 'claude' | BackgroundTask

export const useStartupStore = defineStore('startup', () => {
  /** `undefined`, solange der Hauptprozess nichts gesagt hat: Dann sperrt nichts. */
  const claude = ref<ClaudeStatus>()
  /** Multi-Provider-Status aller registrierten Anbieter (gemini-integration/02). */
  const providersStatus = ref<ProvidersCheckStatus>()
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

  const providers = computed<readonly ProviderCheckEntry[]>(() => providersStatus.value?.providers ?? [])
  const anyProviderReady = computed<boolean>(() =>
    providersStatus.value ? providersStatus.value.anyReady : claude.value?.state === 'ok'
  )

  function providerState(id: AgentProviderId): ProviderCheckState | undefined {
    if (providersStatus.value) return providersStatus.value.providers.find((entry) => entry.id === id)?.state
    if (id !== DEFAULT_PROVIDER_ID || !claude.value) return undefined
    if (claude.value.state === 'ok') return 'ready'
    return claude.value.state === 'checking' ? 'checking' : 'unavailable'
  }

  const claudeUnavailable = computed(() => problem.value !== undefined)
  /** Die Prüfung läuft gerade, die erste oder eine erneute. */
  const checking = computed(() => claude.value?.state === 'checking' || rechecking.value)
  /** Noch nicht bereit, ohne dass schon ein Problem bekannt ist: Die Prüfung läuft oder hat noch nichts gesagt. */
  const claudePending = computed(
    () => !claudeUnavailable.value && (checking.value || (following.value && claude.value === undefined))
  )
  /**
   * Warum gerade keine Session starten kann, als Schlüssel der Texte unter
   * `environment.background`; `undefined`, wenn sie kann. Jeder Einstieg in eine
   * neue Session und „Fortsetzen“ sind dann aus und sagen das im Tooltip.
   */
  const sessionBlock = computed<'claudePending' | 'claudeUnavailable' | undefined>(() => {
    if (anyProviderReady.value) return undefined
    return claudeUnavailable.value ? 'claudeUnavailable' : claudePending.value ? 'claudePending' : undefined
  })
  /** Der Satz zu `sessionBlock`, für Tooltips. */
  const sessionBlockText = computed(() =>
    sessionBlock.value ? startText().environment.background[sessionBlock.value] : undefined
  )
  /** Was gerade noch läuft, als Schlüssel der Texte. Leer: Der Statusbereich verschwindet. */
  const running = computed<BackgroundLabel[]>(() => [
    ...(checking.value ? (['claude'] as const) : []),
    ...(Object.keys(tasks.value) as BackgroundTask[]).filter((task) => (tasks.value[task] ?? 0) > 0)
  ])

  function apply(next: ClaudeStatus | undefined): void {
    if (!next) return
    const hadProblem = problem.value !== undefined
    claude.value = next
    if (next.state === 'failed') {
      problem.value = { missing: next.missing, fix: next.fix, details: next.details }
      // Das Scheitern einmal ansagen, nicht jede erneute Prüfung (ruhig statt aufdringlich).
      if (!hadProblem) announce(startText().environment.background.claudeFailed)
    } else if (next.state === 'ok') {
      problem.value = undefined
      troubleshooting.value = false
      if (hadProblem) announce(startText().environment.background.claudeReady)
    }
  }

  function applyProviders(next: ProvidersCheckStatus | undefined): void {
    if (!next) return
    providersStatus.value = next
  }

  /**
   * Der eine Hinweis beim Start (mcp-server/03, Q20): „Mit der App starten“ traf auf einen belegten Port. Der
   * Hauptprozess gibt ihn nur dem ersten Fenster, das fragt; ruhig, als Hinweis in der App, ohne Ton.
   */
  async function askStartupHint(): Promise<void> {
    const hint = await api.mcpEndpoint.startupHint()
    if (!hint) return
    const t = startText().mcpServer
    receiveNotice({ message: t.startupPortInUse(hint.port), detail: t.startupPortInUseDetail, calm: true })
  }

  /** Einmal je Fenster: Stand holen und Änderungen folgen. */
  const follow = followOnce(() => {
    askStartupHint().catch((error: unknown) => reportError('Hinweis des MCP-Endpunkts beim Start', error))
    return [
      followValue(api.app.onClaudeStatusChanged, api.app.claudeStatus, apply, {
        onError: (error) => reportError('Stand der Prüfung von Claude Code', error)
      }),
      followValue(api.app.onProvidersStatusChanged, api.app.providersStatus, applyProviders, {
        onError: (error) => reportError('Stand der Anbieterprüfung', error)
      })
    ]
  }, following)

  async function recheck(): Promise<void> {
    if (rechecking.value) return
    rechecking.value = true
    try {
      const [status, nextProviders] = await Promise.all([api.app.recheckClaude(), api.app.recheckProviders()])
      apply(status)
      applyProviders(nextProviders)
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
    if (anyProviderReady.value) return true
    if (claudeUnavailable.value) {
      troubleshooting.value = true
      return false
    }
    if (claudePending.value) {
      announce(startText().environment.background.claudePending)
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
    providersStatus,
    providers,
    anyProviderReady,
    providerState,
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
