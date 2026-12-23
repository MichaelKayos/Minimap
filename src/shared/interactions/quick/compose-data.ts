/**
 * Der Datenknoten im Compose-Baum (agent-driven-interactions/37, Q14, E3): Diagramm, zugängliche Tabelle und
 * Quellenverweis über denselben lokalen Datensatz (`datasets/dataset.ts`, dieselbe Form wie der Datenblock im
 * nativen Chat). Er zeigt nur und trägt keinen Wert: Er ist kein Blatt (`leavesOf`), die Antwort kennt seine ID
 * nicht. Eine Zeile wählen ist Ansicht; erst ein ausdrücklicher Kommentar geht als `feedback` mit dem Anker
 * `<Knoten-ID>/<Zeilen-ID>` an den Agenten (`commentSubmission`).
 *
 * Eine Quelle darf einen Pfad im Projekt nennen (relativ, mit `/`, ohne `..`, ohne Laufwerk oder Adresse) und ein
 * Beleg eine Zeile darin. Das ist ein Verweis, keine Leseberechtigung (sicherheit.md): Ob die Datei in der Umgebung
 * liegt, prüft der Hauptprozess erst beim Öffnen.
 */
import * as v from 'valibot'
import { datasetEntries, datasetEvidence, datasetProblem, datasetRows, datasetSource } from '../../datasets/dataset'
import { localIdSchema } from '../ids'
import { breach, type Refusal } from '../reasons'

/** Höchstens so viele Zeilen, Spalten und Quellen hat ein Datenknoten; der ganze Baum geht mit jeder Auswahl mit. */
const COMPOSE_DATA_LIMITS = { rows: 200, columns: 12, sources: 20 } as const

/** Die längste ID eines Ankers (`feedback.anchor` im Ereignis). */
const ANCHOR_MAX = 200

/** Ein Pfad im Projekt: relativ, mit `/`, ohne `..`, ohne Laufwerk, Adresse, Rückstrich oder Steuerzeichen. */
export const projectPath = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.maxLength(500),
  v.regex(/^(?!\/)(?!(?:.*\/)?\.\.(?:\/|$))[^\\:]+$/),
  v.check((path) => Array.from(path).every((char) => char >= ' ')),
  v.brand('EntryPath')
)

const source = v.strictObject({ ...datasetSource.entries, path: v.exactOptional(projectPath) })
const evidence = v.strictObject({
  ...datasetEvidence.entries,
  /** Die Zeile im Pfad der Quelle, ab 1. */
  line: v.exactOptional(v.pipe(v.number(), v.safeInteger(), v.minValue(1)))
})

export const composeDataNode = v.strictObject({
  kind: v.literal('data'),
  id: localIdSchema,
  ...datasetEntries(datasetRows(evidence, COMPOSE_DATA_LIMITS.rows), source, COMPOSE_DATA_LIMITS)
})

export type ComposeDataNode = v.InferOutput<typeof composeDataNode>
export type ComposeDataRow = ComposeDataNode['rows'][number]

/** Der Anker einer Zeile, wie ein Kommentar ihn nennt. */
export const dataAnchor = (nodeId: string, rowId: string): string => `${nodeId}/${rowId}`

/** Die Fachregel, die ein Datenknoten bricht, mit Pfad ab `path`: Datensatz stimmig, jeder Anker kurz genug. */
export function dataNodeProblem(node: ComposeDataNode, path: string): Refusal<'invalid_input'> | undefined {
  const problem = datasetProblem(node)
  if (problem) return breach(`${path}${problem.path}`, problem.rule)
  const long = node.rows.findIndex((row) => dataAnchor(node.id, row.rowId).length > ANCHOR_MAX)
  return long < 0 ? undefined : breach(`${path}/rows/${long}/rowId`, 'too_long')
}
