/**
 * Rückmeldung im App-Rahmen (agent-driven-interactions/18): Markierungen mit Kommentar, die Live-Freigabe einzelner
 * Felder und das Einfrieren einer Custom-Seite zum Markieren. Alles nur aus dem Fenster, das die Frage zeigt, und für
 * die Fassung, die es zeigt (`shownTo`); so gehört jede Markierung und jede Freigabe zur gesehenen Fassung.
 *
 * - Eine Markierung ergibt erst mit „Feedback senden“ das Ereignis `feedback` mit dem Anker als Text
 *   (`annotations.ts`). Die Seite hilft dabei nicht: Den Ort wählt der Nutzer im Rahmen, auf einer Custom-Seite auf
 *   ihrem eingefrorenen Bild.
 * - Eine Live-Freigabe nimmt nur Felder an, die `liveFieldsOf` für die Frage zulässt; ein Quiz und jede Seite ohne
 *   solche Felder ist `unsupported`. Eine leere Liste widerruft sofort.
 * - Einfrieren nimmt ein Bild des Gastes dieses Fensters und verbirgt ihn, damit der Rahmen darüber markieren kann;
 *   Auftauen zeigt ihn wieder. Die Seite bekommt dabei keine Eingabe.
 */
import type { Refused } from '../../shared/file-problem'
import type { BrowserReason, ViewportSize } from '../../shared/browser'
import {
  anchorText,
  annotationProblem,
  annotationsOf,
  type Annotation,
  type AnnotationAnchor
} from '../../shared/interactions/annotations'
import { annotationLimit } from '../../shared/interactions/annotation-limit'
import { frameItemOf, type LocalDraft } from '../../shared/interactions/frame'
import type { InteractionEventId, InteractionId } from '../../shared/interactions/ids'
import { finalReason, type Interaction } from '../../shared/interactions/interaction'
import { liveFieldsOf } from '../../shared/interactions/live-fields'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import type { StoredController } from '../interaction-mcp'
import type { BrowserHost } from '../ports/browser-host'
import type { LiveGrants } from './live-grants'

export type { LiveGrants }

/** Die Schritte des Rahmens, die die Rückmeldung braucht (`frame.ts`). */
interface FrameSteps<Owner, Item> {
  claimBlock(owner: Owner, id: InteractionId): void
  shownTo(owner: Owner, id: InteractionId, version: number): Interaction | Refusal
  itemAfter(owner: Owner, id: InteractionId): Item | Refusal
  changed(environmentId: string): void
}

interface Parts<Owner extends { id: string }> {
  controller: Pick<StoredController, 'submit' | 'onChange'>
  live?: LiveGrants | undefined
  host?: Pick<BrowserHost, 'freeze' | 'hide' | 'thaw'> | undefined
  now: () => number
  /** Der lokale Entwurf der Frage; nur aus ihm liest eine Live-Freigabe. */
  draftOf(interaction: Interaction): LocalDraft | undefined
  /** Die aktiven Gäste des Rahmens mit dem Fenster, dem sie gehören. */
  guests: ReadonlyMap<InteractionId, { instance: string; owner: Owner }>
}

/** Eine Markierung im Rahmen, mit der Fassung, die der Nutzer sah. */
interface FrameAnnotation {
  version: number
  eventId: InteractionEventId
  anchor: AnnotationAnchor
  comment: string
}

/** Das eingefrorene Bild des Gastes mit der Größe des sichtbaren Ausschnitts, in CSS-Pixeln. */
interface FrozenGuest {
  jpeg: Uint8Array
  viewport: ViewportSize
}

/**
 * Die Rückmeldung eines Rahmens: Teile der Frage für das Fenster (`partOf`), die Aktionen (`routes`) und das Ende.
 * Eine neue Fassung oder das Ende der Frage beendet ihre Live-Freigabe (`settle`).
 */
export function createFrameFeedback<Owner extends { id: string }>(parts: Parts<Owner>) {
  const { controller, live, host, now, guests } = parts
  const source = live?.attach(parts.draftOf)
  const stopChanges = controller.onChange((interaction) => live?.settle(interaction))

  /** Die Instanz des Gastes dieses Fensters; fehlt ohne Gast. */
  function guestOf(owner: Owner, id: InteractionId): string | undefined {
    const guest = guests.get(id)
    return guest?.owner.id === owner.id ? guest.instance : undefined
  }

  /** Markierungen jeder Fassung und die freigegebenen Felder der gezeigten. */
  function partOf(interaction: Interaction): { annotations?: Annotation[]; live?: string[] } {
    const annotations = annotationsOf(interaction)
    const fields = live?.fieldsOf(interaction)
    return { ...(annotations.length > 0 && { annotations }), ...(fields && { live: fields }) }
  }

  const routes = <Item>(frame: FrameSteps<Owner, Item>) => {
    /** Eine Markierung mit Kommentar: das Ereignis `feedback`; dieselbe `eventId` noch einmal sendet nichts Neues. */
    function annotate(owner: Owner, id: InteractionId, input: FrameAnnotation): Item | Refusal {
      frame.claimBlock(owner, id)
      const interaction = frame.shownTo(owner, id, input.version)
      if ('reason' in interaction) return interaction
      const problem = annotationLimit(interaction, input.eventId) ?? annotationProblem(interaction, input.anchor)
      if (problem) return problem
      const payload = { anchor: anchorText(input.anchor), comment: input.comment }
      const sent = controller.submit(id, { eventId: input.eventId, version: input.version, kind: 'feedback', payload })
      return 'reason' in sent ? sent : frame.itemAfter(owner, id)
    }

    /** Setzt die freigegebenen Felder der gezeigten Fassung; eine leere Liste beendet die Übertragung. */
    function release(owner: Owner, id: InteractionId, input: { version: number; fields: string[] }): Item | Refusal {
      frame.claimBlock(owner, id)
      const interaction = frame.shownTo(owner, id, input.version)
      if ('reason' in interaction) return interaction
      if (!live) return refuse('unavailable')
      if (input.fields.length > 0) {
        const final = finalReason(interaction, now())
        if (final) return final
        const item = frameItemOf(interaction)
        const allowed = item ? liveFieldsOf(item) : []
        if (allowed.length === 0) return refuse('unsupported', '/fields')
        const unknown = input.fields.findIndex((field) => !allowed.includes(field))
        if (unknown >= 0) return refuse('invalid_input', `/fields/${unknown}`)
      }
      live.release(interaction, input.fields)
      frame.changed(interaction.owner.environmentId)
      return frame.itemAfter(owner, id)
    }

    /** Friert den Gast dieses Fensters ein und verbirgt ihn; der Rahmen zeigt das Bild zum Markieren. */
    async function freezeGuest(
      owner: Owner,
      id: InteractionId
    ): Promise<FrozenGuest | Refusal | Refused<BrowserReason>> {
      const instance = guestOf(owner, id)
      if (!instance || !host) return refuse('unavailable')
      const frozen = await host.freeze(instance)
      if ('reason' in frozen) return frozen
      host.hide(instance, frozen.frozenId)
      return { jpeg: frozen.jpeg, viewport: frozen.viewport }
    }

    /** Zeigt den Gast dieses Fensters wieder. */
    function thawGuest(owner: Owner, id: InteractionId): void {
      const instance = guestOf(owner, id)
      if (instance) host?.thaw(instance)
    }

    return { annotate, release, freezeGuest, thawGuest }
  }

  return {
    partOf,
    routes,
    dispose(): void {
      stopChanges()
      source?.dispose()
    }
  }
}
