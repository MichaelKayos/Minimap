/**
 * Das Planen der Einrichtung (setup-onboarding/01), ohne Dateisystem: Aus dem, was
 * im Ordner liegt, folgt je Datei, ob sie angelegt, um den Minimap-Abschnitt
 * ergänzt oder übersprungen wird. Was ein früherer, abgebrochener Lauf schon
 * genau so geschrieben hat, gilt als `done` und behält in `setup.json` seinen
 * Modus samt Kennzeichen, statt zu `skipped` zu werden. Das Kennzeichen
 * rechnet der Aufrufer (`hash`, siehe `setupHash` in `text-shape`).
 */
import { childEntry, ROOT_ENTRY, type EntryPath } from '../brands'
import type { Language } from '../i18n'
import { setupShape, stripBom } from '../text-shape'
import {
  SECTION_END,
  SECTION_START,
  SETUP_VERSION,
  type SetupAction,
  type SetupFileEntry,
  type SetupMode,
  type SetupPlanItem,
  type SetupRecord,
  type SetupSource,
  type SetupTemplateId
} from './model'

/** Was an einem Pfad liegt: nichts, eine lesbare Textdatei oder etwas, das die Einrichtung nicht anfasst. */
export type Probe = { kind: 'missing' } | { kind: 'file'; text: string } | { kind: 'other' }

/** Eine Vorlage mit eingesetzten Platzhaltern. */
export interface ResolvedTemplate {
  text: string
  source: SetupSource
  version: number
}

/** Ein Schritt für eine Inhaltsdatei. */
export interface ContentStep {
  path: EntryPath
  template: SetupTemplateId
  source: SetupSource
  version: number
  action: SetupAction
  mode: SetupMode
  /** Bei `create`: der ganze Inhalt. Bei `section`: der neue Inhalt der Datei; `before` ist der gelesene. */
  write?: string
  before?: string
  /** Das Kennzeichen für `setup.json`: des Geschriebenen, bei `section` nur des Abschnitts. */
  hash?: string
}

const AGENTS = childEntry(ROOT_ENTRY, 'AGENTS.md')
const CLAUDE = childEntry(ROOT_ENTRY, 'CLAUDE.md')
const AGENT_FILES = [AGENTS, CLAUDE]
const DOCS = childEntry(ROOT_ENTRY, 'docs')
/** Die Dateien, die die Einrichtung nur anlegt, wenn sie fehlen, mit ihrer Vorlage. */
const PLAIN_FILES: ReadonlyArray<readonly [EntryPath, SetupTemplateId]> = [
  [childEntry(ROOT_ENTRY, 'GLOSSARY.md'), 'glossary'],
  [childEntry(DOCS, 'agents', 'issue-tracker.md'), 'issue-tracker'],
  [childEntry(DOCS, 'agents', 'triage-labels.md'), 'triage-labels'],
  [childEntry(DOCS, 'agents', 'domain.md'), 'domain'],
  [childEntry(DOCS, 'adr', 'README.md'), 'adr-readme']
]
/** Alle Inhaltsdateien, die die Einrichtung betrachtet. */
export const CONTENT_PATHS = [...AGENT_FILES, ...PLAIN_FILES.map(([path]) => path)]

/** Das Kennzeichen einer Datei für `setup.json`. */
type Hash = (text: string) => string

/** Der Text mit dem Zeilenende von `file` (`setupShape`: CRLF, wenn sie eines hat, sonst LF). */
const withEndingOf = (text: string, file: string): string => setupShape.reshape(text, setupShape.shapeOf(file))

/** Der Minimap-Abschnitt einer Datei, samt Zeilenende danach, oder `undefined`, wenn er fehlt. */
export function sectionOf(text: string): string | undefined {
  const start = text.indexOf(SECTION_START)
  if (start < 0) return undefined
  const end = text.indexOf(SECTION_END, start)
  if (end < 0) return text.slice(start)
  let stop = end + SECTION_END.length
  if (text.startsWith('\r\n', stop)) stop += 2
  else if (text.startsWith('\n', stop)) stop += 1
  return text.slice(start, stop)
}

