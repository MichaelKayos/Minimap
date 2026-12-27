/**
 * Was je Quelldatei feststeht, bevor der Plan Epics, Features und Tickets
 * bildet (`plan.ts`): Stufe, Elternteil und, wo er schon feststeht, der Ausgang.
 * Eine schon importierte Datei behält ihre Stufe für die Hierarchie (ihre
 * Kinder finden über sie Feature und Epic), entsteht aber nicht noch einmal.
 * Schon importiert ist sie, wenn ihr Pfad in `imported_from` steht oder ihre
 * `source_id` an einem Ticket bzw. Feature derselben Stufe (`place`).
 */
import { nameIndex, nameKey, parentLink, type ParentLink } from './links'
import type { ImportMapping } from './mapping'
import { typeTarget } from './mapping'
import type { ImportExisting, ImportOutcome, ImportedPlace, PlannedSource } from './plan-model'
import { fieldValue, importPath, originFields, type ImportEntry } from './source'

type Level = 'epic' | 'feature' | 'ticket'

/**
 * Der Ausgang, der vor der Stufe feststeht: schon importiert, ungültige Frontmatter, übersprungen,
 * doppelter Name, Elternteil nicht gefunden (ein Epic braucht keinen); sonst keiner.
 */
function early(
  level: Level | 'skip',
  link: ParentLink,
  imported: boolean,
  duplicate: boolean,
  invalid: boolean
): ImportOutcome | undefined {
  if (imported) return 'already-imported'
  if (invalid) return 'invalid-frontmatter'
  if (level === 'skip') return 'skipped'
  if (duplicate) return 'duplicate-name'
  const lost = level !== 'epic' && (link.kind === 'missing' || link.kind === 'ambiguous')
  return lost ? 'parent-not-found' : undefined
}

export class Sources {
  readonly level = new Map<ImportEntry, Level>()
  readonly outcome = new Map<ImportEntry, ImportOutcome>()
  readonly link = new Map<ImportEntry, ParentLink>()
  readonly entries: readonly ImportEntry[]
  readonly mapping: ImportMapping
  private readonly existing: ImportExisting

  constructor(entries: readonly ImportEntry[], mapping: ImportMapping, existing: ImportExisting) {
    this.entries = entries
    this.mapping = mapping
    this.existing = existing
    const importedFrom = new Set(existing.importedFrom.map(importPath))
    const index = nameIndex(entries)
    for (const entry of entries) {
      const { level } = typeTarget(mapping, fieldValue(entry, mapping.fields.type))
      const link = parentLink(fieldValue(entry, mapping.fields.parent), index)
      this.link.set(entry, link)
      if (level !== 'skip') this.level.set(entry, level)
      const outcome = early(
        level,
        link,
        importedFrom.has(entry.path) || this.place(entry) !== undefined,
        (index.get(nameKey(entry.name))?.length ?? 0) > 1,
        entry.invalid === true
      )
      if (outcome) this.outcome.set(entry, outcome)
    }
  }

  parentOf = (entry: ImportEntry): ImportEntry | undefined => {
    const link = this.link.get(entry)
    return link?.kind === 'found' ? link.entry : undefined
  }

  levelOf = (entry: ImportEntry): Level | undefined => this.level.get(entry)

  /** Die Kennung der Quelldatei: das erste Feld in `fields.sourceId` mit Wert. */
  sourceId(entry: ImportEntry): string | undefined {
    return this.mapping.fields.sourceId.map((key) => fieldValue(entry, key)).find(Boolean)
  }

  /**
   * Wo ein früherer Import diese Datei abgelegt hat: nach ihrem Pfad, sonst nach
   * ihrer `source_id` unter den Features bzw. Tickets (je nach ihrer Stufe).
   */
  place(entry: ImportEntry): ImportedPlace | undefined {
    const byPath = this.existing.places?.[entry.path]
    if (byPath) return byPath
    const level = this.level.get(entry)
    const id = this.sourceId(entry)
    if (!id || (level !== 'feature' && level !== 'ticket')) return undefined
    const byId = this.existing.sourceIds?.[level]
    return byId && Object.hasOwn(byId, id) ? byId[id] : undefined
  }

  /** Schon importiert: Die Datei entsteht nicht noch einmal. */
  imported(entry: ImportEntry): boolean {
    return this.outcome.get(entry) === 'already-imported'
  }

  /** Die Dateien einer Stufe; ohne `withImported` nur die, die neu entstehen. */
  ofLevel(level: Level, withImported = false): ImportEntry[] {
    return this.entries.filter((entry) => this.level.get(entry) === level && (withImported || !this.imported(entry)))
  }

  /** Setzt den Ausgang nach der Stufe, wenn noch keiner feststeht. */
  settle(entry: ImportEntry, outcome: ImportOutcome): void {
    if (!this.outcome.has(entry)) this.outcome.set(entry, outcome)
  }

  text(entry: ImportEntry, key: string): string {
    return fieldValue(entry, key)
  }

  title(entry: ImportEntry): string {
    return this.text(entry, this.mapping.fields.title).replace(/\s+/g, ' ') || entry.name
  }

  source(entry: ImportEntry): PlannedSource {
    const { title, description } = this.mapping.fields
    const sourceId = this.sourceId(entry)
    return {
      sourcePath: entry.path,
      ...(sourceId ? { sourceId } : {}),
      body: entry.body,
      origin: originFields(entry, [title, description])
    }
  }
}
