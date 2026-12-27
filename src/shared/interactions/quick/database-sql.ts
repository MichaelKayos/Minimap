/**
 * Die SQL-Vorschau für PostgreSQL zum Vorschlag des Kurztyps `database` (agent-driven-interactions/55): nur Text zum
 * Lesen. Sie geht nie in die Antwort und wird nirgends ausgeführt. Bezeichner stehen immer in doppelten
 * Anführungszeichen (ein `"` im Namen verdoppelt), denn der Tabellenname ist freier Text des Agenten.
 */
import { COLUMN_FILLS, type ColumnType } from './compose-database'

/** Was die Vorschau braucht: Spalte, Datentyp und ob sie Pflicht ist. */
interface ColumnProposal {
  column: string
  type: ColumnType
  required: boolean
}

/** Ein Name als Bezeichner in PostgreSQL. */
const quoteIdentifier = (name: string): string => `"${name.replaceAll('"', '""')}"`

/** Ein Füllwert als Literal in PostgreSQL. */
export const sqlLiteral = (value: string | number): string =>
  typeof value === 'number' ? String(value) : `'${value.replaceAll("'", "''")}'`

/**
 * Die Anweisungen der Migration, je Zeile eine: die Spalte anlegen; als Pflicht dazu bestehende Zeilen mit dem
 * Füllwert des Typs füllen und `NOT NULL` setzen.
 */
export function migrationSqlOf(table: string, proposal: ColumnProposal): string {
  const target = quoteIdentifier(table)
  const column = quoteIdentifier(proposal.column)
  const add = `ALTER TABLE ${target} ADD COLUMN ${column} ${proposal.type};`
  if (!proposal.required) return add
  const fill = sqlLiteral(COLUMN_FILLS[proposal.type])
  return [
    add,
    `UPDATE ${target} SET ${column} = ${fill} WHERE ${column} IS NULL;`,
    `ALTER TABLE ${target} ALTER COLUMN ${column} SET NOT NULL;`
  ].join('\n')
}
