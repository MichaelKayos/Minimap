// Die Fassung bezeichnet die Semantik der Operatoren, unabhängig von der Fassung der Fachregel.
export const decisionOperators = {
  version: 1,
  number: { operators: ['lt', 'gte'], control: 'number', symbols: { lt: '<', gte: '≥' } },
  boolean: { operators: ['is'], control: 'checkbox' }
} as const
