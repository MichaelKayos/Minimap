import { ref } from 'vue'
import type { TicketImage } from '../../../shared/workflow/model'
import { errorText } from '../errors/readable-error'
import type { useWorkflowBoardStore } from '../stores/workflow-board'
import type { useWorkflowWritesStore } from '../stores/workflow-writes'
import { createProblem, createTicketRequest, ticketStart, type TicketFields } from '../workflow/new-ticket-form'
import type { TemplateChoice } from '../workflow/template-picker'
import { createBusy } from './use-busy'
import { useMessages } from './use-i18n'

type TicketStart = Parameters<ReturnType<typeof useWorkflowBoardStore>['openCreated']>[2]

/** Was „Anlegen“ schreibt und öffnet; der Dialog reicht Stores und `emit` herein. */
export interface TicketCreateServices {
  write: ReturnType<typeof useWorkflowWritesStore>['writeTicket']
  /** Merkt sich den Haken „Session starten“ für den nächsten Dialog (`rememberSessionChoice`). */
  remember: () => void
  close: () => void
  openCreated: ReturnType<typeof useWorkflowBoardStore>['openCreated']
}

interface TicketCreateInputs {
  /** „Neuer Bug“ statt „Neues Ticket“. */
  bug: boolean
  entry: 'new-bug' | 'new-ticket'
  /** Die ID des Features im Board. */
  feature: () => string | undefined
  fields: () => TicketFields
  images: () => readonly { image: TicketImage }[]
  /** Titel und, beim Bug, was passiert, stehen da. */
  ready: () => boolean
  /** Mit dem Haken „Session starten“. */
  startNow: () => boolean
  /** Der Hinweis im neuen Ticket. */
  created: (path: string) => string
  /** Die Vorlage für die Session (`useCreateStart().choiceOf`). */
  choiceOf: (picked?: TemplateChoice) => TemplateChoice | undefined
}

/**
 * „Anlegen“ im Dialog „Neues Ticket“ und „Neuer Bug“ (infrastructure/27). `picked` kommt aus der
 * Auswahl der Vorlage; ohne sie startet (mit Haken) die Standard-Vorlage. Ein unveränderter Text
 * wird erst mit dem wirklichen Ticket gefüllt, ein geänderter gilt wörtlich. Scheitert es, steht
 * der Grund im Dialog (`problem`).
 */
export function useTicketCreate(inputs: TicketCreateInputs, services: TicketCreateServices) {
  const t = useMessages()
  const problem = ref<string>()
  const { busy, run } = createBusy(() => !inputs.feature() || !inputs.ready())

  async function write(choice: TemplateChoice | undefined): Promise<void> {
    const feature = inputs.feature()
    if (!feature) return
    problem.value = undefined
    services.remember()
    // Die Bytes stammen aus `File.arrayBuffer()`, also aus einem gewöhnlichen ArrayBuffer.
    const pictures = inputs.images().map(({ image }) => ({
      type: image.type,
      data: image.data as Uint8Array<ArrayBuffer>
    }))
    const result = await services.write(createTicketRequest(feature, inputs.fields(), inputs.bug, pictures))
    if (result.kind !== 'created') {
      problem.value = createProblem(result, t.value.workflow)
      return
    }
    services.close()
    // Der Hinweis steht im Ticket, nicht in der Ecke: Dort läge er über „Session starten“.
    // Mit Haken startet gleich eine Session am neuen Ticket und kommt ins Vollbild (workflow-board/53).
    const start: TicketStart = ticketStart(inputs.startNow(), inputs.entry, choice)
    services.openCreated(result.path, inputs.created(result.path), start)
  }

  async function create(picked?: TemplateChoice): Promise<void> {
    const choice = inputs.choiceOf(picked)
    await run(() =>
      write(choice).catch((error: unknown) => {
        problem.value = t.value.workflow.ticket.writeFailed(errorText(error))
      })
    )
  }

  return { busy, problem, create }
}
