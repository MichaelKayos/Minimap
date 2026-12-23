/**
 * Session-Vorlagen (.scratch/session-templates/spec.md, Abschnitt
 * „Festlegungen für die Umsetzung“): je Vorlage eine Markdown-Datei
 * `<id>.md`, Felder in der Frontmatter, der Prompt als Text darunter. Sie
 * liegen im Ordner unter `.minimap/templates/` (Herkunft `repo`) und im
 * Benutzerdatenordner unter `templates/` (Herkunft `local`); dazu kommt ein
 * eingebauter Satz (Herkunft `builtin`, Ticket 04). Hier nur reine
 * Funktionen: Lesen und Schreiben des Textes, Zusammenführen, Standard und
 * Zielspalte je Einstieg.
 */
import { childEntry, ROOT_ENTRY } from '../brands'
import * as v from 'valibot'
import { agentProviderIdSchema, type AgentProviderId } from '../agent-provider'
import { sessionModelSchema, type SessionModel } from '../new-session'
import { templateAgent, type TemplateAgent } from './template-agent'
import { parsedJson } from './repo-config'
import type { FileProblem } from '../file-problem'
import { toLf } from '../text-shape'
import { MAX_PROMPT_TEMPLATE } from './config'
import { frontmatterField, normalize, readList, scalar, splitMarkdown } from './markdown'
import type { WorkflowConfig } from './model'
import { isReservedName } from './paths'
import type { TemplateUseId } from '../template-variables/types'

/**
 * Die Einstiege, an denen eine Session mit einer Vorlage startet:
 * `ticket` (Ticket-Karte, alle Typen außer `bug`), `bug-ticket` (Karte vom
 * Typ `bug`), `new-ticket`, `new-bug`, `new-feature`, `feature-session`
 * (Knopf „Neue Session“ im Board eines Features), `epic-session` (Menü einer
 * Epic-Karte, workflow-board/57) und `session` (Session ohne
 * Feature: „Neue Session“ im Session-Raster und „Neue Session mit Datei…“ im
 * Explorer, session-templates/07 und 08), `worktree` („Zusammenführen …“
 * an einem Worktree, worktree-management/10) und `prototype` („Prototyp
 * erstellen“ im Studio, design-studio/08: nur dort, nicht in den Auswahlen
 * für `session`).
 * Dazu die Einstiege des Autopiloten (always-on-agents/05),
 * `auto-ticket` für Aufgaben und `auto-bug-ticket` für Bugs. Sie stehen
 * zuletzt, damit die übrigen in Dateien und im Reiter „Vorlagen“ ihre Folge behalten.
 */
export const templateEntries = [
  'ticket',
  'bug-ticket',
  'new-ticket',
  'new-bug',
  'new-feature',
  'feature-session',
  'epic-session',
  'session',
  'worktree',
  'prototype',
  'auto-ticket',
  'auto-bug-ticket'
] as const
export type TemplateEntry = (typeof templateEntries)[number]

/**
 * Wo der Prompt einer Vorlage je Einstieg ersetzt wird (cli-aufrufe/38, Q40): die Art der Sitzungsvorlage; Tickets und
 * Autopilot wie eine Sitzung im Ticket. „Prototyp erstellen“ nimmt nur Bausteine, keinen Ort.
 */
export const USE_OF_ENTRY: Readonly<Record<TemplateEntry, TemplateUseId | undefined>> = {
  ticket: 'ticket-session',
  'bug-ticket': 'ticket-session',
  'new-ticket': 'ticket-session',
  'new-bug': 'ticket-session',
  'new-feature': 'feature-session',
  'feature-session': 'board-session',
  'epic-session': 'epic-session',
  session: 'free-session',
  worktree: 'worktree',
  prototype: undefined,
  'auto-ticket': 'ticket-session',
  'auto-bug-ticket': 'ticket-session'
}

