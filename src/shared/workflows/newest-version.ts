/** Was die Bibliothek über eine Fassung sagt, soweit es für die Reihenfolge zählt. */
interface Versioned {
  readonly id: string
  readonly version?: string | undefined
  readonly archived: boolean
}

const byVersion = (a: Versioned, b: Versioned) =>
  (b.version ?? '').localeCompare(a.version ?? '', undefined, { numeric: true })

/**
 * Die neueste veröffentlichte Fassung eines Workflows, nicht archiviert. Es gibt kein Datum der
 * Veröffentlichung; die Fassungen ordnen sich wie bei der Paketprüfung nach ihrem Namen, mit Zahlen (`v2 < v10`).
 */
export function newestPublished<T extends Versioned>(items: readonly T[], id: string): T | undefined {
  return items.filter((item) => item.id === id && item.version && !item.archived).sort(byVersion)[0]
}
