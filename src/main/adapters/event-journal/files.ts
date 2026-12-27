/**
 * Die Dateien des Journals (erweiterungen/15): je Tag (UTC) eine Datei
 * `<tag>.jsonl`, etwa `2026-12-17.jsonl`. Wird ein Tag größer als ein Teil
 * (`partBytes`), geht er in `<tag>.2.jsonl`, `<tag>.3.jsonl` und so weiter
 * weiter. Die Reihenfolge ist Tag, dann Teil; so liest auch die CLI. Andere
 * Namen im Ordner gehören nicht zum Journal und bleiben liegen.
 */

/** Die Grenzen des Journals: Tage (der neueste mitgezählt), Bytes aller Dateien, Bytes eines Teils. */
export interface JournalLimits {
  readonly days: number
  readonly bytes: number
  readonly partBytes: number
}

/** 7 Tage und 50 MB (Q33); ein Teil höchstens ein Zehntel, damit Ältestes auch innerhalb eines Tages wegfällt. */
export const JOURNAL_LIMITS: JournalLimits = { days: 7, bytes: 50 * 1024 * 1024, partBytes: 5 * 1024 * 1024 }

/** Eine Datei des Journals: ihr Tag und ihr Teil (ab 1). */
export interface JournalFile {
  readonly day: string
  readonly part: number
}

const NAME = /^(\d{4}-\d{2}-\d{2})(?:\.([1-9]\d{0,5}))?\.jsonl$/

/** Der Tag (UTC) eines Zeitpunkts, als `JJJJ-MM-TT`. */
export function dayOf(at: number): string {
  return new Date(at).toISOString().slice(0, 10)
}

/** Der Name der Datei; der erste Teil eines Tages trägt keine Nummer. */
export function fileName(file: JournalFile): string {
  return file.part === 1 ? `${file.day}.jsonl` : `${file.day}.${file.part}.jsonl`
}

/** Die Datei zu einem Namen, oder `undefined`, wenn er nicht zum Journal gehört. */
export function journalFile(name: string): JournalFile | undefined {
  const match = NAME.exec(name)
  if (!match?.[1]) return undefined
  const part = match[2] === undefined ? 1 : Number(match[2])
  return part === 1 && match[2] !== undefined ? undefined : { day: match[1], part }
}

/** Älter zuerst: nach Tag, dann Teil. */
export function byAge(a: JournalFile, b: JournalFile): number {
  return a.day === b.day ? a.part - b.part : a.day < b.day ? -1 : 1
}

/** Der früheste Tag, der bleibt, wenn `day` der neueste ist. */
function firstKeptDay(day: string, limits: JournalLimits): string {
  return dayOf(Date.parse(`${day}T00:00:00Z`) - (limits.days - 1) * 24 * 60 * 60 * 1000)
}

/**
 * Was wegfällt, wenn `current` die Datei ist, in die jetzt geschrieben wird:
 * Tage vor der Grenze, dann von den ältesten abgeschlossenen Dateien so viele,
 * dass sie zusammen mit einem vollen Teil unter der Grenze in Bytes bleiben.
 * `current` selbst fällt nie weg.
 */
export function toRemove(
  files: readonly (JournalFile & { readonly size: number })[],
  current: JournalFile,
  limits: JournalLimits
): JournalFile[] {
  const oldest = firstKeptDay(current.day, limits)
  const done = files.filter((file) => byAge(file, current) < 0).sort(byAge)
  const removed = done.filter((file) => file.day < oldest)
  const kept = done.filter((file) => file.day >= oldest)
  let size = kept.reduce((sum, file) => sum + file.size, 0)
  for (const file of kept) {
    if (size + limits.partBytes <= limits.bytes) break
    removed.push(file)
    size -= file.size
  }
  return removed
}
