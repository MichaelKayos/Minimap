/**
 * Übergabe einer Entscheidung an einen Agenten der Agent Inbox (agent-driven-interactions/21, Q29, Q36, Q92): Die
 * Inbox nennt die wählbaren Empfänger mit Principal und Session; die Oberfläche schickt nur den Agenten, nie eine
 * Session. Die Vorschau liest nur. Die Bestätigung gilt für die Revision der Vorschau: erst ordnet der Controller die
 * Seite neu zu (gespeichert, der bisherige Empfänger ist danach `unauthorized`), dann enden die Freigaben, die an der
 * Fassung hängen (Live), und zuletzt stellt die Inbox die Nachricht `handoff` zu. Dateikopien und Netz hängen an der
 * Session und gelten für den neuen Empfänger ohnehin nicht. Scheitert die Nachricht, bleibt die Übergabe; das Wort
 * `failed` sagt es. Der Controller startet nie einen Lauf; ob die Inbox einen startet, entscheidet ihre Zustellung.
 */
import { createHash } from 'node:crypto'
import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import { frameQuestionOf } from '../../shared/interactions/frame-question'
import { ownsNow, type HandoverTarget } from '../../shared/interactions/handover'
import { handoverNotice, type HandoffHeadings, type NoticeWords } from '../../shared/interactions/handover-notice'
import {
  handoverPreview,
  type HandoverPreview,
  type HandoverRecipient,
  type ReleasedGrant
} from '../../shared/interactions/handover-preview'
import type { InteractionId } from '../../shared/interactions/ids'
import type { Interaction } from '../../shared/interactions/interaction'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import type { HandoverInbox } from '../ports/handover-inbox'
import type { InteractionAnswer } from '../ports/interaction-controller'

interface HandoverParts {
  controller: {
    reassign(id: InteractionId, target: HandoverTarget, carry: boolean, expected?: number): InteractionAnswer
  }
  /** Der Port der Inbox, bei jeder Frage neu: Abgeschaltet fehlt er. */
  inbox(): HandoverInbox | undefined
  /** Die Freigaben, die für diese Seite gerade gelten. */
  released(interaction: Interaction): Promise<readonly ReleasedGrant[]>
  /** Beendet die Freigaben, die nicht an der Session hängen. */
  release(interaction: Interaction): void
  words(): { notice: NoticeWords; headings: HandoffHeadings }
}

interface HandoverChoice {
  agent: string
  carry: boolean
  expected: number
}

interface HandoverDone {
  recipient: HandoverRecipient
  notice: 'sent' | 'failed'
}

type Found = { inbox: HandoverInbox; recipient: HandoverRecipient } | Refusal<'unavailable' | 'invalid_input'>

/** Ein Schlüssel in der Form der Inbox (UUID v4), gleich für dieselbe Übergabe derselben Seite. */
function keyOf(interaction: Interaction, recipient: HandoverRecipient): string {
  const hex = createHash('sha256')
    .update(JSON.stringify([interaction.id, interaction.revision, recipient.agent, recipient.sessionId]))
    .digest('hex')
  const variant = ((Number.parseInt(hex[16] ?? '0', 16) & 0x3) | 0x8).toString(16)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

/** Die Umgebung einer gespeicherten Frage, wie der Controller sie führt (wie `document-adoption.ts`). */
const rootSchema = v.pipe(v.string(), v.nonEmpty(), v.brand('AbsolutePath'))
const environmentOf = (interaction: Interaction): AbsolutePath | undefined => {
  const read = v.safeParse(rootSchema, interaction.owner.environmentId)
  return read.success ? read.output : undefined
}

const nameOf = (interaction: Interaction): string =>
  interaction.title ?? frameQuestionOf(interaction)?.question.text ?? interaction.id

export function createInteractionHandover(parts: HandoverParts) {
  async function listed(inbox: HandoverInbox, interaction: Interaction): Promise<HandoverRecipient[]> {
    const environment = environmentOf(interaction)
    const all = environment ? await inbox.recipients(environment).catch(() => []) : []
    return all.filter((recipient) => !ownsNow(interaction, recipient))
  }

  async function find(interaction: Interaction, agent: string): Promise<Found> {
    const inbox = parts.inbox()
    if (!inbox) return refuse('unavailable')
    const recipient = (await listed(inbox, interaction)).find((item) => item.agent === agent)
    return recipient ? { inbox, recipient } : refuse('invalid_input', '/agent')
  }

  return {
    /** Die wählbaren Empfänger: Agenten der Inbox ohne den jetzigen Besitzer. */
    async recipients(interaction: Interaction): Promise<HandoverRecipient[] | Refusal<'unavailable'>> {
      const inbox = parts.inbox()
      return inbox ? listed(inbox, interaction) : refuse('unavailable')
    },

    /** Was die Übergabe an `agent` täte; ändert nichts. */
    async preview(interaction: Interaction, agent: string): Promise<HandoverPreview | Refusal> {
      const found = await find(interaction, agent)
      if ('reason' in found) return found
      return handoverPreview(interaction, found.recipient, await parts.released(interaction))
    },

    /** Übergibt nach Bestätigung; der Empfänger kommt wieder aus der Inbox, nie aus der Oberfläche. */
    async confirm(interaction: Interaction, choice: HandoverChoice): Promise<HandoverDone | Refusal> {
      const found = await find(interaction, choice.agent)
      if ('reason' in found) return found
      const { inbox, recipient } = found
      const carried = interaction.events.length - interaction.acknowledged
      const handed = parts.controller.reassign(interaction.id, recipient, choice.carry, choice.expected)
      if ('reason' in handed) return handed
      parts.release(interaction)
      const { notice: words, headings } = parts.words()
      const from = `${interaction.owner.principal} ${interaction.owner.sessionId}`
      const text = handoverNotice(interaction, { name: nameOf(interaction), from, carried }, words, headings)
      const notice = { agent: recipient.agent, ...text, idempotencyKey: keyOf(interaction, recipient) }
      const environment = environmentOf(interaction)
      const sent = environment ? await inbox.deliver(environment, notice).catch(() => false) : false
      return { recipient, notice: sent ? 'sent' : 'failed' }
    }
  }
}

export type InteractionHandover = ReturnType<typeof createInteractionHandover>
