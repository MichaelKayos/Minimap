// Reine Funktionen für die Wächter der ADR-Nummern (infrastructure/34): kein Dateizugriff,
// damit der Test sie mit Mustern prüfen kann.

export interface AdrFile {
  file: string
  number: string
}

/** Zerlegt einen ADR-Dateinamen `NNNN-titel.md`; alles andere (etwa README.md) ist keine ADR. */
export function parseAdrName(name: string): AdrFile | undefined {
  const match = /^(\d{4})-.+\.md$/.exec(name)
  const number = match?.[1]
  return number ? { file: name, number } : undefined
}

/** Gruppen von Dateinamen, die sich eine Nummer teilen, nach Nummer sortiert. */
export function duplicateGroups(names: readonly string[]): Map<string, string[]> {
  const byNumber = new Map<string, string[]>()
  for (const name of names) {
    const adr = parseAdrName(name)
    if (adr) byNumber.set(adr.number, [...(byNumber.get(adr.number) ?? []), name])
  }
  return new Map([...byNumber].filter(([, files]) => files.length > 1).sort(([a], [b]) => a.localeCompare(b)))
}

/**
 * Abweichungen der Nummern von den erlaubten Ausnahmen, je als Satz:
 * eine Dopplung, die nicht dasteht (auch eine dritte Datei), und eine Ausnahme,
 * deren Datei fehlt oder die keine Dopplung mehr ist.
 */
export function duplicateProblems(names: readonly string[], allowed: readonly string[]): string[] {
  const present = new Set(names)
  const allowedSet = new Set(allowed)
  const problems: string[] = []
  for (const [number, files] of duplicateGroups(names)) {
    const unknown = files.filter((file) => !allowedSet.has(file))
    if (unknown.length > 0) problems.push(`Nummer ${number} ist doppelt vergeben: ${files.join(', ')}`)
  }
  const duplicated = new Set([...duplicateGroups(names).values()].flat())
  for (const file of allowed) {
    if (!present.has(file)) problems.push(`Die Ausnahme ${file} hat keine Datei mehr`)
    else if (!duplicated.has(file)) problems.push(`Die Ausnahme ${file} teilt ihre Nummer nicht mehr`)
  }
  return problems
}

export interface AdrReference {
  /** Der Dateiname der ADR, auf die verwiesen wird. */
  target: string
  line: number
}

/**
 * Verweise auf Dateien `adr/NNNN-titel.md` (auch mit `docs/`, `../` davor) und auf Nachbarn, wie ADRs einander nennen
 * (`](NNNN-titel.md)`), mit ihrer Zeile.
 */
export function adrFileReferences(text: string): AdrReference[] {
  const found: AdrReference[] = []
  text.split('\n').forEach((content, index) => {
    for (const match of content.matchAll(/(?:\badr\/|\]\((?:\.\/)?)(\d{4}-[\p{L}\p{N}_-]+\.md)/gu)) {
      if (match[1]) found.push({ target: match[1], line: index + 1 })
    }
  })
  return found
}

/** Verweise, deren Datei unter `docs/adr/` nicht (mehr) liegt. */
export function deadReferences(text: string, existing: ReadonlySet<string>): AdrReference[] {
  return adrFileReferences(text).filter(({ target }) => !existing.has(target))
}

/** Erwähnungen „ADR 0048“ oder „ADR-0048“, deren Nummer keine ADR trägt. */
export function unknownNumbers(text: string, numbers: ReadonlySet<string>): AdrReference[] {
  const found: AdrReference[] = []
  text.split('\n').forEach((content, index) => {
    for (const match of content.matchAll(/\bADR[ -](\d{4})\b/g)) {
      if (match[1] && !numbers.has(match[1])) found.push({ target: match[1], line: index + 1 })
    }
  })
  return found
}
