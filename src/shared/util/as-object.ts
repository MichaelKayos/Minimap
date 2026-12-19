/** Ist der Wert ein Objekt (kein `null`, keine Liste)? Der eine Helfer dafür. */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Was kein Objekt ist, gilt als leeres. */
export const asObject = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : {})

/** Ohne `undefined`-Felder, etwa damit ein Vorgang seinen Inhalt Feld für Feld vergleicht. */
export const withoutUndefined = <T extends object>(value: T): T =>
  Object.fromEntries(Object.entries(value).filter(([, field]) => field !== undefined)) as T
