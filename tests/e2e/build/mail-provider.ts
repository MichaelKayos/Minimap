import type { SessionId } from '../../../src/shared/brands'
import type { NativeStart } from '../../../src/shared/sessions/native-provider'
import type { MailToolHandler } from '../../../src/main/ports/native-agent-provider'
import type { AppParts } from '../../../src/main/app/app-parts'
import { fakeNativeProvider } from '../../fakes/native-agent-provider'

/** Nur im isolierten Profil für Job 09. Der Prüfer wartet bis zum Ende der ersten Teilaufgabe. */
export const mailProvider: AppParts['native']['codex'] = () => {
  let handler: MailToolHandler | undefined
  let waiting: { id: SessionId; finish: (text: string) => void } | undefined
  async function delegate({ sessionId, runId }: NativeStart) {
    if (!handler || !waiting) return 'Werkzeug oder Empfänger fehlt'
    for (let i = 1; i <= 6; i++) {
      const result = await handler({
        sessionId,
        runId,
        callId: 'delegation-' + i,
        action: {
          kind: 'send',
          text: 'Rückfrage ' + i,
          targets: [{ kind: 'session', sessionId: waiting.id }]
        }
      })
      if ('reason' in result) return 'Versuch ' + i + ': ' + result.reason
    }
    return 'Alle Aufträge angenommen'
  }
  const provider = fakeNativeProvider('complete', 'codex', (input, finish) => {
    if (input.prompt === 'Migration läuft') {
      waiting = { id: input.sessionId, finish }
    } else if (input.prompt === 'Budget prüfen') {
      void delegate(input).then(finish)
    } else if (input.prompt.includes('Rollback bestätigt') && input.prompt.includes('Checkout getestet')) {
      finish('Beide Freigaben liegen vor')
    } else if (input.prompt.includes('Release prüfen') && !input.prompt.includes('"replies"')) {
      finish(input.sessionId === waiting?.id ? 'Rollback bestätigt' : 'Checkout getestet')
    } else if (input.prompt.endsWith('Prüfung abschließen')) {
      waiting?.finish('Migration abgeschlossen')
      finish('Prüfung abgeschlossen')
    } else finish('Freigabe nach Prüfung')
  })
  return {
    ...provider,
    // Mit `MINIMAP_E2E_INTERACTIONS=1` (Job 03 Use Case 12) nennt der Ersatz die Interaktionsseiten am Server `minimap`
    // und nimmt Dateiverweise an: Erst dann öffnet das Plus seine Auswahl mit „Interaktiv darstellen …“. Einen Server
    // bindet er nicht; die Bitte kommt als gewöhnliche Nachricht an. Job 09 bleibt ohne beides.
    async capabilities(...args) {
      const read = await provider.capabilities(...args)
      if ('value' in read && process.env['MINIMAP_E2E_INTERACTIONS'] === '1') {
        read.value.features.interactions = 'unconfirmed'
        read.value.features.references = 'confirmed'
      }
      // Mit `MINIMAP_E2E_APPROVAL=1` (Job 12 Use Case 13) kann der Chat auch „Mit Dateifreigabe“.
      if ('value' in read && process.env['MINIMAP_E2E_APPROVAL'] === '1') {
        read.value.profiles = ['read-only', 'approval']
        read.value.features['file-approval'] = 'confirmed'
        read.value.features['command-approval'] = 'unsupported'
      }
      return read
    },
    supportsMail: () => true,
    bindMail(fn) {
      handler = fn
      return {
        dispose: () => {
          handler = undefined
        }
      }
    },
    dispose() {
      waiting = undefined
      handler = undefined
    }
  }
}
