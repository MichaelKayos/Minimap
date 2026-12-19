/**
 * Werkzeuge für Arbeitsstände (M15, Ticket 66; D18, D19, D28, D29, ADR 0029). Eine gemeinsame,
 * anbieterneutrale Schnittstelle: Ein qualifizierter Anbieteradapter (und später MCP, Ticket 69)
 * reicht Aufrufe nur durch. Die Eingabe nennt Stand, Abschnitte, Fassung und Änderungen, nie Session,
 * Agent, Konto oder Ordner; die Identität kommt aus der Bindung der Session. Jede Operation läuft über
 * die vorhandenen Einstiege des Dienstes und damit über die zentrale Prüfung (`checkAccess`).
 *
 * Die technische Fähigkeit eines Adapters steht getrennt von den Rechten: Ohne bestätigte Fähigkeit
 * gibt es keine Werkzeuge, nur den überprüfbaren Textweg. Der verleiht keine Schreibrechte und
 * startet keinen Auftrag.
 */
import * as v from 'valibot'
import type { NativeCapabilities } from '../sessions/native-provider'
import { ENTRY_LIMITS, entryChangesSchema, type EntryChange } from './entries'
import { idSchema, revisionSchema, type WorkContextAccess } from './model'
import { sectionKeySchema, SECTION_LIMITS } from './structure'
import { addTask, toggleTask } from './tasks'

/** Was die Werkzeuge können; die Werkzeugnamen beim Anbieter sind noch offen (Spec M15). */
const AGENT_OPERATIONS = ['list', 'read', 'load', 'suggest', 'progress', 'history'] as const
type AgentOperation = (typeof AGENT_OPERATIONS)[number]

/** Wie weit ein Adapter Werkzeuge für Arbeitsstände trägt, wie er es selbst ausweist. */
export type ToolChannel = 'confirmed' | 'unconfirmed' | 'unsupported'

/** Die Fähigkeit aus den Angaben des Adapters; ohne Angabe gilt sie als nicht unterstützt. */
export function toolChannel(capabilities: { value: NativeCapabilities } | { reason: string }): ToolChannel {
  return 'value' in capabilities ? (capabilities.value.features['work-context-tools'] ?? 'unsupported') : 'unsupported'
}

/**
 * Was eine Session technisch nutzen kann, getrennt von ihren Rechten: Werkzeuge nur bei bestätigter
 * Fähigkeit, der Textweg immer. Welche Stände und Abschnitte zugänglich sind, sagt erst die Prüfung.
 */
interface ToolOffer {
  channel: ToolChannel
  operations: AgentOperation[]
  text: 'available'
}

export function toolOffer(channel: ToolChannel): ToolOffer {
  return { channel, operations: channel === 'confirmed' ? [...AGENT_OPERATIONS] : [], text: 'available' }
}

const sections = v.pipe(v.array(sectionKeySchema), v.minLength(1), v.maxLength(SECTION_LIMITS.sections))
const entryText = v.pipe(
  v.string(),
  v.trim(),
  v.nonEmpty(),
  v.maxLength(ENTRY_LIMITS.text),
  v.check((value) => !value.includes('\0'))
)
const texts = v.optional(v.pipe(v.array(entryText), v.maxLength(ENTRY_LIMITS.entries)))

/** Fortschritt: erledigte offene Aufgaben (ihre IDs), neue Aufgaben, Tests, Dateien und Blocker. */
const progressFields = {
  done: v.optional(v.pipe(v.array(idSchema), v.maxLength(ENTRY_LIMITS.entries))),
  open: texts,
  tests: texts,
  files: texts,
  blockers: texts
}

/**
 * Ein Aufruf, wie ein Adapter ihn vom Agenten erhält; fremde Daten, darum mit Schema gelesen.
 * `base` ist die Revision, die der Agent vor sich hatte; Konflikte entstehen wie im Editor.
 */
