/**
 * Das Planen der Einrichtung (setup-onboarding/01), ohne Dateisystem: Aus dem, was
 * im Ordner liegt, folgt je Datei, ob sie angelegt, um den Minimap-Abschnitt
 * ergänzt oder übersprungen wird. Was ein früherer, abgebrochener Lauf schon
 * genau so geschrieben hat, gilt als `done` und behält in `setup.json` seinen
 * Modus samt Kennzeichen, statt zu `skipped` zu werden.
 */
import { createHash } from 'node:crypto'
import type { Language } from '../../shared/i18n'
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
} from '../../shared/setup/model'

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
  path: string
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

const AGENT_FILES = ['AGENTS.md', 'CLAUDE.md'] as const
/** Die Dateien, die die Einrichtung nur anlegt, wenn sie fehlen, mit ihrer Vorlage. */
const PLAIN_FILES: ReadonlyArray<readonly [string, SetupTemplateId]> = [
  ['GLOSSARY.md', 'glossary'],
  ['docs/agents/issue-tracker.md', 'issue-tracker'],
  ['docs/agents/triage-labels.md', 'triage-labels'],
  ['docs/agents/domain.md', 'domain'],
  ['docs/adr/README.md', 'adr-readme']
]
/** Alle Inhaltsdateien, die die Einrichtung betrachtet. */
export const CONTENT_PATHS = [...AGENT_FILES, ...PLAIN_FILES.map(([path]) => path)]

export const hashText = (text: string): string => `sha256:${createHash('sha256').update(text, 'utf8').digest('hex')}`

/** Das Zeilenende der Datei: CRLF, wenn sie eines hat, sonst LF. */
const lineEnding = (text: string): string => (text.includes('\r\n') ? '\r\n' : '\n')

const withEnding = (text: string, eol: string): string => text.replace(/\r\n/g, '\n').replace(/\n/g, eol)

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
  const eol = lineEnding(existing)
  const written = withEnding(section, eol)
  const body = existing.replace(/^\uFEFF/, '')
  const gap = !body.trim() ? '' : existing.endsWith(eol + eol) ? '' : existing.endsWith(eol) ? eol : eol + eol
  return { text: existing + gap + written, section: written }
}

/** Gibt es den Abschnitt schon genau so, wie die Einrichtung ihn schreiben würde? */
function ownSection(text: string, section: string): string | undefined {
  const found = sectionOf(text)
  return found !== undefined && found === withEnding(section, lineEnding(text)) ? found : undefined
}

interface ContentInput {
  templates: Record<SetupTemplateId, ResolvedTemplate>
  files: Record<string, Probe>
  /** Weitere Dateien, die nur angelegt werden, wenn sie fehlen: das erste Feature. */
  extra?: ReadonlyArray<readonly [string, SetupTemplateId]> | undefined
}

function step(path: string, template: SetupTemplateId, resolved: ResolvedTemplate, action: SetupAction, mode: SetupMode,
  extra: Partial<ContentStep> = {}): ContentStep {
  return { path, template, source: resolved.source, version: resolved.version, action, mode, ...extra }
}

/** Eine Datei, die nur angelegt wird, wenn sie fehlt. */
function plainStep(path: string, template: SetupTemplateId, resolved: ResolvedTemplate, probe: Probe): ContentStep {
  if (probe.kind === 'missing') return step(path, template, resolved, 'create', 'file', { write: resolved.text, hash: hashText(resolved.text) })
  if (probe.kind === 'file' && probe.text === resolved.text) return step(path, template, resolved, 'done', 'file', { hash: hashText(resolved.text) })
  return step(path, template, resolved, 'skip', 'skipped')
}

/**
 * Verweist die Datei schon auf `docs/agents/`, hat sie ihren eigenen Abschnitt
 * für Agenten, etwa ein „Agent skills“ ohne Kennzeichen (setup-onboarding/03). Ein
 * zweiter widerspräche ihm womöglich.
 */
const DOCS_AGENTS = 'docs/agents/'

/** Die vorhandene Agenten-Datei bekommt den Abschnitt, wenn er fehlt. */
function sectionStep(path: string, resolved: ResolvedTemplate, probe: Probe): ContentStep {
  if (probe.kind !== 'file') return step(path, 'agents-section', resolved, 'skip', 'skipped')
  const own = ownSection(probe.text, resolved.text)
  if (own !== undefined) return step(path, 'agents-section', resolved, 'done', 'section', { hash: hashText(own) })
  // Ein anderer, schon vorhandener Abschnitt bleibt, wie er ist, ob mit Kennzeichen oder ohne.
  if (probe.text.includes(SECTION_START) || probe.text.includes(DOCS_AGENTS)) return step(path, 'agents-section', resolved, 'skip', 'skipped')
  const appended = appendSection(probe.text, resolved.text)
  return step(path, 'agents-section', resolved, 'section', 'section', { write: appended.text, before: probe.text, hash: hashText(appended.section) })
}

/**
 * Die Schritte für die Inhaltsdateien, in der Reihenfolge, in der sie
 * geschrieben werden. Fehlen `AGENTS.md` und `CLAUDE.md`, entstehen beide;
 * sonst bekommt die vorhandene (bei beiden `AGENTS.md`) den Abschnitt.
 */
export function planContent({ templates, files, extra = [] }: ContentInput): { agentFile: SetupRecord['agentFile']; steps: ContentStep[] } {
  const probe = (path: string): Probe => files[path] ?? { kind: 'missing' }
  const { agentFile, steps } = agentSteps(templates, probe('AGENTS.md'), probe('CLAUDE.md'))
  for (const [path, template] of [...PLAIN_FILES, ...extra]) steps.push(plainStep(path, template, templates[template], probe(path)))
  return { agentFile, steps }
}

/** Die Agenten-Datei für den Abschnitt, falls es schon eine gibt, und die Schritte für beide. */
function agentSteps(templates: ContentInput['templates'], agents: Probe, claude: Probe): { agentFile: SetupRecord['agentFile']; steps: ContentStep[] } {
  // Was ein früherer Lauf genau so angelegt hat, zählt hier als fehlend.
  const ours = (found: Probe, id: SetupTemplateId): boolean => found.kind === 'file' && found.text === templates[id].text
  const agentsThere = agents.kind !== 'missing' && !ours(agents, 'agents')
  const claudeThere = claude.kind !== 'missing' && !ours(claude, 'claude-import')
  if (!agentsThere && !claudeThere) {
    return {
      agentFile: 'AGENTS.md',
      steps: [
        plainStep('AGENTS.md', 'agents', templates.agents, agents),
        plainStep('CLAUDE.md', 'claude-import', templates['claude-import'], claude)
      ]
    }
  }
  const agentFile = agentsThere ? 'AGENTS.md' : 'CLAUDE.md'
  const steps = [sectionStep(agentFile, templates['agents-section'], agentsThere ? agents : claude)]
  // Die andere wird nicht angelegt; gibt es sie, bleibt sie unberührt.
  const [other, otherProbe, template] = agentsThere
    ? (['CLAUDE.md', claude, 'claude-import'] as const)
    : (['AGENTS.md', agents, 'agents'] as const)
  if (otherProbe.kind !== 'missing') steps.push(step(other, template, templates[template], 'skip', 'skipped'))
  steps.sort((a, b) => AGENT_FILES.indexOf(a.path as 'AGENTS.md') - AGENT_FILES.indexOf(b.path as 'AGENTS.md'))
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

export function setupRecord(appVersion: string, language: Language, agentFile: SetupRecord['agentFile'], steps: ContentStep[]): SetupRecord {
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
