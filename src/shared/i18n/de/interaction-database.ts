/**
 * Datenmodell und Migrationsvorschlag (agent-driven-interactions/55): Tabellen mit Schlüsseln, die neue Spalte, ihr
 * Füllwert und die SQL-Vorschau. Die Vorschau wird nie ausgeführt; das sagt ihr Statuswort.
 */
export const interactionDatabase = {
  schema: 'Tabellen und Schlüssel',
  table: 'Tabelle',
  keys: 'Schlüssel',
  relation: 'Beziehung',
  primaryKey: (column: string) => `${column} · Primärschlüssel`,
  foreignKey: (table: string, column: string) => `Fremdschlüssel → ${table}.${column}`,
  /** Ein Fremdschlüssel, den der Agent an einer Spalte nennt: die Spalte und wohin sie verweist. */
  foreignKeyFrom: (column: string, table: string, target: string) => `${column} · Fremdschlüssel → ${table}.${target}`,
  columns: 'Spalten',
  /** Eine Spalte des Agenten mit ihrem Datentyp. */
  typed: (column: string, type: string) => `${column} ${type}`,
  /** Die Beziehung aus Sicht der Tabelle, auf die verwiesen wird, und aus Sicht einer verweisenden. */
  toMany: (table: string) => `1 : n ${table}`,
  toOne: (table: string) => `n : 1 ${table}`,
  column: (table: string) => `Neue Spalte in ${table}`,
  columnName: 'Spalte',
  /** Der Zustand des getippten Spaltennamens. */
  columnStates: { pattern: 'Ungültig', unique_ids: 'Belegt', free: 'Frei' },
  type: 'Datentyp',
  nullability: 'Pflicht',
  nullabilities: { required: 'Pflichtfeld', optional: 'Optional' },
  existingRows: 'Bestehende Zeilen',
  fill: 'Füllwert',
  sample: 'Beispieldaten',
  sql: 'SQL-Vorschau · PostgreSQL',
  notRun: 'Nicht ausgeführt'
}

export type InteractionDatabaseMessages = typeof interactionDatabase
