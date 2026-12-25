/**
 * Eine Datei `<id>.md` unter `.minimap/azure-devops/backlog/` (azure-devops/03): ein Work Item als Abbild, mit Herkunft
 * und Prüfsumme im Frontmatter. Der Text hängt nur vom Work Item und der Verbindung ab, nicht von Sprache oder Zeit:
 * Zwei Rechner schreiben dieselbe Datei. Was sich nicht zuordnen lässt, fasst der Abruf nie an.
 */
import { parse, stringify } from 'yaml'
import * as v from 'valibot'
import type { BacklogItem } from '../../shared/azure-devops/backlog'
import { organizationUrl, type AzureConnection } from '../../shared/azure-devops/connection'
import { splitHead } from '../../shared/frontmatter'
import type { Sha256OfText } from '../../shared/text-shape'
import type { WorkItem, WorkItemText } from '../ports/azure-devops'
import { personName, safeHeading, safeValue, shownValue } from './outside-text'

/** Die Fassung der Datei; eine neuere gehört einem neueren Minimap und bleibt stehen. */
const SCHEMA_VERSION = 1

/** Zeilenenden zählen nicht als Änderung: Git schreibt sie beim Auschecken um. */
const unixText = (text: string): string => text.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n')

export const sameText = (one: string, other: string): boolean => unixText(one) === unixText(other)

const present = (key: string, value: string | number | undefined) =>
  value === undefined || value === '' ? {} : { [key]: value }

/**
 * So lang ist ein Kopf höchstens, mit der Zeile der Prüfsumme. Der YAML-Parser braucht bei vielen Schlüsseln, Klammern
 * oder Fehlern ein Mehrfaches der Länge: Bei 64 KB wären es Sekunden. Was `backlogText` schreibt, bleibt immer darunter.
 */
const MAX_HEAD = 8192
const CHECKSUM_LINE = 'checksum: '.length + 64 + 1
/** So lang ist ein Wert im Kopf höchstens; Azure DevOps lässt für Titel und Namen weniger zu. */
const VALUE_LENGTH = 1000

/** Vor dem Filter gekürzt, damit kein maskiertes Zeichen zerfällt. */
const clipped = (text: string, length: number): string =>
  text.length > length ? text.slice(0, length).replace(/[\uD800-\uDBFF]$/, '') : text

/** Der Kopf ohne Prüfsumme, jeder fremde Text höchstens `length` lang. */
function headText(
  item: WorkItem,
  category: string | undefined,
  { organization, project }: AzureConnection,
  length = VALUE_LENGTH
): string {
  const value = (text: string | undefined): string => (text ? safeValue(clipped(text, length)) : '')
  const head = stringify(
    {
      source: 'azure-devops',
      organization,
      project,
      id: item.id,
      title: value(item.title),
      type: value(item.type),
      state: value(item.state),
      ...present('category', value(category)),
      ...present('parent', item.parent),
      // Ob eine Mailadresse darin steht, entscheidet der ganze Name.
      ...present('assigned', item.assigned && personName(item.assigned) && value(item.assigned)),
      ...present('iteration', value(item.iteration)),
      ...present('area', value(item.area)),
      url: `${organizationUrl(organization)}/${encodeURIComponent(project)}/_workitems/edit/${item.id}`,
      revision: item.revision,
      schema_version: SCHEMA_VERSION
    },
    { lineWidth: 0 }
  )
  // Masken und Anführungszeichen machen einen Wert länger: dann alle Werte kürzer.
  const fits = head.length + CHECKSUM_LINE <= MAX_HEAD
  return fits || length < 1 ? head : headText(item, category, { organization, project }, Math.floor(length / 2))
}

/** Der Text der Datei; `category` ist die Kategorie des Zustands, `markdown` macht aus einem Feld Markdown. */
export function backlogText(
  item: WorkItem,
  category: string | undefined,
  connection: AzureConnection,
  tools: { sha256: Sha256OfText; markdown: (field: WorkItemText) => string }
): string {
  const head = headText(item, category, connection)
  const section = (title: string, field: WorkItemText | undefined): string => {
    const text = field && tools.markdown(field)
    return text ? `\n## ${title}\n\n${text}\n` : ''
  }
  const body =
    `\n# ${safeHeading(item.title) || item.id}\n\n> Aus Azure DevOps übernommen\n` +
    section('Beschreibung', item.texts.description) +
    section('Repro Steps', item.texts.reproSteps) +
    section('Abnahmekriterien', item.texts.criteria)
  const sum = tools.sha256(`---\n${head}---\n${body}`)
  return `---\n${head}checksum: ${sum}\n---\n${body}`
}

/** Nummern sind beim Dienst 32 Bit breit; eine größere in einer Datei ließe jede Abfrage nach ihr scheitern. */
const MAX_ID = 2 ** 31 - 1

const idSchema = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(MAX_ID))

/** Ein Wert zum Anzeigen, ohne die Maske aus `safeValue` und nicht länger als ein geschriebener; was kein Text ist, fehlt. */
const shown = v.fallback(
  v.optional(
    v.pipe(
      v.string(),
      // Ein maskiertes Zeichen hat höchstens fünf.
      v.transform((value) => shownValue(value.slice(0, 5 * VALUE_LENGTH)).slice(0, VALUE_LENGTH))
    )
  ),
  undefined
)

const headSchema = v.object({
  source: v.literal('azure-devops'),
  organization: v.string(),
  project: v.string(),
  id: idSchema,
  title: shown,
  type: shown,
  state: shown,
  parent: v.fallback(v.optional(idSchema), undefined),
  assigned: shown,
  iteration: shown,
  area: shown,
  revision: v.fallback(v.optional(v.pipe(v.number(), v.integer())), undefined),
  schema_version: v.literal(SCHEMA_VERSION)
})

/** Eine Datei, die ein Abruf angelegt hat, und woher sie stammt. */
export interface BacklogFile {
  /** Wie es in der Datei steht, zum Anzeigen als Text; alles kann von Hand geändert sein. */
  item: BacklogItem
  connection: AzureConnection
  /** Der Stand des Work Items beim Schreiben; fehlt, wenn dort keine Zahl steht. */
  revision: number | undefined
}

function headOf(yaml: string): v.InferOutput<typeof headSchema> | undefined {
  if (yaml.length > MAX_HEAD) return undefined
  try {
    const head = v.safeParse(headSchema, parse(yaml, { logLevel: 'error' }))
    return head.success ? head.output : undefined
  } catch {
    return undefined
  }
}

/** Die Zeile steht im Frontmatter, also vor jeder gleichen Zeile im Text. */
const CHECKSUM = /^checksum: ([0-9a-f]{64})\n/m
const CONFLICT = /^(?:<{7}|={7}|>{7})(?: |$)/m

/** `undefined`: nicht zuzuordnen, etwa eine fremde Datei, ein Merge-Konflikt, eine neuere Fassung oder ein zu langer Kopf. */
export function readBacklogFile(raw: string, sha256: Sha256OfText): BacklogFile | undefined {
  const text = unixText(raw)
  const head = headOf(splitHead(text)?.yaml ?? '')
  if (!head) return undefined
  const edited = CHECKSUM.exec(text)?.[1] !== sha256(text.replace(CHECKSUM, ''))
  // Code in einem Work Item darf so aussehen; ein Konflikt ändert dagegen immer die Prüfsumme.
  if (edited && CONFLICT.test(text)) return undefined
  const { source: _, schema_version: _version, organization, project, revision, ...item } = head
  return { item: { ...item, edited }, connection: { organization, project }, revision }
}
