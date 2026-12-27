/**
 * Die Fachregeln des Kurztyps `database` nach der Formprüfung (agent-driven-interactions/55): eindeutige Tabellen-IDs,
 * eine bekannte Zieltabelle, je Tabelle eindeutige Spaltennamen und höchstens ein Primärschlüssel, und jeder Verweis
 * nennt eine Tabelle und eine ihrer Spalten. Ein Verweis auf eine Tabelle ohne `columns` nennt damit keine bekannte
 * Spalte. Jede Regel meldet den ersten Verstoß mit Pfad und geschlossener Regel.
 */
import { breach, type Refusal } from '../reasons'
import { firstRepeat } from './choice'
import type { DatabaseModel, DatabaseTable, TableColumn } from './compose-database'

type Problem = Refusal<'invalid_input'> | undefined

/** Der zweite Primärschlüssel einer Tabelle; `undefined` bei höchstens einem. */
function secondPrimaryKey(columns: readonly TableColumn[]): number | undefined {
  const keys = columns.flatMap((column, index) => (column.primaryKey === true ? [index] : []))
  return keys[1]
}

/** Was ein Verweis falsch macht: eine fremde Tabelle oder eine Spalte, die diese Tabelle nicht nennt. */
function referenceProblem(model: DatabaseModel, column: TableColumn, path: string): Problem {
  if (!column.references) return undefined
  const { tableId, column: name } = column.references
  const table = model.tables.find((entry) => entry.id === tableId)
  if (!table) return breach(`${path}/references/tableId`, 'known_option')
  return table.columns?.some((entry) => entry.name === name)
    ? undefined
    : breach(`${path}/references/column`, 'known_option')
}

/** Was die Spalten einer Tabelle falsch machen. */
function tableProblem(model: DatabaseModel, table: DatabaseTable, base: string): Problem {
  const columns = table.columns ?? []
  const twice = firstRepeat(columns.map((column) => column.name))
  if (twice !== undefined) return breach(`${base}/columns/${twice}/name`, 'unique_ids')
  const second = secondPrimaryKey(columns)
  if (second !== undefined) return breach(`${base}/columns/${second}/primaryKey`, 'too_many')
  for (const [index, column] of columns.entries()) {
    const problem = referenceProblem(model, column, `${base}/columns/${index}`)
    if (problem) return problem
  }
  return undefined
}

/** Der erste Verstoß gegen die Fachregeln im Inhalt; `undefined`, wenn keiner. */
export function databaseRulesProblem(model: DatabaseModel): Problem {
  const twice = firstRepeat(model.tables.map((table) => table.id))
  if (twice !== undefined) return breach(`/content/tables/${twice}/id`, 'unique_ids')
  const { targetTableId } = model
  if (targetTableId !== undefined && !model.tables.some((table) => table.id === targetTableId))
    return breach('/content/targetTableId', 'known_option')
  for (const [index, table] of model.tables.entries()) {
    const problem = tableProblem(model, table, `/content/tables/${index}`)
    if (problem) return problem
  }
  return undefined
}
