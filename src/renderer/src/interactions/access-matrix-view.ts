/**
 * Was der App-Rahmen an der Berechtigungsmatrix ableitet (agent-driven-interactions/57): die Zeilen (Ressourcen) in der
 * gewählten Reihenfolge mit je einer Zelle pro Rolle, die eindeutige Beschriftung jeder Zelle, der Zustand der
 * Begründung als Wort und die Vorschau. Die Sortierung ist nur Ansicht: Jede Zelle bleibt an Rolle und Ressource
 * gebunden (`withAccess`), keine ID geht verloren. Alles rechnet mit derselben Antwort, die der Host bekommt
 * (`accessPayloadOf`); nichts hier vergibt oder liest echte Rechte.
 */
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import type { FrameItem } from '../../../shared/interactions/frame'
import { ACCESS_FIELDS, reasonNeeded } from '../../../shared/interactions/quick/access'
import { ACCESS_LEVELS, accessLevelsOf, type AccessLevel } from '../../../shared/interactions/quick/compose-access'
import {
  leafOf,
  type ComposeLeaf,
  type ComposeNode,
  type ComposeValues
} from '../../../shared/interactions/quick/compose-tree'
import type { QuickOption } from '../../../shared/interactions/quick/quick-type'
import { currentLocale } from '../composables/use-i18n'

export type AccessLeaf = ComposeLeaf & { kind: 'access' }
type AccessWords = InteractionMessages['accessMatrix']

/** Die Reihenfolge der Zeilen: wie der Agent sie nennt oder nach dem Namen der Ressource. */
export type AccessOrder = 'given' | 'name'

/** Eine Zelle der Matrix: Rolle, Stufe und ihre eindeutige Beschriftung. */
interface AccessCell {
  roleId: string
  level: AccessLevel
  label: string
}

/** Eine Zeile der Matrix: die Ressource mit je einer Zelle pro Rolle in der Reihenfolge des Agenten. */
interface AccessRow {
  id: string
  label: string
  cells: AccessCell[]
}

/** Ob die Frage eine Berechtigungsmatrix ist (eigene Vorschau). */
export const isAccessBlock = (item: FrameItem): boolean => item.block === 'access'

/** Das Blatt mit Rollen und Ressourcen; `undefined`, wenn der Baum keins trägt. */
export function accessLeafOf(nodes: readonly ComposeNode[]): AccessLeaf | undefined {
  const leaf = leafOf(nodes, ACCESS_FIELDS.grants)
  return leaf?.kind === 'access' ? leaf : undefined
}

/**
 * Die Beschriftung jeder Zelle aus Rolle und Ressource. Tragen zwei Zellen denselben Namen (gleiche Namen bei
 * verschiedenen IDs), nennen beide ihre IDs dazu; so ist jede Beschriftung eindeutig.
 */
export function cellLabelsOf(leaf: AccessLeaf, words: AccessWords): Map<string, string> {
  const plain = leaf.roles.flatMap((role) =>
    leaf.resources.map((resource) => ({ role, resource, text: words.cell(role.label, resource.label) }))
  )
  const count = new Map<string, number>()
  for (const { text } of plain) count.set(text, (count.get(text) ?? 0) + 1)
  return new Map(
    plain.map(({ role, resource, text }) => [
      cellKey(role.id, resource.id),
      count.get(text) === 1 ? text : words.cellWithIds(role.label, resource.label, role.id, resource.id)
    ])
  )
}

/** Der Schlüssel einer Zelle aus Rolle und Ressource. */
const cellKey = (roleId: string, resourceId: string): string => `${roleId}/${resourceId}`

/** Die Zeilen in der gewählten Reihenfolge; nach Namen stabil, gleiche Namen bleiben wie vorgeschlagen. */
export function accessRowsOf(
  leaf: AccessLeaf,
  values: ComposeValues | undefined,
  order: AccessOrder,
  words: AccessWords
): AccessRow[] {
  const levels = accessLevelsOf(leaf, values?.[leaf.id])
  const labels = cellLabelsOf(leaf, words)
  const rows = leaf.resources.map((resource, s) => ({
    id: resource.id,
    label: resource.label,
    cells: leaf.roles.map((role, r) => ({
      roleId: role.id,
      level: levels[r * leaf.resources.length + s] ?? 'none',
      label: labels.get(cellKey(role.id, resource.id)) ?? ''
    }))
  }))
  if (order === 'given') return rows
  const collator = new Intl.Collator(currentLocale(), { sensitivity: 'base', numeric: true })
  return [...rows].sort((a, b) => collator.compare(a.label, b.label))
}

/** Die Stufen als Optionen in fester Reihenfolge, die Vorgabe zuerst. */
export const levelOptions = (words: AccessWords): QuickOption[] =>
  ACCESS_LEVELS.map((level) => ({ id: level, label: words.levels[level] }))

/** Der Zustand der Begründung als Wort; ohne vorgeschlagenen Zugriff keiner. */
export function reasonStateWord(leaf: AccessLeaf, values: ComposeValues | undefined, words: AccessWords) {
  const levels = accessLevelsOf(leaf, values?.[leaf.id]).map((access) => ({ access }))
  if (!reasonNeeded(levels)) return undefined
  const reason = values?.[ACCESS_FIELDS.reason]
  return typeof reason === 'string' && /\S/.test(reason) ? words.reasonStates.given : words.reasonStates.needed
}

/** Die Stufen gezählt als Wörter, etwa „Kein Zugriff 3 · Lesen 2 · Bearbeiten 1“; leere Stufen fehlen. */
export function accessCountsWord(
  leaf: AccessLeaf,
  value: unknown,
  words: AccessWords,
  listed: InteractionMessages['listed']
) {
  const levels = accessLevelsOf(leaf, value)
  return listed(
    ACCESS_LEVELS.flatMap((level) => {
      const count = levels.filter((entry) => entry === level).length
      return count ? [words.counted(words.levels[level], count)] : []
    })
  )
}

/** Die Vorschau der Matrix: die Stufen gezählt und die Begründung; ohne gesetzte Zelle `undefined`. */
export function accessPreviewOf(item: FrameItem, words: InteractionMessages, values = item.values): string | undefined {
  const leaf = accessLeafOf(item.compose ?? [])
  if (!leaf || values?.[leaf.id] === undefined) return undefined
  const reason = values[ACCESS_FIELDS.reason]
  const text = typeof reason === 'string' ? reason.trim() : ''
  const w = words.accessMatrix
  return words.listed([
    accessCountsWord(leaf, values[leaf.id], w, words.listed),
    words.field(w.reason, text || words.compose.unset)
  ])
}
