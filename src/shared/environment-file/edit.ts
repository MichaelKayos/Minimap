/**
 * Schreibt die Felder von `ENVIRONMENT.md` (ADR 0038) zurück, ohne den Rest anzufassen: Text unter der
 * Frontmatter, unbekannte Schlüssel, Kommentare, Reihenfolge, BOM und Zeilenenden bleiben. Geändert wird das
 * YAML-Dokument selbst, nicht neu geschrieben. Dazu der Text einer neuen Datei. Rein, ohne Dateizugriff.
 */
import { isMap, isSeq, type Document } from 'yaml'
import { splitHead } from '../frontmatter'
import { readYamlHead } from '../yaml-head'
import { DOC_KEYS, ENVIRONMENT_VERSION, type EnvironmentFields, type FieldKey } from './model'

const eolOf = (source: string): string => (source.includes('\r\n') ? '\r\n' : '\n')

/** Ein Wert des Dokuments als einfacher Wert, Listen und Abschnitte als JSON. */
const plain = (node: unknown): unknown => (isSeq(node) || isMap(node) ? node.toJSON() : node)

/** Setzt einen Wert oder entfernt den Schlüssel, wenn es keinen gibt. Gleiche Werte bleiben, wie sie stehen. */
function put(document: Document, path: string[], value: unknown): void {
  const isEmpty = (it: unknown): boolean => it === null || it === undefined || (Array.isArray(it) && it.length === 0)
  const now = plain(document.getIn(path))
  const empty = isEmpty(value)
  if (empty ? isEmpty(now) : JSON.stringify(now) === JSON.stringify(value)) return
  if (empty) document.deleteIn(path)
  else document.setIn(path, value)
}

/** Wo jedes Feld im Dokument steht und welchen Wert es bekommt. */
const placed = (fields: EnvironmentFields): [FieldKey, string[], unknown][] => [
  ['name', ['name'], fields.name],
  ['backlog', ['backlog'], fields.backlog],
  ['whiteboards', ['whiteboards'], fields.whiteboards],
  ['setup', ['setup'], fields.setup],
  ...DOC_KEYS.map((key): [FieldKey, string[], unknown] => ['docs', ['docs', key], fields.docs[key] ?? null])
]

/** Das Dokument, wenn es sich lesen lässt und ein Abschnitt (oder leer) ist. */
function documentOf(yaml: string): Document | undefined {
  const document = readYamlHead(yaml, { ignore: 'warnings' })?.document
  return document && (document.contents === null || isMap(document.contents)) ? document : undefined
}

/** Ein `docs`, das kein Abschnitt ist (leer oder ein Wort), weicht den Pfaden, die der Nutzer setzt. */
function dropUnlessMap(document: Document): void {
  if (document.has('docs') && !isMap(document.get('docs', true))) document.delete('docs')
}

/** Ein `docs` ohne Einträge fällt weg. */
function dropEmptyDocs(document: Document): void {
  const docs: unknown = document.get('docs', true)
  if (isMap(docs) && docs.items.length === 0) document.delete('docs')
}

/**
 * Die Felder im YAML-Text. `undefined`, wenn der Text sich nicht als Dokument lesen lässt. Felder in `keep` bleiben,
 * wie sie stehen: ein ungültig gelesenes Feld, das der Nutzer nicht gesetzt hat, löscht Minimap nicht.
 */
function editedYaml(yaml: string, fields: EnvironmentFields, keep: readonly FieldKey[] = []): string | undefined {
  const document = documentOf(yaml)
  if (!document) return undefined
  if (!document.has('version')) document.set('version', ENVIRONMENT_VERSION)
  if (!keep.includes('docs')) dropUnlessMap(document)
  for (const [key, path, value] of placed(fields)) {
    if (value !== undefined && !keep.includes(key)) put(document, path, value)
  }
  dropEmptyDocs(document)
  return document.toString({ lineWidth: 0 }).replace(/\n$/, '')
}

/**
 * Der Text der Datei mit diesen Feldern. `undefined`, wenn ihre Frontmatter fehlt oder sich nicht lesen lässt:
 * Dann schreibt Minimap nicht, damit nichts verloren geht.
 */
export function withFields(
  source: string,
  fields: EnvironmentFields,
  keep: readonly FieldKey[] = []
): string | undefined {
  const head = splitHead(source)
  if (!head) return undefined
  const yaml = editedYaml(head.yaml, fields, keep)
  if (yaml === undefined) return undefined
  const eol = eolOf(source)
  const bom = source.startsWith('\uFEFF') ? '\uFEFF' : ''
  const block = yaml === '' ? '' : yaml.replace(/\n/g, eol) + eol
  return `${bom}---${eol}${block}---${eol}${head.body}`
}

/** Der Text einer neuen Datei: die Frontmatter mit den Feldern und ein Titel. */
export function newEnvironmentText(fields: EnvironmentFields, title: string): string {
  const yaml = editedYaml('', fields) ?? ''
  return `---\n${yaml}\n---\n\n# ${title}\n`
}