/** Die Orte einer Vorlage mit diesen Einstiegen, je einmal; dazu immer der Start, der einsetzt, was sie stehen ließ. */
export const usesOfEntries = (entries: readonly TemplateEntry[]): TemplateUseId[] => [
  ...new Set([...entries.flatMap((entry) => USE_OF_ENTRY[entry] ?? []), 'start' as const])
]

/**
 * Einstiege, deren Hauptknopf ohne Vorlage startet (spec.md, „Vorgaben für
 * `session`“): Standard ist dort nur eine Vorlage, die ihn ausdrücklich trägt,
 * nie einfach die erste nach ID. Eine markierte ist in der Auswahl
 * vorgewählt; der Hauptknopf bleibt ohne Vorlage.
 */
const explicitDefaultEntries: readonly TemplateEntry[] = ['session']

/** Der Einstieg einer Ticket-Karte: `bug-ticket` für den Typ `bug`, sonst `ticket`; nie einer des Autopiloten. */
export function ticketEntry(ticket: { type: string }): 'ticket' | 'bug-ticket' {
  return ticket.type === 'bug' ? 'bug-ticket' : 'ticket'
}

/** Woher eine Vorlage kommt: aus dem Repository, aus dem Benutzerdatenordner oder eingebaut; in der Folge des Reiters „Vorlagen“. */
export const templateOrigins = ['repo', 'local', 'builtin'] as const
export type TemplateOrigin = (typeof templateOrigins)[number]
/** Was als Datei liegt. */
export type TemplateFileOrigin = Exclude<TemplateOrigin, 'builtin'>

/** Der Ordner der Repo-Vorlagen, relativ zum geöffneten Ordner. */
export const REPO_TEMPLATES_PATH = childEntry(ROOT_ENTRY, '.minimap', 'templates')
/** Der Ordner der lokalen Vorlagen im Benutzerdatenordner der App, neben `workflow.json`. */
export const LOCAL_TEMPLATES_FOLDER = 'templates'

/** Die ID ist der Dateiname ohne `.md`: Kleinbuchstaben, Ziffern, `-`. */
const TEMPLATE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const MAX_TEMPLATE_ID = 60
export const MAX_TEMPLATE_NAME = 80
export const MAX_TEMPLATE_DESCRIPTION = 300
export const MAX_TEMPLATE_PROMPT = MAX_PROMPT_TEMPLATE
/** Länger ist keine Spalten-ID (wie im Vertrag der Workflow-Konfiguration). */
const MAX_COLUMN_ID = 40
/** So viele Vorlagen liest die App je Ordner höchstens. */
export const MAX_TEMPLATES = 200

export interface SessionTemplate {
  agent?: TemplateAgent | undefined
  /** Der Dateiname ohne `.md`. Lokal und Repo gelten bei gleicher ID als dieselbe Vorlage. */
  id: string
  origin: TemplateOrigin
  name: string
  description: string
  /** Wo die Vorlage angeboten wird, in der Folge von `templateEntries`. */
  entries: TemplateEntry[]
  /** Für welche Einstiege sie Standard ist; immer ein Teil von `entries`. */
  defaults: TemplateEntry[]
  /**
   * Wohin ein Ticket beim Start wandert: fehlt (`undefined`) heißt
   * `sessionTarget` der Workflow-Konfiguration, `''` heißt, das Ticket bleibt
   * stehen, sonst eine Spalten-ID (siehe `templateTarget`).
   */
  target?: string | undefined
  /** Optionaler Standard-Anbieter für diese Vorlage (gemini-integration/06). */
  provider?: AgentProviderId | undefined
  /** Optionales Standard-Modell für diese Vorlage (gemini-integration/06). */
  model?: SessionModel | undefined
  /** Der Prompt mit Platzhaltern wie `{{file}}`. */
  prompt: string
  /** Bei Dateien: Kennzeichen des gelesenen Stands, für Schreiben ohne Überschreiben. */
  hash?: string | undefined
}

