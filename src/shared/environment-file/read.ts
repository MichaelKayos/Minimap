/**
 * Liest die Frontmatter von `ENVIRONMENT.md` (ADR 0038) mit Valibot: Jedes Feld für sich; ein Feld, das nicht
 * taugt, gilt als nicht gesetzt und steht in `invalid`, ohne die übrigen zu verwerfen. Unbekannte Schlüssel bleiben
 * unbeachtet. Rein, ohne Dateizugriff.
 */
import * as v from 'valibot'
import { parseDocument } from 'yaml'
import { splitHead } from '../frontmatter'
import { isRecord } from '../util/as-object'
import { relativePath } from '../workflow/paths'
import {
  DOC_KEYS,
  ENVIRONMENT_VERSION,
  LIMITS,
  type EnvironmentFields,
  type EnvironmentProblem,
  type FieldKey
} from './model'

const text = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(LIMITS.text))
/** Ein Pfad in der Umgebung, relativ, mit `/`; nie nach oben oder absolut. */
const path = v.pipe(
  v.string(),
  v.trim(),
  v.minLength(1),
  v.maxLength(LIMITS.path),
  v.check((value) => !/^([a-zA-Z]:|[\\/])/.test(value) && !value.split(/[\\/]/).includes('..'))
)
/** Ein Ordner, in den Minimap schreibt: jeder Name darin so, dass ihn auch Windows kennt. */
const folder = v.pipe(
  path,
  v.check((value) => relativePath(value) !== undefined)
)
const setup = v.pipe(v.array(text), v.maxLength(LIMITS.setup))

type Read =
  | { kind: 'ok'; fields: EnvironmentFields; invalid: FieldKey[]; data: Record<string, unknown> }
  | { kind: 'problem'; problem: EnvironmentProblem }

/** Die Daten der Frontmatter als Objekt, oder warum nicht. Aliase gelten als unlesbar. */
function headData(source: string): { data: Record<string, unknown> } | { problem: EnvironmentProblem } {
  const head = splitHead(source)
  if (!head) return { problem: 'no-head' }
  if (head.yaml.length > LIMITS.head) return { problem: 'too-large' }
  if (!head.yaml.trim()) return { data: {} }
  try {
    const document = parseDocument(head.yaml, { uniqueKeys: true })
    if (document.errors.length) return { problem: 'unreadable' }
    const data: unknown = document.toJS({ maxAliasCount: 0 })
    // Nur Kommentare ergeben `null`: eine leere Frontmatter, wie beim Schreiben.
    if (data === null || data === undefined) return { data: {} }
    return isRecord(data) ? { data } : { problem: 'unreadable' }
  } catch {
    return { problem: 'unreadable' }
  }
}

function docsOf(value: unknown): { docs: EnvironmentFields['docs']; ok: boolean } {
  if (value === undefined) return { docs: {}, ok: true }
  if (!isRecord(value)) return { docs: {}, ok: false }
  const docs: EnvironmentFields['docs'] = {}
  let ok = true
  for (const key of DOC_KEYS) {
    if (value[key] === undefined) continue
    const parsed = v.safeParse(path, value[key])
    if (parsed.success) docs[key] = parsed.output
    else ok = false
  }
  return { docs, ok }
}

/** Ein Feld nach seinem Schema; fehlt es, ist es nicht gesetzt und nicht ungültig. */
function field<T>(schema: v.GenericSchema<unknown, T>, value: unknown): { value: T | undefined; ok: boolean } {
  if (value === undefined || value === null) return { value: undefined, ok: true }
  const parsed = v.safeParse(schema, value)
  return parsed.success ? { value: parsed.output, ok: true } : { value: undefined, ok: false }
}

/** Liest den Text der Datei. */
export function readEnvironmentText(source: string): Read {
  const head = headData(source)
  if ('problem' in head) return { kind: 'problem', problem: head.problem }
  const { data } = head
  if (data['version'] !== undefined && data['version'] !== ENVIRONMENT_VERSION) {
    return { kind: 'problem', problem: 'version' }
  }
  const name = field(text, data['name'])
  const backlog = field(path, data['backlog'])
  const whiteboards = field(folder, data['whiteboards'])
  const steps = field(setup, data['setup'])
  const docs = docsOf(data['docs'])
  const invalid: FieldKey[] = []
  if (!name.ok) invalid.push('name')
  if (!docs.ok) invalid.push('docs')
  if (!backlog.ok) invalid.push('backlog')
  if (!whiteboards.ok) invalid.push('whiteboards')
  if (!steps.ok) invalid.push('setup')
  return {
    kind: 'ok',
    fields: {
      name: name.value ?? null,
      docs: docs.docs,
      backlog: backlog.value ?? null,
      whiteboards: whiteboards.value ?? null,
      setup: steps.value ?? []
    },
    invalid,
    data
  }
}

/** Ob die Felder so geschrieben werden dürfen: dieselben Schemas wie beim Lesen. */
export function fieldsValid(fields: EnvironmentFields): boolean {
  const ok = <T>(schema: v.GenericSchema<unknown, T>, value: unknown): boolean =>
    value === null || v.safeParse(schema, value).success
  return (
    ok(text, fields.name) &&
    ok(path, fields.backlog) &&
    ok(folder, fields.whiteboards ?? null) &&
    v.safeParse(setup, fields.setup).success &&
    Object.values(fields.docs).every((value) => v.safeParse(path, value).success)
  )
}
