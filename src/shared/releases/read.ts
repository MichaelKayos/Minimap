/**
 * Liest den Text einer Release-Datei mit Valibot, jedes Feld und jeden Eintrag für sich (D11): Was nicht taugt, gilt
 * als nicht gesetzt und steht in `problems`, das Übrige bleibt. Unbekannte Schlüssel bleiben unbeachtet. Rein, ohne
 * Dateizugriff.
 */
import * as v from 'valibot'
import { parseDocument } from 'yaml'
import { splitHead } from '../frontmatter'
import { isRecord } from '../util/as-object'
import {
  RELEASE_SCHEMA,
  RELEASE_STATUSES,
  type ReadRelease,
  type Release,
  type ReleaseCriterion,
  type ReleaseField,
  type ReleaseInvalidReason,
  type ReleaseProblem
} from './model'
import { releaseDay, releaseText, scopeEntry, ticketId } from './values'
import { isReleaseVersion, versionOfFile } from './version'

/** So viele Zeichen darf die Frontmatter haben; darüber gilt die Datei als nicht lesbar. */
export const MAX_RELEASE_HEAD = 256 * 1024

const status = v.picklist(RELEASE_STATUSES)
const list = v.array(v.unknown())

/** Mit `ticket` oder `done`, nie mit beiden; ohne beide ist das Kriterium offen (Festlegung 10). */
const criterion = v.pipe(
  v.object({ title: releaseText, ticket: v.nullish(ticketId), done: v.nullish(v.boolean()) }),
  v.check(({ ticket, done }) => typeof ticket !== 'string' || typeof done !== 'boolean'),
  v.transform(({ title, ticket, done }): ReleaseCriterion =>
    typeof ticket === 'string' ? { title, ticket } : { title, done: done ?? false }
  )
)

/** Die Daten der Frontmatter, oder warum nicht. Aliase und doppelte Schlüssel gelten als ungültiges YAML. */
function headOf(source: string): { data: Record<string, unknown>; body: string } | { reason: ReleaseInvalidReason } {
  const head = splitHead(source)
  if (!head) return { reason: 'no-frontmatter' }
  if (head.yaml.length > MAX_RELEASE_HEAD) return { reason: 'unreadable' }
  try {
    const document = parseDocument(head.yaml, { uniqueKeys: true })
    if (document.errors.length) return { reason: 'invalid-yaml' }
    // Eine leere Frontmatter ergibt `null`.
    const data: unknown = document.toJS({ maxAliasCount: 0 }) ?? {}
    return isRecord(data) ? { data, body: head.body } : { reason: 'invalid-yaml' }
  } catch {
    return { reason: 'invalid-yaml' }
  }
}

/** Liest Felder aus `data` und sammelt, was nicht taugt. */
function fieldReader(data: Record<string, unknown>) {
  const problems: ReleaseProblem[] = []

  /** Fehlt das Feld oder ist es leer (`release_date: ""`), ist es nicht gesetzt und kein Problem. */
  function field<T>(key: ReleaseField, schema: v.GenericSchema<unknown, T>): T | undefined {
    const value = data[key]
    if (value === undefined || value === null || value === '') return undefined
    const parsed = v.safeParse(schema, value)
    if (parsed.success) return parsed.output
    problems.push({ field: key, problem: 'invalid' })
    return undefined
  }

  /** Eine Liste, jeder Eintrag für sich. */
  function entries<T>(key: ReleaseField, schema: v.GenericSchema<unknown, T>): T[] {
    return (field(key, list) ?? []).flatMap((value, entry) => {
      const parsed = v.safeParse(schema, value)
      if (parsed.success) return [parsed.output]
      problems.push({ field: key, problem: 'invalid-entry', entry })
      return []
    })
  }

  return { problems, field, entries }
}

/** Eine neuere Fassung weist `readRelease` als Ganzes ab; jeder andere fremde Wert ist nur ein ungültiges Feld. */
const schemaVersion = v.literal(RELEASE_SCHEMA)
const newerSchema = v.pipe(v.number(), v.gtValue(RELEASE_SCHEMA))

/** Alle Felder außer der Version, die schon geprüft ist. */
function fieldsOf(data: Record<string, unknown>, version: string, body: string) {
  const { problems, field, entries } = fieldReader(data)
  field('schema_version', schemaVersion)
  const release: Release = {
    version,
    name: field('name', releaseText),
    plannedReleaseDate: field('planned_release_date', releaseDay),
    releaseDate: field('release_date', releaseDay),
    status: field('status', status) ?? 'planned',
    scope: entries('scope', scopeEntry),
    shipped: entries('shipped', ticketId),
    criteria: entries('criteria', criterion),
    followUps: entries('follow_ups', ticketId),
    body
  }
  const reported = problems.some((one) => one.field === 'release_date')
  if (release.status === 'released' && release.releaseDate === undefined && !reported) {
    problems.push({ field: 'release_date', problem: 'missing' })
  }
  return { release, problems }
}

/**
 * Liest eine Release-Datei.
 * @param fileName - Der Name mit `.md`, ohne Ordner; die Version muss ihm gleichen (D4).
 * @param source - Der Text der Datei; `undefined`, wenn sie sich nicht lesen ließ oder zu groß ist.
 */
export function readRelease(fileName: string, source: string | undefined): ReadRelease {
  if (source === undefined) return { state: 'invalid', reason: 'unreadable' }
  const head = headOf(source)
  if ('reason' in head) return { state: 'invalid', reason: head.reason }
  const { data, body } = head
  if (v.is(newerSchema, data['schema_version'])) return { state: 'invalid', reason: 'newer-schema' }
  const version = data['version']
  if (!isReleaseVersion(version)) return { state: 'invalid', reason: 'invalid-version' }
  if (version !== versionOfFile(fileName)) return { state: 'invalid', reason: 'version-mismatch' }
  const { release, problems } = fieldsOf(data, version, body)
  return problems.length ? { state: 'partly-invalid', release, problems } : { state: 'valid', release }
}
