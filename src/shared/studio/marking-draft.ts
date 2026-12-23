import * as v from 'valibot'
import { markingTable } from './marking-definition'
import { operatorVersion } from './marking-contract'
import { compileMarking } from './marking-rule'

// Der Entwurf enthält ausschließlich die fachliche Tabelle. Eine Position
// oder eine Freigabe gehört weder in die Fassung noch in den Rückweg.
const stored = v.pipe(
  v.string(),
  v.maxLength(64_000),
  v.parseJson(),
  v.strictObject({
    version: v.literal(1),
    operators: v.literal(operatorVersion),
    table: v.unknown()
  })
)

export function readMarkingDraft(raw: string) {
  const parsed = v.safeParse(stored, raw)
  if (!parsed.success) return undefined
  const { operators, version } = parsed.output
  const plan = compileMarking(parsed.output.table, operators)
  if ('reason' in plan) return undefined
  return { version, operators, table: plan.table }
}

export type MarkingDraftData = NonNullable<ReturnType<typeof readMarkingDraft>>
export type DraftRow = MarkingDraftData['table']['rows'][number]

export function copyMarkingDraft(gap: number) {
  return JSON.stringify({
    version: 1,
    operators: operatorVersion,
    table: { ...markingTable, parameters: { ...markingTable.parameters, gap } }
  })
}

/** Reihenfolge der Knoten ist Priorität. Der Rückfall bleibt fest am Ende. */
export function moveMarkingRow(draft: MarkingDraftData, id: string, by: -1 | 1) {
  const rows = [...draft.table.rows]
  const index = rows.findIndex((row) => row.id === id)
  const row = rows[index]
  if (!row || index + by < 0 || index + by >= rows.length) return undefined
  rows.splice(index, 1)
  rows.splice(index + by, 0, row)
  return { ...draft, table: { ...draft.table, rows } }
}

export function changeMarkingRow(draft: MarkingDraftData, next: DraftRow) {
  const rows = draft.table.rows.map((row) => (row.id === next.id ? next : row))
  return { ...draft, table: { ...draft.table, rows } }
}
