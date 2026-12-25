/**
 * Der Autopilot des Fensters (always-on-agents/08): der Stand des Wächters
 * mit den letzten Läufen (`autopilot.state`, `autopilot.changed`), die
 * gespeicherte Konfiguration und was Knopf, Dialog „Autopilot“ und der
 * Abschnitt Autopilot der Einstellungen ändern. „Einschalten“, „Ausschalten“
 * und „Fortsetzen“ wirken sofort (Q39), dabei liest der Store die gespeicherte
 * Konfiguration neu und ändert nur den Schalter; `apply` speichert die
 * Einstellungen des Abschnitts mit dem gespeicherten Schalter (app-rahmen/89). „Erneut starten“ startet genau ein Ticket (Q36). Der
 * Dialog meldet, ob er offen ist: Dann liest der Wächter auch ausgeschaltet (Q47).
 */
import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { PrOptionRequest } from '../../../shared/autopilot/pr-options'
import type { PrBatch } from '../../../shared/autopilot/pull-request'
import type { AutopilotConfig } from '../../../shared/autopilot/config'
import type { AutopilotView } from '../../../shared/autopilot/runs'
import type { RetryOutcome } from '../../../shared/autopilot/retry'
import { followValue } from '../../../shared/contract/follow-value'
import { api } from '../app/api'
import { appliedConfig, type AutopilotDraft } from '../autopilot/autopilot-settings'
import { refusalWord, type RefusalWord } from '../autopilot/autopilot-view'
import { followOnce } from '../composables/use-followers'
import { readableError, type ReadableError } from '../errors/readable-error'
import { reportError } from '../errors/report-error'

/** Wie eine Änderung endete: gespeichert oder mit dem Fehler für Dialog und Abschnitt. */
export type AutopilotOutcome = { ok: true } | { ok: false; failure: ReadableError }

const OK: AutopilotOutcome = { ok: true }

/** Führt eine Änderung aus; was sie wirft, wird zum Ergebnis. */
async function outcomeOf(change: () => Promise<void>): Promise<AutopilotOutcome> {
  try {
    await change()
    return OK
  } catch (error) {
    return { ok: false, failure: readableError(error) }
  }
}

export const useAutopilotStore = defineStore('autopilot', () => {
  /** Der Stand des Wächters; `undefined`, bis die erste Antwort kommt. */
  const view = shallowRef<AutopilotView>()
  /** Die gespeicherte Konfiguration, wie der Dialog sie zuletzt las oder schrieb. */
  const config = shallowRef<AutopilotConfig>()
  /** Die Tickets, deren „Erneut starten“ gerade läuft: Ihr Knopf zeigt „Startet …“. */
  const retrying = ref<readonly string[]>([])
  /** Je Ticket, warum sein letztes „Erneut starten“ keinen Start versuchte. */
  const refused = shallowRef<Readonly<Record<string, RefusalWord>>>({})

  const follow = followOnce(() => [
    followValue(api.autopilot.onChanged, api.autopilot.state, (next) => (view.value = next), {
      onError: (error) => reportError('Autopilot lesen', error)
    })
  ])

  /** Liest die gespeicherte Konfiguration, etwa beim Öffnen des Dialogs. */
  async function loadConfig(): Promise<AutopilotConfig | undefined> {
    try {
      config.value = await api.autopilot.config()
    } catch (error) {
      reportError('Autopilot-Einstellungen lesen', error)
    }
    return config.value
  }

  /** Liest neu, ändert, speichert: Nie gilt ein veralteter Stand aus einem anderen Fenster. */
  async function save(change: (saved: AutopilotConfig) => AutopilotConfig): Promise<void> {
    const next = change(await api.autopilot.config())
    await api.autopilot.saveConfig(next)
    config.value = next
  }

  /** „Einschalten“ und „Ausschalten“, sofort (Q39). Einschalten setzt auch fort, was auf den Nutzer wartet: „angehalten“ und ein Limit ohne Zeitpunkt. */
  function switchTo(on: boolean): Promise<AutopilotOutcome> {
    return outcomeOf(async () => {
      await save((saved) => ({ ...saved, on }))
      const { paused, limit } = view.value ?? {}
      if (on && (paused || (limit && limit.until === undefined))) await api.autopilot.resume()
    })
  }

  /** „Fortsetzen“: hebt „angehalten“ (Q14) und das Warten auf ein Limit ohne Zeitpunkt auf. */
  function resume(): Promise<AutopilotOutcome> {
    return outcomeOf(() => api.autopilot.resume())
  }

  /** Die Einstellungen des Abschnitts (app-rahmen/89): Der Schalter bleibt, wie er gespeichert ist. */
  function apply(draft: AutopilotDraft): Promise<AutopilotOutcome> {
    return outcomeOf(() => save((saved) => appliedConfig(draft, saved)))
  }

  /** Der Dialog ist auf oder zu (Q47): Solange er offen ist, liest der Wächter auch ausgeschaltet. */
  function dialogOpen(open: boolean): void {
    api.autopilot.dialog({ open })
  }

  const isRetrying = (ticket: string): boolean => retrying.value.includes(ticket)

  const refusalOf = (ticket: string): RefusalWord | undefined => refused.value[ticket]

  /**
   * „Erneut starten“ (Q36): sofort, auch bei „aus“, „angehalten“ oder vollen
   * Plätzen. Wie ein Start endete, steht danach im Stand: das Ticket in Arbeit
   * oder mit neuer Zeit unter „Hängengeblieben“. Wurde keiner versucht
   * (`refusalWord`), merkt sich der Store das Wort bis zum nächsten Versuch.
   * `undefined`: schon unterwegs oder der Aufruf scheiterte.
   */
  async function retry(ticket: string): Promise<RetryOutcome | undefined> {
    if (isRetrying(ticket)) return undefined
    retrying.value = [...retrying.value, ticket]
    const { [ticket]: _old, ...others } = refused.value
    refused.value = others
    try {
      const outcome = await api.autopilot.retry({ ticket })
      const refusal = refusalWord(outcome)
      if (refusal) refused.value = { ...refused.value, [ticket]: refusal }
      return outcome
    } catch (error) {
      reportError('Autopilot: erneut starten', error)
      return undefined
    } finally {
      retrying.value = retrying.value.filter((one) => one !== ticket)
    }
  }

  const previewPullRequest = (id: string) => api.autopilot.prPreview({ id })
  const startPullRequest = (batch: PrBatch) => api.autopilot.prStart(batch)
  return {
    prOptions: (id: string) => api.autopilot.prOptions({ id }),
    savePrOptions: (input: PrOptionRequest) => api.autopilot.savePrOptions(input),
    previewPullRequest,
    startPullRequest,
    view,
    config,
    follow,
    loadConfig,
    switchTo,
    resume,
    apply,
    retry,
    dialogOpen,
    isRetrying,
    refusalOf
  }
})