/**
 * Hängt den Abschnitt an, mit dem Zeilenende der Datei und einer Leerzeile
 * davor. Ein BOM am Anfang bleibt, wo es ist. `section`: der Abschnitt, wie er
 * in der Datei steht.
 */
export function appendSection(existing: string, section: string): { text: string; section: string } {
  const eol = setupShape.shapeOf(existing).eol
  const written = setupShape.reshape(section, { bom: false, eol })
  const body = stripBom(existing)
  const gap = !body.trim() ? '' : existing.endsWith(eol + eol) ? '' : existing.endsWith(eol) ? eol : eol + eol
  return { text: existing + gap + written, section: written }
}

/** Gibt es den Abschnitt schon genau so, wie die Einrichtung ihn schreiben würde? */
function ownSection(text: string, section: string): string | undefined {
  const found = sectionOf(text)
  return found !== undefined && found === withEndingOf(section, text) ? found : undefined
}

interface ContentInput {
  templates: Record<SetupTemplateId, ResolvedTemplate>
  files: Record<string, Probe>
  /** Das Kennzeichen für `setup.json`. */
  hash: Hash
  /** Weitere Dateien, die nur angelegt werden, wenn sie fehlen: das erste Feature. */
  extra?: ReadonlyArray<readonly [EntryPath, SetupTemplateId]> | undefined
}

function step(
  path: EntryPath,
  template: SetupTemplateId,
  resolved: ResolvedTemplate,
  action: SetupAction,
  mode: SetupMode,
  extra: Partial<ContentStep> = {}
): ContentStep {
  return { path, template, source: resolved.source, version: resolved.version, action, mode, ...extra }
}

/** Eine Datei, die nur angelegt wird, wenn sie fehlt. */
function plainStep(
  hash: Hash,
  path: EntryPath,
  template: SetupTemplateId,
  resolved: ResolvedTemplate,
  probe: Probe
): ContentStep {
  if (probe.kind === 'missing')
    return step(path, template, resolved, 'create', 'file', { write: resolved.text, hash: hash(resolved.text) })
  if (probe.kind === 'file' && probe.text === resolved.text)
    return step(path, template, resolved, 'done', 'file', { hash: hash(resolved.text) })
  return step(path, template, resolved, 'skip', 'skipped')
}

/**
 * Verweist die Datei schon auf `docs/agents/`, hat sie ihren eigenen Abschnitt
 * für Agenten, etwa ein „Agent skills“ ohne Kennzeichen (setup-onboarding/03). Ein
 * zweiter widerspräche ihm womöglich.
 */
const DOCS_AGENTS = 'docs/agents/'

/** Die vorhandene Agenten-Datei bekommt den Abschnitt, wenn er fehlt. */
function sectionStep(hash: Hash, path: EntryPath, resolved: ResolvedTemplate, probe: Probe): ContentStep {
  if (probe.kind !== 'file') return step(path, 'agents-section', resolved, 'skip', 'skipped')
  const own = ownSection(probe.text, resolved.text)
  if (own !== undefined) return step(path, 'agents-section', resolved, 'done', 'section', { hash: hash(own) })
  // Ein anderer, schon vorhandener Abschnitt bleibt, wie er ist, ob mit Kennzeichen oder ohne.
  if (probe.text.includes(SECTION_START) || probe.text.includes(DOCS_AGENTS))
    return step(path, 'agents-section', resolved, 'skip', 'skipped')
  const appended = appendSection(probe.text, resolved.text)
  return step(path, 'agents-section', resolved, 'section', 'section', {
    write: appended.text,
    before: probe.text,
    hash: hash(appended.section)
  })
}

