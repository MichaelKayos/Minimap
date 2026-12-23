/**
 * Werkzeuge für Arbeitsstände im laufenden Auftrag (M15, Ticket 66; D18, D19, D28, D29, ADR 0029).
 * Anbieterneutral: Ein qualifizierter Adapter (später auch MCP, Ticket 69) meldet nur Ordner, Session
 * und Kennung des Aufrufs und reicht die Eingabe des Agenten durch. Wer der Agent ist, bestimmt die
 * Bindung der Session im Hauptprozess (`recipientOf`), nie der Aufruf. Jede Operation geht über die
 * vorhandenen Einstiege des Dienstes (`as(…)`, `loadSource`) und damit durch die zentrale Prüfung;
 * hier wird nichts ein zweites Mal geprüft.
 *
 * Nach einem Beitrag erfahren offene Fenster die neue Revision und neue Vorschläge, wie nach einer
 * Änderung im Editor. Ohne bestätigte Fähigkeit des Adapters gibt es keine Werkzeuge: Der Textweg bleibt.
 */
import { createHash } from 'node:crypto'
import * as v from 'valibot'
import { workContexts as entries } from '../../shared/contract/work-contexts'
import type { Recipient } from '../../shared/work-contexts/access'
import {
  agentCallSchema,
  inSections,
  progressChanges,
  toolOffer,
  type AgentCall,
  type AgentTools,
  type ToolCaller,
  type ToolChannel,
  type ToolReply
} from '../../shared/work-contexts/agent-tools'
import type { WorkContextAccess } from '../../shared/work-contexts/model'
import type { ContributionOutcome } from '../../shared/work-contexts/suggestions'
import type { EventEntry, ValueOf } from '../../shared/contract/define'
import { recipientOf, type Identity } from './sessions'
import type { WorkContexts } from './work-contexts'

/** Wie `Broadcast` aus `page/publish`, ohne den Ordner `page` zu importieren (Zonen in `.fallowrc.main.jsonc`). */
type Broadcast = <E extends EventEntry<unknown>>(entry: E, value: ValueOf<E>) => void

interface AgentToolParts {
  contexts: Pick<WorkContexts, 'as' | 'loadSource'>
  /** Die bestätigte Bindung der Session in diesem Ordner (`sessionBinding`), sonst keine. */
  bindingOf(environment: string, sessionId: string): Identity | undefined
  /** Was der Adapter dieser Session technisch trägt (`toolChannel`). */
  channel(caller: ToolCaller): Promise<ToolChannel>
  /** Meldet offenen Fenstern Änderungen; fehlt er, meldet niemand etwas. */
  broadcast?: Broadcast | undefined
}

/** Eine stabile UUID aus Text: Derselbe Aufruf ergibt denselben Vorgang und dieselben neuen Einträge. */
function stableId(...parts: string[]): string {
  const hex = createHash('sha256').update(parts.join('\0')).digest('hex')
  const variant = ((parseInt(hex[16]!, 16) & 0x3) | 0x8).toString(16)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

type Read = Extract<AgentCall, { op: 'read' | 'load' }>

export function createAgentTools(parts: AgentToolParts): AgentTools {
  const { contexts } = parts
  /** Der Empfänger aus der Bindung; ohne Bindung eine ungeklärte Identität, die die Prüfung abweist. */
  function recipient(caller: ToolCaller): Recipient {
    const bound = parts.bindingOf(caller.environment, caller.sessionId)
    return bound ? recipientOf(bound) : { kind: 'unclear', cause: 'unknown-session' }
  }
  /** Nach einem Beitrag: neue Revision und neue Vorschläge an alle offenen Fenster. */
  function announce(id: string, reply: WorkContextAccess<ContributionOutcome>) {
    if (!('value' in reply) || !parts.broadcast) return reply
    if (reply.value.applied) parts.broadcast(entries.changed, { id, revision: reply.value.revision })
    if (reply.value.suggestions.length) parts.broadcast(entries.suggestionsChanged, { id, at: Date.now() })
    return reply
  }
  /**
   * Lesen und gezielt Nachladen: zuerst als Quelle der Session (feste Fassung, bestätigte Abschnitte,
   * auch aus einem anderen Projekt), sonst im Projekt der Session. Ein Schreibziel ist nie zugleich Quelle.
   */
  async function read(caller: ToolCaller, who: Recipient, input: Read) {
    const revision = input.op === 'load' ? input.revision : undefined
    if (who.kind === 'agent') {
      const source = await contexts.loadSource(caller.environment, who, input.id, revision)
      if (!('reason' in source) || source.reason !== 'not-found') return filtered(source, input.sections)
    }
    const view = contexts.as(who)
    if (revision === undefined) return filtered(await view.read(caller.environment, input.id), input.sections)
    return filtered(await view.revision(caller.environment, input.id, revision), input.sections)
  }
  async function progress(caller: ToolCaller, who: Recipient, input: Extract<AgentCall, { op: 'progress' }>) {
    const view = contexts.as(who)
    const current = await view.read(caller.environment, input.id)
    if (!('value' in current)) return current
    const operationId = stableId(caller.sessionId, caller.call)
    const changes = progressChanges(
      input,
      current.value.entries,
      (index) => stableId(operationId, String(index)),
      (task) => stableId(input.id, 'done', task)
    )
    if (!changes) return { reason: 'not-found' as const }
    // Alles schon gemeldet: kein leerer Vorgang, die heutige Revision bleibt.
    if (!changes.length) return { value: { revision: current.value.revision, applied: 0, suggestions: [] } }
    const contribution = { operationId, base: input.base, changes, propose: false }
    return announce(input.id, await view.contribute(caller.environment, input.id, contribution))
  }
  async function run(caller: ToolCaller, input: AgentCall): Promise<ToolReply<unknown>> {
    const who = recipient(caller)
    const view = contexts.as(who)
    const { environment } = caller
    switch (input.op) {
      case 'list':
        return view.list(environment)
      case 'read':
      case 'load':
        return read(caller, who, input)
      case 'history':
        return view.history(environment, input.id)
      case 'suggest': {
        const operationId = stableId(caller.sessionId, caller.call)
        const { base, changes } = input
        const contribution = { operationId, base, changes, propose: input.propose ?? false }
        return announce(input.id, await view.contribute(environment, input.id, contribution))
      }
      case 'progress':
        return progress(caller, who, input)
    }
  }
  return {
    offer: async (caller) => toolOffer(await parts.channel(caller)),
    async call(caller, input) {
      // Erst die Fähigkeit des Adapters: Ohne Nachweis gibt es keinen Werkzeugweg, nur den Textweg.
      if ((await parts.channel(caller)) !== 'confirmed') return { reason: 'unsupported' }
      const parsed = v.safeParse(agentCallSchema, input)
      return parsed.success ? run(caller, parsed.output) : { reason: 'invalid' }
    }
  }
}

/** Nur die genannten Abschnitte; die Prüfung hat die übrigen schon zurückgehalten. */
function filtered<T extends { entries: { section: string }[] }>(
  reply: WorkContextAccess<T>,
  sections: readonly string[] | undefined
): WorkContextAccess<T> {
  return 'value' in reply ? { value: { ...reply.value, entries: inSections(reply.value.entries, sections) } } : reply
}
