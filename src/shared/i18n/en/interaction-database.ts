import type { InteractionDatabaseMessages } from '../de/interaction-database'

export const interactionDatabase: InteractionDatabaseMessages = {
  schema: 'Tables and keys',
  table: 'Table',
  keys: 'Keys',
  relation: 'Relationship',
  primaryKey: (column) => `${column} · primary key`,
  foreignKey: (table, column) => `Foreign key → ${table}.${column}`,
  foreignKeyFrom: (column, table, target) => `${column} · foreign key → ${table}.${target}`,
  columns: 'Columns',
  typed: (column, type) => `${column} ${type}`,
  toMany: (table) => `1 : n ${table}`,
  toOne: (table) => `n : 1 ${table}`,
  column: (table) => `New column in ${table}`,
  columnName: 'Column',
  columnStates: { pattern: 'Invalid', unique_ids: 'Taken', free: 'Free' },
  type: 'Data type',
  nullability: 'Required',
  nullabilities: { required: 'Required', optional: 'Optional' },
  existingRows: 'Existing rows',
  fill: 'Fill value',
  sample: 'Sample data',
  sql: 'SQL preview · PostgreSQL',
  notRun: 'Not run'
}