/** Was in einer Vorlagen-Datei steht: alles außer ID, Herkunft und Kennzeichen. */
export type TemplateContent = Pick<
  SessionTemplate,
  'name' | 'description' | 'entries' | 'defaults' | 'target' | 'provider' | 'model' | 'prompt' | 'agent'
>

/** Eine Datei, die nicht taugt und darum fehlt: ihr Ordner und Name. */
export interface InvalidTemplateFile {
  origin: TemplateFileOrigin
  file: string
}

/**
 * Was der Hauptprozess liest: die Vorlagen beider Ordner getrennt, damit die
 * Oberfläche auch verdeckte Repo-Vorlagen zeigen kann, und die Dateien, die
 * nicht taugen. Zusammengeführt wird mit `mergeTemplates`.
 */
export interface TemplateLists {
  repo: SessionTemplate[]
  local: SessionTemplate[]
  invalid: InvalidTemplateFile[]
}

/** Ergebnis beim Schreiben einer Vorlagen-Datei. */
export type TemplateWriteResult =
  | { kind: 'saved'; template: SessionTemplate }
  /** Die Datei hat sich seit dem gelesenen Stand geändert oder ist verschwunden. Sie bleibt, wie sie ist. */
  | { kind: 'changed' }
  /** Beim Anlegen: Es gibt sie schon. */
  | { kind: 'exists' }
  /** Der Ort führt über einen Verweis aus dem Ordner hinaus, oder die ID taugt nicht. */
  | { kind: 'refused' }
  | ({ kind: 'failed' } & FileProblem)

/** Ergebnis beim Löschen einer Vorlagen-Datei. */
export type TemplateDeleteResult =
  | { kind: 'deleted' }
  | { kind: 'missing' }
  | { kind: 'changed' }
  | { kind: 'refused' }
  | ({ kind: 'failed' } & FileProblem)

/** Was beim Anlegen des eingebauten Satzes mit einer Vorlage geschieht oder geschehen würde. */
export interface SeedEntry {
  id: string
  /** `create`: Die Datei wird angelegt (wurde angelegt); `skip`: Sie bleibt aus, siehe `reason`. */
  action: 'create' | 'skip'
  /**
   * Warum `skip`: `exists` (es gibt dort schon etwas, es bleibt unangetastet),
   * `refused` (der Ort führt über einen Verweis aus dem Ordner hinaus, oder die
   * ID taugt nicht) oder `failed` (Schreiben scheiterte, nur bei `seed…`).
   */
  reason?: 'exists' | 'refused' | 'failed'
  /** Bei `failed`: warum das Schreiben scheiterte. */
  problem?: FileProblem
}

/** Taugt der Text als ID (und damit als Dateiname)? */
export function isTemplateId(id: string): boolean {
  return id.length <= MAX_TEMPLATE_ID && TEMPLATE_ID.test(id) && !isReservedName(id)
}

/** Die ID zu einem Dateinamen `<id>.md`, sonst `undefined`. */
export function templateIdOf(fileName: string): string | undefined {
  const match = /^(.+)\.md$/.exec(fileName)
  return match?.[1] !== undefined && isTemplateId(match[1]) ? match[1] : undefined
}

export const templateFileName = (id: string): string => `${id}.md`

/** Nur bekannte Einstiege, jeder einmal, in fester Folge. */
function entriesOf(values: readonly string[]): TemplateEntry[] {
  return templateEntries.filter((entry) => values.includes(entry))
}

/** Ein einzelner Text der Frontmatter; eine Liste zählt nicht. */
function textField(frontmatter: string, key: string): string | undefined {
  const value = frontmatterField(frontmatter, key)
  return Array.isArray(value) ? undefined : value === undefined ? undefined : scalar(value)
}

/**
 * `target` der Frontmatter: fehlt das Feld, `undefined`; `target: ""` (oder
 * ohne Wert) `''`; sonst die Spalten-ID. Was keine Spalten-ID sein kann, zählt
 * wie ein fehlendes Feld.
 */
