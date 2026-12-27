/**
 * Reine Logik des Reiters „Variablen“ in Einstellungen › Workflow › Vorlagen (cli-aufrufe/38, Clickdummy 37): der
 * Katalog aus dem Verzeichnis (`src/shared/template-variables/registry.ts`) in Gruppen je Kontext, mit Namen, Orten und
 * Beispielwert aus dem echten Resolver, der Kontext der Beispielwerte aus der aktuellen Umgebung und die Variablen im
 * Prompt einer Vorlage. Kein Eintrag hat eigenen Code: Eine neue Variable im Verzeichnis erscheint ohne Änderung.
 */
import { BAUSTEINE } from '../../../shared/template-variables/bausteine'
import { placeholderPattern } from '../../../shared/template-variables/grammar'
import { templateVariables } from '../../../shared/template-variables/registry'
import type {
  PromptEpic,
  TemplateContext,
  TemplateExample,
  TemplateUseId,
  TemplateVariable
} from '../../../shared/template-variables/types'
import type { Language } from '../../../shared/i18n'
import type { Feature, Ticket, WorkflowConfig } from '../../../shared/workflow/model'
import { usesOfEntries, type TemplateEntry } from '../../../shared/workflow/templates'
import { anchorOf } from './templates-tabs'

/** Ein Name, wie er in einer Vorlage steht. */
export const braced = (name: string): string => `{{${name}}}`

type VariableContext = TemplateVariable['context']
type Registry = readonly TemplateVariable[]

/** So viele Zeilen eines Werts stehen da; der Rest als Zahl. */
const VALUE_LINES = 3

type ExampleValue = { kind: 'empty' } | { kind: 'value'; lines: string[]; more: number }

export interface CatalogRow {
  id: string
  anchor: string
  /** Erst der Name in der Sprache der App, dann der andere, wenn er abweicht. */
  names: string[]
  aliases: readonly string[]
  description: TemplateVariable['description']
  uses: TemplateVariable['uses']
  value: ExampleValue
}

interface CatalogGroup {
  context: VariableContext
  rows: CatalogRow[]
}

interface CatalogFilter {
  query: string
  /** Nur Variablen, die hier gelten; leer: alle. */
  use: TemplateUseId | ''
}

/**
 * Was ein Ort an Gegenständen mitgibt; Konfiguration, Sprache, Git, Umgebung, Datum und Anbieter gibt jeder. So zeigt
 * `name` im Ticket den Titel des Features, nicht den des Epics, obwohl der Kontext beide trägt (Q40).
 */
const SUBJECTS = ['ticket', 'feature', 'newFeature', 'epic', 'file'] as const satisfies (keyof TemplateContext)[]
const SUBJECTS_AT: Record<TemplateUseId, readonly (typeof SUBJECTS)[number][]> = {
  'ticket-session': ['ticket', 'feature'],
  'feature-session': ['newFeature', 'feature'],
  'board-session': ['feature'],
  'epic-session': ['epic'],
  'free-session': ['file'],
  worktree: [],
  start: [],
  setup: [],
  'setup-agents': [],
  cli: []
}

/** Der Kontext, wie ihn dieser Ort mitgäbe. */
function contextAt(use: TemplateUseId, context: TemplateContext): TemplateContext {
  const narrowed: TemplateContext = { ...context }
  for (const subject of SUBJECTS) if (!SUBJECTS_AT[use].includes(subject)) delete narrowed[subject]
  return narrowed
}

function valueOf(text: string | undefined): ExampleValue {
  const lines = (text ?? '')
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => line.trim())
  if (!lines.length) return { kind: 'empty' }
  return { kind: 'value', lines: lines.slice(0, VALUE_LINES), more: Math.max(0, lines.length - VALUE_LINES) }
}

/**
 * Der Beispielwert: der Wert des Resolvers am ersten Ort der `uses` (Ticket vor Feature vor Epic, Q40), ohne
 * Leerzeilen; ergibt er dort nichts, der nächste Ort; sonst „leer“.
 */
export function exampleOf(variable: TemplateVariable, context: TemplateContext): ExampleValue {
  for (const { use } of variable.uses) {
    const value = valueOf(variable.resolve(contextAt(use, context)))
    if (value.kind === 'value') return value
  }
  return { kind: 'empty' }
}

const namesOf = (variable: TemplateVariable, language: Language): string[] => {
  const other = language === 'de' ? variable.names.en : variable.names.de
  const first = variable.names[language]
  return first === other ? [first] : [first, other]
}

function matches(
  variable: TemplateVariable,
  filter: CatalogFilter,
  describe: (row: TemplateVariable) => string
): boolean {
  if (filter.use && !variable.uses.some((entry) => entry.use === filter.use)) return false
  const query = filter.query
    .trim()
    .toLowerCase()
    .replace(/^\{\{|\}\}$/g, '')
  if (!query) return true
  const words = [variable.names.de, variable.names.en, ...(variable.aliases ?? []), describe(variable)]
  return words.some((word) => word.toLowerCase().includes(query))
}

