/** Merkt sich je Schlüssel eine Antwort kurz, die zu holen teuer ist; wer währenddessen fragt, wartet auf dieselbe. */

/** `freshMs` sagt, wie lange eine Antwort gilt. Ein Fehlschlag gilt nie weiter. `now`: die Uhr in Millisekunden. */
export function shortMemory<T>(freshMs: (value: T) => number, now: () => number) {
  const entries = new Map<string, { work: Promise<T>; until: number }>()
  return (key: string, load: () => Promise<T>): Promise<T> => {
    for (const [old, { until }] of entries) if (now() >= until) entries.delete(old)
    const known = entries.get(key)
    if (known) return known.work
    const entry = { work: load(), until: Infinity }
    entries.set(key, entry)
    void entry.work.then(
      (value) => (entry.until = now() + freshMs(value)),
      () => entries.delete(key)
    )
    return entry.work
  }
}