function targetOf(frontmatter: string): string | undefined {
  const value = frontmatterField(frontmatter, 'target')
  if (value === undefined || Array.isArray(value)) return undefined
  const text = scalar(value).trim()
  if (!text) return ''
  return text.length <= MAX_COLUMN_ID && !/[\s"']/.test(text) ? text : undefined
}

function validatedField<Schema extends v.GenericSchema>(
  frontmatter: string,
  key: string,
  schema: Schema
): v.InferOutput<Schema> | undefined {
  const raw = textField(frontmatter, key)?.trim()
  if (!raw) return undefined
  const parsed = v.safeParse(schema, raw)
  return parsed.success ? parsed.output : undefined
}

function optionalTemplateFields(frontmatter: string): Pick<SessionTemplate, 'target' | 'provider' | 'model'> {
  const target = targetOf(frontmatter)
  const provider = validatedField(frontmatter, 'provider', agentProviderIdSchema)
  const model = validatedField(frontmatter, 'model', sessionModelSchema)
  return {
    ...(target === undefined ? {} : { target }),
    ...(provider === undefined ? {} : { provider }),
    ...(model === undefined ? {} : { model })
  }
}

/**
 * Liest den Text einer Vorlagen-Datei. `undefined`, wenn sie nicht taugt:
 * ID ungültig, keine Frontmatter, Prompt zu lang. Fehlt der Name, gilt die ID.
 * Unbekannte Einstiege fallen weg, ebenso Standard-Markierungen für
 * Einstiege, an denen die Vorlage nicht angeboten wird.
 */
export function parseTemplate(id: string, origin: TemplateOrigin, markdown: string): SessionTemplate | undefined {
  if (!isTemplateId(id)) return undefined
  const { frontmatter, body } = splitMarkdown(normalize(markdown))
  if (frontmatter === undefined) return undefined
  const prompt = body.replace(/^\n+/, '').replace(/\s+$/, '')
  if (prompt.length > MAX_TEMPLATE_PROMPT) return undefined
  const rawAgent = frontmatterField(frontmatter, 'agent')
  const agent = rawAgent === undefined ? undefined : v.safeParse(templateAgent, parsedJson(scalar(rawAgent)))
  if (agent && !agent.success) return undefined
  const entries = entriesOf(readList(frontmatterField(frontmatter, 'entries')))
  const defaults = entriesOf(readList(frontmatterField(frontmatter, 'default'))).filter((entry) =>
    entries.includes(entry)
  )
  return {
    id,
    origin,
    name: (textField(frontmatter, 'name') ?? '').trim().slice(0, MAX_TEMPLATE_NAME) || id,
    description: (textField(frontmatter, 'description') ?? '').trim().slice(0, MAX_TEMPLATE_DESCRIPTION),
    entries,
    defaults,
    ...optionalTemplateFields(frontmatter),
    ...(agent && { agent: agent.output }),
    prompt
  }
}

const quoted = (text: string): string => JSON.stringify(text)

function listLines(key: string, values: readonly string[]): string {
  return values.length ? `${key}:\n${values.map((value) => `  - ${value}`).join('\n')}` : `${key}: []`
}

/** Der Prompt, wie er in die Datei kommt: LF, ohne Leerzeilen davor und Leerraum dahinter. */
export const cleanPrompt = (prompt: string): string => toLf(prompt).replace(/^\n+/, '').replace(/\s+$/, '')

/**
 * Der Text der Datei: Felder in fester Folge, Texte in doppelten
 * Anführungszeichen, Listen als `- …`-Zeilen, `target` nur, wenn es gesetzt
 * ist. Darunter der Prompt, mit Zeilenende am Schluss. `parseTemplate` liest
 * ihn unverändert zurück.
 */
export function serializeTemplate(template: TemplateContent): string {
  const entries = entriesOf(template.entries)
  const lines = [
    `name: ${quoted(template.name.trim())}`,
    `description: ${quoted(template.description.trim())}`,
    listLines('entries', entries),
    listLines(
      'default',
      entriesOf(template.defaults).filter((entry) => entries.includes(entry))
    ),
    ...(template.target === undefined ? [] : [`target: ${quoted(template.target)}`]),
    ...(template.provider === undefined ? [] : [`provider: ${quoted(template.provider)}`]),
    ...(template.model === undefined ? [] : [`model: ${quoted(template.model)}`]),
    ...(template.agent ? ['agent: ' + JSON.stringify(template.agent)] : [])
  ]
  const prompt = cleanPrompt(template.prompt)
  return `---\n${lines.join('\n')}\n---\n\n${prompt ? `${prompt}\n` : ''}`
}

const byId = (a: SessionTemplate, b: SessionTemplate): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/**
 * Die Vorlagen aus Dateien, nach ID: Hat eine lokale dieselbe ID wie eine aus
 * dem Repository, gilt die lokale. Der eingebaute Satz kommt nicht hierher,
 * sondern nur als Ersatz in `templatesFor` und `defaultFor`.
 */
export function mergeTemplates(repo: readonly SessionTemplate[], local: readonly SessionTemplate[]): SessionTemplate[] {
  const merged = new Map<string, SessionTemplate>()
  for (const template of repo) merged.set(template.id, template)
  for (const template of local) merged.set(template.id, template)
  return [...merged.values()].sort(byId)
}

/** Repo-Vorlagen, die eine lokale gleicher ID verdeckt. */
export function shadowedTemplates(
  repo: readonly SessionTemplate[],
  local: readonly SessionTemplate[]
): SessionTemplate[] {
  const ids = new Set(local.map(({ id }) => id))
  return repo.filter(({ id }) => ids.has(id))
}

/**
 * Die Vorlagen, die ein Einstieg anbietet, nach ID. Bietet keine Datei-Vorlage
 * ihn an (auch wenn es gar keine Dateien gibt), gelten die eingebauten
 * (`builtin`, Ticket 04), damit kein Einstieg leer bleibt.
 */
export function templatesFor(
  templates: readonly SessionTemplate[],
  entry: TemplateEntry,
  builtin: readonly SessionTemplate[] = []
): SessionTemplate[] {
  const offers = (template: SessionTemplate): boolean => template.entries.includes(entry)
  const files = templates.filter((template) => template.origin !== 'builtin' && offers(template))
  return (files.length ? files : builtin.filter(offers)).slice().sort(byId)
}

/**
 * Die Standard-Vorlage eines Einstiegs: die angebotene mit `default` für ihn;
 * tragen ihn mehrere, die lokale, dann die erste nach ID. Trägt ihn keine, die
 * erste angebotene nach ID, außer bei `session` (`explicitDefaultEntries`):
 * dort keine. `undefined`, wenn der Einstieg nichts anbietet.
 */
export function defaultFor(
  templates: readonly SessionTemplate[],
  entry: TemplateEntry,
  builtin: readonly SessionTemplate[] = []
): SessionTemplate | undefined {
  const offered = templatesFor(templates, entry, builtin)
  const marked = offered.filter(({ defaults }) => defaults.includes(entry))
  return (
    marked.find(({ origin }) => origin === 'local') ??
    marked[0] ??
    (explicitDefaultEntries.includes(entry) ? undefined : offered[0])
  )
}

/**
 * Die Spalte, in die ein Ticket beim Start mit dieser Vorlage wandert, oder
 * `''`: Es bleibt stehen. Fehlt `target` oder nennt es eine Spalte, die es
 * nicht gibt, gilt `sessionTarget` der Workflow-Konfiguration.
 */
export function templateTarget(
  template: Pick<SessionTemplate, 'target'>,
  config: Pick<WorkflowConfig, 'columns' | 'sessionTarget'>
): string {
  const { target } = template
  if (target === '') return ''
  if (target !== undefined && config.columns.some(({ id }) => id === target)) return target
  return config.sessionTarget
}