/**
 * Die Schritte für die Inhaltsdateien, in der Reihenfolge, in der sie
 * geschrieben werden. Fehlen `AGENTS.md` und `CLAUDE.md`, entstehen beide;
 * sonst bekommt die vorhandene (bei beiden `AGENTS.md`) den Abschnitt.
 */
export function planContent({ templates, files, hash, extra = [] }: ContentInput): {
  agentFile: SetupRecord['agentFile']
  steps: ContentStep[]
} {
  const probe = (path: string): Probe => files[path] ?? { kind: 'missing' }
  const { agentFile, steps } = agentSteps(templates, hash, probe(AGENTS), probe(CLAUDE))
  for (const [path, template] of [...PLAIN_FILES, ...extra])
    steps.push(plainStep(hash, path, template, templates[template], probe(path)))
  return { agentFile, steps }
}

/** Die Agenten-Datei für den Abschnitt, falls es schon eine gibt, und die Schritte für beide. */
function agentSteps(
  templates: ContentInput['templates'],
  hash: Hash,
  agents: Probe,
  claude: Probe
): { agentFile: SetupRecord['agentFile']; steps: ContentStep[] } {
  // Was ein früherer Lauf genau so angelegt hat, zählt hier als fehlend.
  const ours = (found: Probe, id: SetupTemplateId): boolean =>
    found.kind === 'file' && found.text === templates[id].text
  const agentsThere = agents.kind !== 'missing' && !ours(agents, 'agents')
  const claudeThere = claude.kind !== 'missing' && !ours(claude, 'claude-import')
  if (!agentsThere && !claudeThere) {
    return {
      agentFile: 'AGENTS.md',
      steps: [
        plainStep(hash, AGENTS, 'agents', templates.agents, agents),
        plainStep(hash, CLAUDE, 'claude-import', templates['claude-import'], claude)
      ]
    }
  }
  const [agentFile, agentPath, agentProbe] = agentsThere
    ? (['AGENTS.md', AGENTS, agents] as const)
    : (['CLAUDE.md', CLAUDE, claude] as const)
  const steps = [sectionStep(hash, agentPath, templates['agents-section'], agentProbe)]
  // Die andere wird nicht angelegt; gibt es sie, bleibt sie unberührt.
  const [other, otherProbe, template] = agentsThere
    ? ([CLAUDE, claude, 'claude-import'] as const)
    : ([AGENTS, agents, 'agents'] as const)
  if (otherProbe.kind !== 'missing') steps.push(step(other, template, templates[template], 'skip', 'skipped'))
  steps.sort((a, b) => AGENT_FILES.indexOf(a.path) - AGENT_FILES.indexOf(b.path))
  return { agentFile, steps }
}

/** Die Zeilen des Dialogs für die Inhaltsdateien. */
export const contentItems = (steps: ContentStep[]): SetupPlanItem[] =>
  steps.map(({ path, action, template, source }) => ({ path, kind: 'content', action, template, source }))

/** Ein Eintrag für `setup.json`. Schlüssel in fester Folge, damit Diffs klein bleiben. */
function entryOf({ template, version, source, mode, hash }: ContentStep): SetupFileEntry {
  return mode === 'skipped' || !hash
    ? { template, templateVersion: version, source, mode: 'skipped' }
    : { template, templateVersion: version, source, mode, hash }
}

export function setupRecord(
  appVersion: string,
  language: Language,
  agentFile: SetupRecord['agentFile'],
  steps: ContentStep[]
): SetupRecord {
  return {
    version: SETUP_VERSION,
    minimap: appVersion,
    language,
    agentFile,
    files: Object.fromEntries(steps.map((step) => [step.path, entryOf(step)]))
  }
}

/** Der Text von `setup.json`: zwei Leerzeichen, Zeilenende am Schluss, ohne Datum. */
export const setupRecordText = (record: SetupRecord): string => `${JSON.stringify(record, null, 2)}\n`
