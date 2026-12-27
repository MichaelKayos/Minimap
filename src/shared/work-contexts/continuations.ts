/**
 * Fortsetzung in einem neuen Chat (M15, Ticket 70; D07, D22, D36, D37, D41, ADR 0029, ADR 0031),
 * unabhängig von einer nativen Verdichtung. Der Nutzer prüft und redigiert den Grundkontext eines
 * Stands als Text, bevor ein neuer Chat ihn bekommt. Bestätigt wird genau dieser Text: Minimap
 * sichert ihn als Ableitung des Nutzers (64) mit Herkunft je Dokument und bindet ihn an den neuen Chat.
 * Er geht einmalig mit dessen erstem ausdrücklich gesendetem Auftrag hinaus; die Prüfung davor stellt
 * der Hauptprozess mit den heutigen Rechten des neuen Empfängers an. Nachgeladene Inhalte (63) des
 * Quellchats gehören nicht dazu, ebenso wenig seine Freigaben.
 */
import * as v from 'valibot'
import { ACCESS_REASONS } from './access'
import { BASE_KINDS } from './base-context'
import { derivationSourceSchema } from './derivations'
import { idSchema, revisionSchema } from './model'
import type { SourceSection } from './sources'
import type { SectionLayout } from './structure'

/** Der Name der Datei, mit der die bestätigte Übergabe dem ersten Auftrag beiliegt. */
export const CONTINUATION_ATTACHMENT = 'minimap-continuation.md'

const key = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const stamp = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const digest = v.pipe(v.string(), v.regex(/^[0-9a-f]{16}$/))

/**
 * Nur die Abschnitte des Grundkontexts aus dem gefilterten Material: gesetzter Schalter, eine Art des
 * Grundkontexts, mit Inhalt; in der Reihenfolge des Materials, damit die Prüfsumme der Grundlage
 * dieselbe bleibt, die der Bestand beim Sichern nachrechnet.
 */
export function baseSections(sections: readonly SourceSection[], layouts: readonly SectionLayout[]): SourceSection[] {
  const base = new Set(
    layouts.filter((layout) => layout.base && BASE_KINDS.has(layout.kind)).map((layout) => layout.section)
  )
  return sections.filter((section) => base.has(section.section) && section.entries.length > 0)
}

/** Was der Dialog zeigt und der Nutzer redigiert: der Grundkontext als Text mit seiner Grundlage. */
export const continuationMaterialSchema = v.object({
  title: v.string(),
  revision: revisionSchema,
  text: v.string(),
  basis: derivationSourceSchema
})
export type ContinuationMaterial = v.InferOutput<typeof continuationMaterialSchema>

/**
 * Der Ausgang der Übergabe. Ohne Ausgang ist sie bereit; `pending` ist vorgemerkt, während der Auftrag
 * unterwegs ist; `sent` und `unclear` haben sie verbraucht, nichts wird wiederholt.
 */
const CONTINUATION_OUTCOMES = ['pending', 'sent', 'unclear'] as const
/** Warum die letzte Prüfung vor dem Versand ablehnte; eine neue Prüfung hebt die Sperre auf. */
const CONTINUATION_BLOCKS = [...ACCESS_REASONS, 'changed', 'source-missing', 'unclear-origin'] as const
export type ContinuationBlock = (typeof CONTINUATION_BLOCKS)[number]

/** Die Bindung des bestätigten Texts an genau einen neuen Chat; der Text bleibt nach Neustart lesbar. */
export const continuationSchema = v.object({
  session: key,
  source: key,
  contextId: idSchema,
  derivationId: idSchema,
  digest,
  text: v.string(),
  created: stamp,
  outcome: v.optional(v.picklist(CONTINUATION_OUTCOMES)),
  blocked: v.optional(v.picklist(CONTINUATION_BLOCKS))
})
export type Continuation = v.InferOutput<typeof continuationSchema>

/** Der Zustand als Wort für die Anzeige am Eingabefeld des neuen Chats. */
type ContinuationState = 'ready' | 'blocked' | 'pending' | 'sent' | 'unclear'
export function continuationState(item: Pick<Continuation, 'outcome' | 'blocked'>): ContinuationState {
  if (item.outcome) return item.outcome
  return item.blocked ? 'blocked' : 'ready'
}

/** Die Grundlage der Bindung: welcher neue Chat, aus welchem Chat, mit welcher Ableitung. */
export const continuationBindingSchema = v.object({
  session: key,
  source: key,
  instance: key,
  account: key,
  derivationId: idSchema
})
export type ContinuationBinding = v.InferOutput<typeof continuationBindingSchema>
