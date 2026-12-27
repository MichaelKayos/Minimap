/**
 * Kurztyp `api`: API-Verträge und Verbraucher vergleichen (agent-driven-interactions/54, E11, komponenten.md „api“).
 * Der Agent nennt einen Endpunkt und die Änderungen mit stabiler ID, Stand vorher und nachher als Text und den
 * Verbrauchern, die er ihr zuordnet (auch keine). Der Nutzer wählt den Migrationsweg: bestehenden Vertrag erhalten
 * (`preserve`), neue Version einführen (`version`) oder vertagen (`defer`), dazu ein optionaler Hinweis.
 *
 * Die Antwort ist `{policy, changeIds, note}`: `changeIds` sind alle gezeigten Änderungen in der Reihenfolge des
 * Agenten, denn der Weg gilt für den ganzen Vergleich; ein unberührter Hinweis kommt als leerer Text. Die Antwort ist
 * eine Absicht: Kein Vertrag wird geändert, kein Endpunkt aufgerufen, nichts ausgerollt.
 *
 * Im App-Rahmen ist api ein Compose-Baum aus dem Blatt `policy` (`compose-api.ts`, trägt Endpunkt und Änderungen) und
 * dem optionalen Textblatt `note`. Vorschau und Host rechnen die Antwort mit derselben Funktion (`apiPayloadOf`).
 */
import * as v from 'valibot'
import { isRecord } from '../../util/as-object'
import { localIdSchema } from '../ids'
import { breach, inputBreach, type Refusal } from '../reasons'
import { firstRepeat } from './choice'
import { API_POLICIES, apiChangesSchema, apiEndpointSchema, apiFits } from './compose-api'
import { TEXT_MAX } from './compose-text'
import { composePayloadOf, leafOf, type ComposeNode, type ComposeValues } from './compose-tree'
import { notesField } from './field-type'
import type { QuickType } from './quick-type'

const apiContent = v.strictObject({ type: v.literal('api'), endpoint: apiEndpointSchema, changes: apiChangesSchema })

type ApiContent = v.InferOutput<typeof apiContent>

const apiAnswer = v.strictObject({
  policy: v.picklist(API_POLICIES),
  changeIds: v.array(localIdSchema),
  note: v.pipe(v.string(), v.maxLength(TEXT_MAX))
})

type ApiAnswer = v.InferOutput<typeof apiAnswer>

/** Die Blatt-IDs des Baums, zugleich die Felder der Antwort. */
export const API_FIELDS = { policy: 'policy', note: 'note' } as const

/** Der Baum, den der Baustein zeigt: der Vergleich mit dem Migrationsweg, darunter der optionale Hinweis. */
const apiTreeOf = (content: Pick<ApiContent, 'endpoint' | 'changes'>): ComposeNode[] => [
  {
    kind: 'api',
    id: API_FIELDS.policy,
    label: API_FIELDS.policy,
    endpoint: content.endpoint,
    changes: content.changes
  },
  notesField(API_FIELDS.note, true)
]

/**
 * Die Antwort zu einem Entwurf: Weg, alle gezeigten Änderungen und der Hinweis (unberührt leer); `undefined` ohne
 * gewählten Weg. Dieselbe Rechnung im Host, im Rahmen und in der Vorschau.
 */
export function apiPayloadOf(nodes: readonly ComposeNode[], values: unknown): ApiAnswer | undefined {
  const payload = composePayloadOf(nodes, values)
  const leaf = leafOf(nodes, API_FIELDS.policy)
  const policy = payload?.[API_FIELDS.policy]
  if (!payload || leaf?.kind !== 'api' || !apiFits(policy)) return undefined
  const note = payload[API_FIELDS.note]
  return {
    policy,
    changeIds: leaf.changes.map((change) => change.id),
    note: typeof note === 'string' ? note : ''
  }
}

/** Was eine Antwort falsch macht: Form, unbekannte oder doppelte Änderung, eine fehlende Änderung. */
function answerProblem(content: ApiContent, payload: unknown, base: string): Refusal<'invalid_input'> | undefined {
  const read = v.safeParse(apiAnswer, payload)
  if (!read.success) return inputBreach(read.issues, base)
  const seen = new Set<string>()
  for (const [index, id] of read.output.changeIds.entries()) {
    if (!content.changes.some((change) => change.id === id)) return breach(`${base}/changeIds/${index}`, 'known_option')
    if (seen.has(id)) return breach(`${base}/changeIds/${index}`, 'unique_ids')
    seen.add(id)
  }
  return seen.size < content.changes.length ? breach(`${base}/changeIds`, 'too_few') : undefined
}

export const apiType: QuickType<'api', ApiContent> = {
  type: 'api',
  content: apiContent,
  rules(content) {
    const twice = firstRepeat(content.changes.map((change) => change.id))
    return twice === undefined ? undefined : breach(`/content/changes/${twice}/id`, 'unique_ids')
  },
  title: () => undefined,
  checkAnswer: answerProblem,
  fitsSchema: () => false,
  frame: (content) => ({ question: { id: 'values', options: [] }, compose: apiTreeOf(content) }),
  answer: (content, selection) =>
    isRecord(selection) ? apiPayloadOf(apiTreeOf(content), selection['values']) : undefined,
  valuesOf(content, payload): ComposeValues | undefined {
    const read = v.safeParse(apiAnswer, payload)
    if (!read.success || answerProblem(content, payload, '')) return undefined
    return { [API_FIELDS.policy]: read.output.policy, [API_FIELDS.note]: read.output.note }
  }
}
