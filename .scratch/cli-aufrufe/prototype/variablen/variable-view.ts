/**
 * Reine Logik des Reiters „Variablen“ (cli-aufrufe/37): der Katalog aus dem Verzeichnis
 * (`src/shared/template-variables/registry.ts`) in Gruppen je Kontext, mit Namen, Orten und Beispielwert aus dem
 * echten Resolver, und die Variablen im Prompt einer Vorlage als bekannt oder unbekannt. Kein Eintrag hat eigenen
 * Code: Eine neue Variable im Verzeichnis erscheint hier ohne Änderung. Beim Bau (38) nach
 * `src/renderer/src/workflow/template-variables-view.ts`.
 */
import { BAUSTEINE } from '@src/shared/template-variables/bausteine'
import { placeholderPattern } from '@src/shared/template-variables/grammar'
import { templateVariables, variableFor } from '@src/shared/template-variables/registry'
import type { TemplateContext, TemplateUseId, TemplateVariable } from '@src/shared/template-variables/types'
import type { Language } from '@src/shared/i18n'
import type { TemplateEntry } from '@src/shared/workflow/templates'

/** Ein Name, wie er in einer Vorlage steht. */
export const braced = (name: string): string => `{{${name}}}`

/** Der Anker eines Eintrags: `id` und `data-setting` (Sprung wie ein Treffer der Suche in den Einstellungen). */
export const anchorOf = (id: string): string => `variable-${id}`

/** Die Reiter von Einstellungen › Workflow › Vorlagen (Q13). */
export type TemplatesTab = 'templates' | 'prompts' | 'variables'

export type VariableContext = TemplateVariable['context']

/** So viele Zeilen eines Werts stehen da; der Rest als Zahl. */
const VALUE_LINES = 3

export type ExampleValue = { kind: 'empty' } | { kind: 'value'; lines: string[]; more: number }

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

export interface CatalogGroup {
  context: VariableContext
  rows: CatalogRow[]
}

export interface CatalogFilter {
  query: string
  /** Nur Variablen, die hier gelten; leer: alle. */
  use: TemplateUseId | ''
}

/** Der Beispielwert: der Wert des Resolvers, ohne Leerzeilen; leer ohne Wert oder als leerer Text. */
export function exampleOf(variable: TemplateVariable, context: TemplateContext): ExampleValue {
  const value = variable.resolve(context)
  const lines = (value ?? '')
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => line.trim())
  if (!lines.length) return { kind: 'empty' }
  return { kind: 'value', lines: lines.slice(0, VALUE_LINES), more: Math.max(0, lines.length - VALUE_LINES) }
}

const namesOf = (variable: TemplateVariable, language: Language): string[] => {
  const other = language === 'de' ? variable.names.en : variable.names.de
  const first = variable.names[language]
  return first === other ? [first] : [first, other]
}

function matches(variable: TemplateVariable, filter: CatalogFilter, describe: (row: TemplateVariable) => string): boolean {
  if (filter.use && !variable.uses.some((entry) => entry.use === filter.use)) return false
  const query = filter.query.trim().toLowerCase().replace(/^\{\{|\}\}$/g, '')
  if (!query) return true
  const words = [variable.names.de, variable.names.en, ...(variable.aliases ?? []), describe(variable)]
  return words.some((word) => word.toLowerCase().includes(query))
}

/** Die Gruppen in der Folge des Verzeichnisses; eine Gruppe ohne Treffer fällt weg. */
export function catalogGroups(
  context: TemplateContext,
  language: Language,
  filter: CatalogFilter,
  describe: (variable: TemplateVariable) => string
): CatalogGroup[] {
  const groups = new Map<VariableContext, CatalogRow[]>()
  for (const variable of templateVariables) {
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
export const usesInRegistry = (): TemplateUseId[] => [
  ...new Set(templateVariables.flatMap((variable) => variable.uses.map((entry) => entry.use)))
]

/**
 * Wo der Prompt einer Vorlage ersetzt wird: je Einstieg die Sitzungsvorlage, dazu immer der Start, der einsetzt, was
 * die Vorlage stehen ließ. „Prototyp erstellen“ nimmt nur Bausteine.
 */
const USE_OF_ENTRY: Record<TemplateEntry, TemplateUseId | undefined> = {
  ticket: 'ticket-session',
  'bug-ticket': 'ticket-session',
  'new-ticket': 'ticket-session',
  'new-bug': 'ticket-session',
  'auto-ticket': 'ticket-session',
  'auto-bug-ticket': 'ticket-session',
  'new-feature': 'feature-session',
  'feature-session': 'board-session',
  'epic-session': 'epic-session',
  session: 'free-session',
  worktree: 'worktree',
  prototype: undefined
}

export const usesOfEntries = (entries: readonly TemplateEntry[]): TemplateUseId[] => [
  ...new Set([...entries.flatMap((entry) => USE_OF_ENTRY[entry] ?? []), 'start' as const])
]

export type PromptVariable =
  | { name: string; kind: 'variable'; id: string }
  | { name: string; kind: 'baustein' }
  | { name: string; kind: 'unknown' }

/** Die Platzhalter im Prompt, je Name einmal, in der Folge im Text: bekannt (mit Eintrag im Katalog), Baustein, unbekannt. */
export function promptVariables(text: string, entries: readonly TemplateEntry[]): PromptVariable[] {
  const uses = usesOfEntries(entries)
  const seen = new Map<string, PromptVariable>()
  for (const [, name] of text.matchAll(placeholderPattern())) {
    if (!name || seen.has(name)) continue
    const baustein = name.startsWith('baustein:') && Object.hasOwn(BAUSTEINE, name.slice('baustein:'.length))
    const variable = uses.map((use) => variableFor(name, use)).find(Boolean)
    seen.set(
      name,
      baustein
        ? { name, kind: 'baustein' }
        : variable
          ? { name, kind: 'variable', id: variable.id }
          : { name, kind: 'unknown' }
    )
  }
  return [...seen.values()]
}
