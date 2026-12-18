import { ref } from 'vue'
import type { AgentProviderId } from '../../../shared/agent-provider'
import type { SetupResult } from '../../../shared/setup/model'
import type { api } from '../app/api'
import { errorText } from '../errors/readable-error'
import { requestFailed, shouldStartSession, type runInput } from '../setup/setup-state'
import type { useWorkflowBoardStore } from '../stores/workflow-board'
import { createBusy } from './use-busy'
import { useMessages } from './use-i18n'

/** Was „Einrichten“ schreibt, meldet und startet; der Dialog reicht Stores und `emit` herein. */
interface SetupRunServices {
  run: (input: ReturnType<typeof runInput>) => ReturnType<typeof api.setup.run>
  close: () => void
  notice: (text: string) => void
  startSession: ReturnType<typeof useWorkflowBoardStore>['startSetupSession']
}

interface SetupRunInputs {
  /** Plan geprüft, nichts läuft, noch nicht eingerichtet (`canSubmit`). */
  canSubmit: () => boolean
  /** Ticket-Ordner und Sprache für den Hauptprozess (`runInput`). */
  request: () => ReturnType<typeof runInput>
  /** Plant nach einem Fehler neu, damit die Liste zeigt, was schon da ist. */
  reload: () => Promise<void>
  /** Haken „Einrichtungs-Session starten“ gesetzt und der gewählte Anbieter bereit. */
  startWanted: () => boolean
  providerId: () => AgentProviderId
}

/**
 * „Einrichten“ im Dialog „Projekt einrichten“ (setup-onboarding/01, 02; aus SetupDialog.vue
 * gezogen, infrastructure/27): schreibt, zeigt nach einem Fehler den neuen Stand und startet auf Wunsch
 * die Einrichtungs-Session am Ticket „Einrichtung prüfen“. Dann schließt der Dialog; was angelegt
 * wurde, sagt eine Meldung im Fenster.
 */
export function useSetupRun(inputs: SetupRunInputs, services: SetupRunServices) {
  const t = useMessages()
  const result = ref<SetupResult>()
  const { busy, run } = createBusy(() => !inputs.canSubmit())

  async function startSetupSession(done: Extract<SetupResult, { kind: 'done' }>): Promise<void> {
    services.close()
    services.notice(t.value.setup.dialog.done(done.created.length))
    try {
      await services.startSession({
        prompt: done.initPrompt,
        name: t.value.setup.dialog.sessionName,
        ticket: done.ticket,
        providerId: inputs.providerId()
      })
    } catch (error) {
      services.notice(t.value.setup.dialog.sessionFailed(errorText(error)))
    }
  }

  async function submit(): Promise<void> {
    const started = await run(async () => {
      result.value = await services.run(inputs.request()).catch(requestFailed)
      return true
    })
    if (!started) return
    if (result.value?.kind === 'failed') await inputs.reload()
    if (shouldStartSession(result.value, inputs.startWanted())) await startSetupSession(result.value)
  }

  return { busy, result, submit }
}
