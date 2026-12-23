/**
 * Entscheidungen der Einrichtung (setup-onboarding/01), ohne Dateisystem:
 * welche Vorlage gilt, welche Dateien das erste Feature bekommt, welcher
 * Ticket-Ordner gewählt ist und welche Schritte der Plan zeigt. Der
 * Hauptprozess liest, ruft diese Funktionen und schreibt (`src/main/setup/setup.ts`).
 */
import { childEntry, type EntryPath } from '../brands'
import type { Language } from '../i18n'
import { catalogueTexts, type PromptTextOf } from '../prompts/text-of'
import { stripBom } from '../text-shape'
import { pathProblem, relativePath } from '../workflow/paths'
import { REPO_CONFIG_PATH } from '../workflow/model'
import {
  DEFAULT_TICKET_ROOT,
  SECTION_END,
  SECTION_START,
  SETUP_PATH,
  setupTemplateIds,
  type SetupPlanItem,
  type SetupRootProblem,
  type SetupTemplateId
} from './model'
import { contentItems, type ContentStep, type ResolvedTemplate } from './plan'
import { builtinSetupTemplates, fillSetupPlaceholders, fillSection, firstFeature } from './templates'

/**
 * Alle Vorlagen mit eingesetzten Platzhaltern; eine Benutzervorlage gilt statt
 * der eingebauten. `userTexts`: je Vorlage der gelesene Text der Benutzervorlage.
 * `texts`: die wirksamen Prompttexte für Bausteine (cli-aufrufe/23), sonst die Vorgaben der Sprache.
 */
export function resolveTemplates(
  userTexts: Readonly<Partial<Record<SetupTemplateId, string>>>,
  language: Language,
  project: string,
  tickets: string,
  texts: PromptTextOf = catalogueTexts(language)
): Record<SetupTemplateId, ResolvedTemplate> {
  const entries = setupTemplateIds.map((id) => {
    const builtin = builtinSetupTemplates[id]
    const user = userTexts[id] === undefined ? undefined : stripBom(userTexts[id])
    let text = fillSetupPlaceholders(user ?? builtin.text[language], { project, tickets }, texts)
    if (!text.endsWith('\n')) text += '\n'
    // Ohne Kennzeichen fände eine spätere Einrichtung den Abschnitt nicht wieder.
    if (id === 'agents-section' && !text.includes(SECTION_START)) text = `${SECTION_START}\n${text}${SECTION_END}\n`
    return [
      id,
      { text, source: user === undefined ? 'builtin' : 'user', version: builtin.version } satisfies ResolvedTemplate
    ] as const
  })
  const resolved = Object.fromEntries(entries) as Record<SetupTemplateId, ResolvedTemplate>
  // Die neue Agenten-Datei enthält den Abschnitt, wie ihn `agents-section` ergibt.
  resolved.agents = { ...resolved.agents, text: fillSection(resolved.agents.text, resolved['agents-section'].text) }
  return resolved
}

/**
 * Das erste Feature: nur, wenn der Ticket-Ordner noch keines hat (keinen
 * sichtbaren Unterordner außer dem eigenen eines früheren Laufs). `entries`:
 * der Inhalt des Ticket-Ordners; `undefined`, wenn es ihn nicht gibt oder er
 * sich nicht lesen lässt, `'new'`, wenn er erst angelegt wird (dann ist er leer).
 */
export function firstFeatureFiles(
  root: EntryPath,
  entries: readonly { name: string; kind: string }[] | 'new' | undefined,
  language: Language
): Array<readonly [EntryPath, SetupTemplateId]> {
  const names = firstFeature[language]
  if (entries === undefined) return []
  if (entries !== 'new') {
    const others = entries.filter(
      ({ name, kind }) => !name.startsWith('.') && name !== names.folder && (kind === 'folder' || kind === 'link')
    )
    if (others.length) return []
  }
  const feature = childEntry(root, names.folder)
  const ticket = feature && childEntry(feature, 'issues', names.ticket)
  if (!feature || !ticket) return []
  return [
    [childEntry(feature, 'spec.md'), 'feature-spec'],
    [ticket, 'feature-ticket']
  ]
}

/**
 * Der gewünschte Ticket-Ordner: der aus einer vorhandenen `.minimap/workflow.json`
 * (`locked`, dann fest), sonst die Wahl im Dialog, sonst `.scratch`. Die Form
 * ist geprüft; ob es ihn gibt und wohin er zeigt, prüft der Aufrufer.
 */
export function wantedRoot(
  locked: string | undefined,
  wanted: string | undefined
): { root: EntryPath } | { problem: SetupRootProblem } {
  const value = locked ?? wanted ?? DEFAULT_TICKET_ROOT
  const root = relativePath(value)
  if (root === undefined) return { problem: value.trim() ? (pathProblem(value) ?? 'invalid') : 'invalid' }
  return { root }
}

/** Was ein Plan an Dateien, Ordnern und Vorlagen zeigt. */
interface PlanFacts {
  root: string
  steps: ContentStep[]
  folder: boolean
  workflow: boolean
  templates: Array<{ path: string; action: 'create' | 'skip' }>
}

/** Die Einträge des Plans in der Reihenfolge der Oberfläche. */
export function planItems(plan: PlanFacts): SetupPlanItem[] {
  return [
    ...contentItems(plan.steps),
    { path: plan.root, kind: 'folder', action: plan.folder ? 'skip' : 'create' },
    ...plan.templates.map(({ path, action }): SetupPlanItem => ({ path, kind: 'template', action })),
    { path: REPO_CONFIG_PATH, kind: 'workflow', action: plan.workflow ? 'skip' : 'create' },
    { path: SETUP_PATH, kind: 'record', action: 'create' }
  ]
}
