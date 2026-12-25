/**
 * Der Text einer Release-Datei nach dem Schreiben: eine Änderung an einer gelesenen Datei und eine neue Datei. Ob die
 * Werte taugen, entscheidet dasselbe Lesen wie sonst (`readRelease`) am fertigen Text. Rein, ohne Dateizugriff.
 */
import { splitHead } from '../frontmatter'
import {
  MAX_RELEASE_BYTES,
  type NewRelease,
  type ReleaseChange,
  type ReleaseFields,
  type ReleaseWriteReason
} from './change'
import { withHeadValue, type HeadValue } from './edit'
import { RELEASE_SCHEMA, type ReadRelease, type ReleaseField, type ReleaseProblem } from './model'
import { fitsReleaseNotes, withReleaseNotes } from './notes'
import { readRelease } from './read'
import { isReleaseVersion, releaseFileName } from './version'

type Written = { readonly text: string } | { readonly reason: ReleaseWriteReason }

/** Wie jedes Feld in der Datei heißt. */
const KEYS: Record<keyof ReleaseFields, ReleaseField> = {
  name: 'name',
  plannedReleaseDate: 'planned_release_date',
  releaseDate: 'release_date',
  status: 'status',
  scope: 'scope',
  shipped: 'shipped',
  criteria: 'criteria',
  followUps: 'follow_ups'
}

/** Die geänderten Felder mit ihrem Schlüssel und Wert in der Datei. */
function headValues({ scope, criteria, ...fields }: ReleaseChange['fields']): [ReleaseField, HeadValue][] {
  const values: { [K in keyof ReleaseFields]?: HeadValue | null | undefined } = {
    ...fields,
    scope: scope?.map(({ kind, id }) => ({ [kind]: id })),
    criteria: criteria?.map((one) => ({ ...one }))
  }
  return (Object.keys(KEYS) as (keyof ReleaseFields)[]).flatMap((field) => {
    const value = values[field]
    return value === undefined ? [] : [[KEYS[field], value ?? '']]
  })
}

/**
 * Der Text mit den neuen Werten in der Frontmatter; BOM, Linien und alles darunter bleiben. Beim Veröffentlichen steht
 * auch ein leeres `shipped` da: Nichts ausgeliefert ist eine Aussage, ein fehlender Schlüssel nicht.
 */
function withHead(source: string, values: readonly [ReleaseField, HeadValue][]): string {
  const yaml = splitHead(source)?.yaml
  if (yaml === undefined || values.length === 0) return source
  const before = yaml.replace(/\r\n/g, '\n')
  const releasing = values.some(([key, value]) => key === 'status' && value === 'released')
  const after = values.reduce(
    (text, [key, value]) => withHeadValue(text, key, value, releasing && key === 'shipped'),
    before
  )
  if (after === before) return source
  const from = source.indexOf('\n') + 1
  const eol = source[from - 2] === '\r' ? '\r\n' : '\n'
  return source.slice(0, from) + after.replace(/\n/g, eol) + source.slice(from + yaml.length)
}

const problemsOf = (read: ReadRelease): readonly ReleaseProblem[] =>
  read.state === 'partly-invalid' ? read.problems : []

/** Ob der neue Text taugt: lesbar, kein Problem an einem geänderten Feld und keines, das es vorher nicht gab. */
function accepted(before: ReadRelease, after: ReadRelease, changed: readonly ReleaseField[]): boolean {
  if (after.state === 'invalid') return false
  const known = new Set(problemsOf(before).map((problem) => JSON.stringify(problem)))
  return problemsOf(after).every((problem) => !changed.includes(problem.field) && known.has(JSON.stringify(problem)))
}

const fits = (text: string): boolean => new TextEncoder().encode(text).length <= MAX_RELEASE_BYTES

/** Der Text der Datei `current` nach `change`, oder warum Minimap sie nicht schreibt. Den Stand prüft der Aufrufer. */
export function changedRelease(current: string, change: Omit<ReleaseChange, 'hash'>): Written {
  const { fileName, fields, releaseNotes } = change
  const before = readRelease(fileName, current)
  if (before.state === 'invalid') return { reason: 'invalid-file' }
  const values = headValues(fields)
  const changed = values.map(([key]) => key)
  if (before.release.status === 'released' && changed.some((key) => key !== 'follow_ups')) return { reason: 'released' }
  if (releaseNotes !== undefined && !fitsReleaseNotes(releaseNotes)) return { reason: 'invalid-fields' }
  let text = withHead(current, values)
  if (!accepted(before, readRelease(fileName, text), changed)) return { reason: 'invalid-fields' }
  if (releaseNotes !== undefined) {
    const bodyAt = text.length - before.release.body.length
    text = withReleaseNotes(text, bodyAt, releaseNotes, text.includes('\r\n') ? '\r\n' : '\n')
  }
  return fits(text) ? { text } : { reason: 'invalid-fields' }
}

/** Der Text eines neuen Releases: geplant, mit leerem Umfang und einer Überschrift. */
export function newRelease({ version, name, plannedReleaseDate }: NewRelease): Written {
  if (!isReleaseVersion(version)) return { reason: 'invalid-version' }
  const title = (name ?? '').trim().replace(/\s+/g, ' ')
  const values: [ReleaseField, HeadValue][] = [
    ['version', version],
    ['name', title],
    ['planned_release_date', plannedReleaseDate ?? ''],
    ['release_date', ''],
    ['status', 'planned']
  ]
  const lines = values.map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
  const head = [`schema_version: ${RELEASE_SCHEMA}`, ...lines, 'scope: []'].join('\n')
  const text = `---\n${head}\n---\n\n# ${title ? `${version}: ${title}` : version}\n`
  return readRelease(releaseFileName(version), text).state === 'valid' ? { text } : { reason: 'invalid-fields' }
}
