/**
 * Was der App-Rahmen am API-Vergleich ableitet (agent-driven-interactions/54): die Änderungen als Datensatz für die
 * Datensicht aus 37 (Tabelle mit Vorher, Nachher und Verbrauchern), die Wege als Optionen und die Vorschau aus
 * derselben Antwort, die der Host bekommt (`apiPayloadOf`). Eine Änderung ohne genannte Verbraucher heißt „ohne
 * bekannte Verbraucher“, nie verträglich. Nichts hier ruft den Endpunkt auf.
 */
import type { Dataset } from '../../../shared/datasets/dataset'
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import type { FrameItem } from '../../../shared/interactions/frame'
import { API_FIELDS, apiPayloadOf } from '../../../shared/interactions/quick/api'
import { API_POLICIES, apiFits } from '../../../shared/interactions/quick/compose-api'
import {
  leafOf,
  type ComposeLeaf,
  type ComposeNode,
  type ComposeValue,
  type ComposeValues
} from '../../../shared/interactions/quick/compose-tree'
import type { QuickOption } from '../../../shared/interactions/quick/quick-type'

type ApiLeaf = ComposeLeaf & { kind: 'api' }
type ApiWords = InteractionMessages['api']

/** Ob die Frage ein API-Vergleich ist (eigene Vorschau). */
export const isApiBlock = (item: FrameItem): boolean => item.block === 'api'

/** Das Blatt mit Endpunkt und Änderungen; `undefined`, wenn der Baum keins trägt. */
export function apiLeafOf(nodes: readonly ComposeNode[]): ApiLeaf | undefined {
  const leaf = leafOf(nodes, API_FIELDS.policy)
  return leaf?.kind === 'api' ? leaf : undefined
}

/** Die Verbraucher einer Änderung als Wort; ohne genannte Verbraucher kein Verträglichkeitsurteil. */
const clientsWord = (clients: readonly string[], words: ApiWords): string =>
  clients.length ? clients.join(', ') : words.noClients

/** Die Änderungen als Datensatz der Datensicht: je Änderung ID, Vorher, Nachher und Verbraucher. */
export function apiDataset(leaf: ApiLeaf, words: ApiWords): Dataset {
  return {
    title: words.changes,
    columns: [
      { key: 'change', label: words.change, kind: 'text' },
      { key: 'before', label: words.before, kind: 'text' },
      { key: 'after', label: words.after, kind: 'text' },
      { key: 'clients', label: words.clients, kind: 'text' }
    ],
    rows: leaf.changes.map((change) => ({
      rowId: change.id,
      cells: [change.id, change.before, change.after, clientsWord(change.clients, words)]
    })),
    sources: []
  }
}

/** Die Wege als Optionen in fester Reihenfolge, ohne Empfehlung. */
export const policyOptions = (words: ApiWords): QuickOption[] =>
  API_POLICIES.map((id) => ({ id, label: words.policies[id] }))

/** Ein gewählter Weg als Wort; ein fremder Wert bleibt leer. */
export const policyWord = (value: ComposeValue | undefined, words: ApiWords): string =>
  apiFits(value) ? words.policies[value] : ''

/**
 * Die Vorschau des API-Vergleichs: Weg, alle Änderungs-IDs und Hinweis, mit gewähltem Weg aus derselben Rechnung wie
 * die Antwort. Ohne Eingabe `undefined`.
 */
export function apiPreviewOf(item: FrameItem, words: InteractionMessages, values = item.values): string | undefined {
  const leaf = apiLeafOf(item.compose ?? [])
  if (!leaf || !values || Object.keys(values).length === 0) return undefined
  const payload = apiPayloadOf(item.compose ?? [], values)
  const note = (payload?.note ?? noteOf(values)).trim()
  return words.listed([
    words.field(words.api.policy, payload ? words.api.policies[payload.policy] : words.compose.unset),
    words.field(words.api.changes, (payload?.changeIds ?? leaf.changes.map((change) => change.id)).join(', ')),
    words.field(words.api.note, note || words.api.noNote)
  ])
}

const noteOf = (values: ComposeValues): string => {
  const note = values[API_FIELDS.note]
  return typeof note === 'string' ? note : ''
}