export const agentCallSchema = v.variant('op', [
  v.strictObject({ op: v.literal('list') }),
  v.strictObject({ op: v.literal('read'), id: idSchema, sections: v.optional(sections) }),
  v.strictObject({ op: v.literal('load'), id: idSchema, sections, revision: v.optional(revisionSchema) }),
  // Wie ein Beitrag aus 61: direkt, wo Bearbeiten ohne Bestätigung gilt, sonst Vorschlag; `propose` immer Vorschlag.
  v.strictObject({
    op: v.literal('suggest'),
    id: idSchema,
    base: revisionSchema,
    changes: entryChangesSchema,
    propose: v.optional(v.boolean())
  }),
  v.pipe(
    v.strictObject({ op: v.literal('progress'), id: idSchema, base: revisionSchema, ...progressFields }),
    v.check((input) =>
      Object.keys(progressFields).some((key) => (input[key as keyof typeof progressFields]?.length ?? 0) > 0)
    )
  ),
  v.strictObject({ op: v.literal('history'), id: idSchema })
])
export type AgentCall = v.InferOutput<typeof agentCallSchema>
type ProgressCall = Extract<AgentCall, { op: 'progress' }>

/** Ein Werkzeugergebnis: das des Dienstes, oder `unsupported`, wenn der Adapter keine Werkzeuge trägt. */
export type ToolReply<T> = WorkContextAccess<T> | { reason: 'unsupported' }

/**
 * Wer aufruft, wie der Adapter es aus seinem laufenden Auftrag kennt: Ordner und Session, wie Minimap
 * sie führt, und die Kennung des Werkzeugaufrufs beim Anbieter. Instanz, Agent und Konto liest der
 * Hauptprozess aus der Bindung der Session, nie aus dem Aufruf.
 */
export interface ToolCaller {
  environment: string
  sessionId: string
  call: string
}

/** Der gemeinsame Zugang für Adapter (nativ, später MCP): Angebot und Aufruf, sonst nichts. */
export interface AgentTools {
  /** Technische Fähigkeit und angebotene Operationen, getrennt von den Rechten. */
  offer(caller: ToolCaller): Promise<ToolOffer>
  /** Ein Aufruf des Agenten; die Eingabe ist fremd und wird im Hauptprozess gelesen. */
  call(caller: ToolCaller, input: unknown): Promise<ToolReply<unknown>>
}

/** Nur Einträge der genannten Abschnitte; ohne Auswahl alle, die die Prüfung schon gelassen hat. */
export function inSections<T extends { section: string }>(entries: readonly T[], keys?: readonly string[]): T[] {
  return keys ? entries.filter((entry) => keys.includes(entry.section)) : [...entries]
}

/**
 * Der Fortschritt als Änderungen. Eine erledigte Aufgabe wechselt den Abschnitt (`toggleTask`);
 * `entries` sind die Einträge, die der Agent heute lesen kann. IDs neuer Einträge kommen von `idOf`,
 * damit derselbe Aufruf noch einmal dieselben Änderungen ergibt; die erledigte Fassung einer Aufgabe
 * bekommt `doneOf(Aufgabe)`. Ist sie schon da (die Entfernung wartet noch als Vorschlag auf den
 * Nutzer), meldet ein späterer Aufruf sie nicht noch einmal. Eine unbekannte Aufgabe ergibt `undefined`.
 */
export function progressChanges(
  input: ProgressCall,
  entries: readonly { id: string; section: string; text: string }[],
  idOf: (index: number) => string,
  doneOf: (task: string) => string
): EntryChange[] | undefined {
  let next = 0
  const add = (section: string, text: string): EntryChange => ({
    kind: 'add',
    entry: { id: idOf(next++), section, text }
  })
  const done: EntryChange[] = []
  for (const id of input.done ?? []) {
    const task = entries.find((entry) => entry.id === id && entry.section === 'open-tasks')
    if (!task) return undefined
    const doneId = doneOf(task.id)
    if (!entries.some((entry) => entry.id === doneId)) done.push(...toggleTask(task, doneId))
  }
  const added = [
    ...(input.open ?? []).map((text) => addTask({ text }, idOf(next++))),
    ...(['tests', 'files', 'blockers'] as const).flatMap((key) => (input[key] ?? []).map((text) => add(key, text)))
  ]
  return [...done, ...added]
}
