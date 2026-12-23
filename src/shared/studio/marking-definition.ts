// Die erste passende Zeile entscheidet. Die Reihenfolge und der Rückfall
// gehören zur Fassung, die Oberfläche darf sie nicht anders sortieren.
export const markingTable = {
  id: 'studio:assignTarget',
  version: { major: 1, minor: 0 },
  parameters: { auto: 90, gap: 30, suggest: 45 },
  rows: [
    { id: 'missing', when: [{ fact: 'top', op: 'lt', value: 'suggest' }], result: 'missing' },
    {
      id: 'attached',
      when: [
        { fact: 'keyed', op: 'is', value: true },
        { fact: 'top', op: 'gte', value: 'auto' },
        { fact: 'distance', op: 'gte', value: 'gap' }
      ],
      result: 'attached'
    },
    {
      id: 'ambiguous',
      when: [
        { fact: 'second', op: 'gte', value: 'suggest' },
        { fact: 'distance', op: 'lt', value: 'gap' }
      ],
      result: 'ambiguous'
    }
  ],
  fallback: { id: 'suggested', result: 'suggested' }
} as const

// Auch bei Verwendung über JavaScript kann kein Aufrufer den Standard
// oder die spätere Anzeige einer laufenden Prüfung verändern.
for (const row of markingTable.rows) {
  for (const predicate of row.when) Object.freeze(predicate)
  Object.freeze(row.when)
  Object.freeze(row)
}
Object.freeze(markingTable.rows)
Object.freeze(markingTable.parameters)
Object.freeze(markingTable.version)
Object.freeze(markingTable.fallback)
Object.freeze(markingTable)