/** Die Gruppen in der Folge des Verzeichnisses; eine Gruppe ohne Treffer fällt weg. */
export function catalogGroups(
  context: TemplateContext,
  language: Language,
  filter: CatalogFilter,
  describe: (variable: TemplateVariable) => string,
  registry: Registry = templateVariables
): CatalogGroup[] {
  const groups = new Map<VariableContext, CatalogRow[]>()
  for (const variable of registry) {
    if (!matches(variable, filter, describe)) continue
    const rows = groups.get(variable.context) ?? []
    rows.push({
      id: variable.id,
      anchor: anchorOf(variable.id),
      names: namesOf(variable, language),
      aliases: variable.aliases ?? [],
      description: variable.description,
      uses: variable.uses,
      value: exampleOf(variable, context)
    })
    groups.set(variable.context, rows)
  }
  return [...groups].map(([group, rows]) => ({ context: group, rows }))
}

/** Die Orte, die im Verzeichnis vorkommen, in seiner Folge: die Auswahl des Filters. */
export const usesInRegistry = (registry: Registry = templateVariables): TemplateUseId[] => [
  ...new Set(registry.flatMap((variable) => variable.uses.map((entry) => entry.use)))
]

/** Woraus der Kontext der Beispielwerte entsteht: die Antwort des Hauptprozesses und die Stores der Oberfläche. */
interface ExampleSources {
  main?: TemplateExample | undefined
  config?: WorkflowConfig | undefined
  tickets: readonly Ticket[]
  features: readonly Feature[]
  /** Das gewählte Ticket (offen im Board); ohne bleiben Ticket, Feature und Epic leer. */
  ticketPath?: string | undefined
  language: Language
  provider?: string | undefined
}

/** Das Epic des Features mit seinen nicht eingestellten Features, wie beim Start einer Session im Epic. */
function epicOf(id: string, config: WorkflowConfig | undefined, features: readonly Feature[]): PromptEpic | undefined {
  const listed = config?.epics.find((one) => one.id === id)
  if (!listed) return undefined
  const members = features.filter((one) => one.epic === id && !one.sunset)
  return { id, title: listed.title, description: listed.description, features: members }
}

/** Der eine Kontext aller Gruppen (Q40); kein Modell gewählt, keine Einrichtung im Gang. */
export function exampleContext(sources: ExampleSources): TemplateContext {
  const { main, config, language } = sources
  const ticket = sources.tickets.find((one) => one.path === sources.ticketPath)
  const feature = ticket && sources.features.find((one) => one.id === ticket.feature)
  return {
    language,
    config,
    provider: sources.provider,
    ...(main && {
      environment: main.environment,
      date: main.date,
      git: main.git,
      worktree: main.worktree,
      ...(config && { setup: { project: main.environment.name, tickets: config.root } })
    }),
    ...(ticket && { ticket }),
    ...(feature && { feature }),
    ...(feature?.epic && { epic: epicOf(feature.epic, config, sources.features) })
  }
}

type PromptVariable =
  | { name: string; kind: 'variable'; id: string }
  | { name: string; kind: 'elsewhere'; id: string }
  | { name: string; kind: 'baustein' }
  | { name: string; kind: 'unknown' }

const isBaustein = (name: string): boolean =>
  name.startsWith('baustein:') && Object.hasOwn(BAUSTEINE, name.slice('baustein:'.length))

/** Die Variable zu einem Namen (de, en oder Alias), gleich wo sie gilt. */
const variableNamed = (name: string, registry: Registry): TemplateVariable | undefined =>
  registry.find(({ names, aliases }) => names.de === name || names.en === name || aliases?.includes(name))

/**
 * Die Platzhalter im Prompt, je Name einmal, in der Folge im Text: bekannt (gilt an einem Einstieg der Vorlage oder
 * beim Start), gilt hier nicht (das Verzeichnis kennt sie, nur nicht hier, Q35), Baustein, unbekannt.
 */
export function promptVariables(
  text: string,
  entries: readonly TemplateEntry[],
  registry: Registry = templateVariables
): PromptVariable[] {
  const uses = usesOfEntries(entries)
  const seen = new Map<string, PromptVariable>()
  for (const [, name] of text.matchAll(placeholderPattern())) {
    if (!name || seen.has(name)) continue
    const variable = isBaustein(name) ? undefined : variableNamed(name, registry)
    seen.set(
      name,
      isBaustein(name)
        ? { name, kind: 'baustein' }
        : !variable
          ? { name, kind: 'unknown' }
          : variable.uses.some(({ use }) => uses.includes(use))
            ? { name, kind: 'variable', id: variable.id }
            : { name, kind: 'elsewhere', id: variable.id }
    )
  }
  return [...seen.values()]
}

/** Die Orte, die wie ein Einstieg der Vorlagen heißen: die fünf Sitzungsvorlagen und der Worktree. */
const ENTRY_OF_USE = {
  'ticket-session': 'ticket',
  'feature-session': 'new-feature',
  'board-session': 'feature-session',
  'epic-session': 'epic-session',
  'free-session': 'session',
  worktree: 'worktree'
} as const satisfies Partial<Record<TemplateUseId, TemplateEntry>>

type EntryUse = keyof typeof ENTRY_OF_USE
const isEntryUse = (use: TemplateUseId): use is EntryUse => Object.hasOwn(ENTRY_OF_USE, use)

/** Ein Ort als Wort: wie sein Einstieg, sonst ein eigenes Wort (Start, Einrichtung, Agenten-Datei, Aufruf). */
export const useLabel = (
  use: TemplateUseId,
  entryNames: Readonly<Record<TemplateEntry, string>>,
  own: Readonly<Record<Exclude<TemplateUseId, EntryUse>, string>>
): string => (isEntryUse(use) ? entryNames[ENTRY_OF_USE[use]] : own[use])
