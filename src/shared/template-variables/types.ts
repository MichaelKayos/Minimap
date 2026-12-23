/**
 * Die Form einer Vorlagenvariable und der Daten, aus denen ihr Wert kommt
 * (ADR 0046, Spec cli-aufrufe „Vorlagenvariablen“). Eine Variable kommt mit
 * einem Eintrag im Verzeichnis (`registry.ts`) dazu.
 */
import type { Language } from '../i18n'
import type { TemplateVariableMessages } from '../i18n/de/template-variables'
import type { PromptTextOf } from '../prompts/text-of'
import type { Feature, Ticket, WorkflowConfig } from '../workflow/model'

/**
 * Wo eine Variable gilt: je Art der Sitzungsvorlage (`ticket-session` …),
 * die Vorlage „Zusammenführen …“ eines Worktrees (`worktree`), der Schritt
 * jedes Starts im Hauptprozess (`start`, mit Worktree, Git, Umgebung, Datum,
 * Sprache, Anbieter und Modell), die Setup-Vorlagen, der Minimap-Abschnitt
 * in `AGENTS.md` (`setup-agents`) und Zusatzargumente und Zusatzvariablen eines
 * Aufrufs (`cli`, nur Variablen ohne Ticketinhalt, cli-aufrufe/35, Q17). Eine Variable, die in einer Vorlage nicht
 * gilt, bleibt dort stehen wie Unbekanntes; so setzt der Start ein, was die
 * Sitzungsvorlage stehen ließ. Ein `use` bekommt eine Variable nur, wenn jeder
 * Aufrufer dieses `use` ihren Wert mitgibt, sonst würde sie dort leer.
 */
export type TemplateUseId =
  | 'ticket-session'
  | 'feature-session'
  | 'board-session'
  | 'epic-session'
  | 'free-session'
  | 'worktree'
  | 'start'
  | 'setup'
  | 'setup-agents'
  | 'cli'

/** Ein Ort, an dem die Variable gilt; `required`: ohne sie verliert die Vorlage ihren Zweck (Pflichtplatzhalter). */
interface TemplateUse {
  use: TemplateUseId
  required?: true
}

type TemplateVariableContext =
  | 'ticket'
  | 'feature'
  | 'epic'
  | 'session'
  | 'worktree'
  | 'git'
  | 'environment'
  | 'app'
  | 'provider'

/** Ein Ticket als Gegenstand; `path` als Text, weil die Vorschau im Dialog „Neues Ticket“ nur den künftigen Pfad kennt. */
export type PromptTicket = Pick<Ticket, 'type' | 'status' | 'stage' | 'references'> & {
  path: string
  title?: string | undefined
}

/** Ein neues Feature, wie es „Neues Feature“ anlegt; `ticket` ist der Pfad von „Erstes Konzept“. */
export interface PromptFeature {
  title: string
  path: string
  description: string
  ticket?: string | undefined
}

/** Ein Epic als Gegenstand des Prompts (workflow-board/57): `features` sind die nicht eingestellten. */
export interface PromptEpic {
  id: string
  title: string
  description: string
  features: readonly Pick<Feature, 'title' | 'path' | 'hasSpec'>[]
}

/**
 * Die Daten, die der Aufrufer schon hat. Jede Vorlage gibt nur ihren Teil mit:
 * eine Sitzung im Ticket `ticket` und dessen `feature`, „Neue Session“ im Board
 * `feature`, „Neues Feature“ `newFeature`, ein Epic `epic`, eine freie Session
 * `file` (die Erwähnung `@pfad`), ein Worktree `worktree`, die Einrichtung `setup`.
 * Der Start im Hauptprozess gibt `git` (außerhalb eines Worktrees gelesen),
 * `environment`, `date`, `language`, `provider` und `model` mit.
 */
export interface TemplateContext {
  language?: Language | undefined
  config?: WorkflowConfig | undefined
  ticket?: PromptTicket | undefined
  feature?: (Pick<Feature, 'path' | 'hasSpec'> & { title?: string | undefined; epic?: string | undefined }) | undefined
  newFeature?: PromptFeature | undefined
  epic?: PromptEpic | undefined
  file?: string | undefined
  worktree?: { name: string; branch: string; base: string } | undefined
  setup?: { project: string; tickets: string; section?: string | undefined } | undefined
  /** Branch und Basis im Startordner außerhalb eines Worktrees; fehlt ohne Repository. */
  git?: { branch: string; base: string } | undefined
  /** Die Umgebung: Name ihres Ordners und ihr Pfad. */
  environment?: { name: string; path: string } | undefined
  /** Das heutige Datum, ISO (`2026-12-21`). */
  date?: string | undefined
  /** Anbieter der Session (`claude`, `gemini` …). */
  provider?: string | undefined
  /** Das gewählte Modell; fehlt ohne Wahl. */
  model?: string | undefined
  /** Die wirksamen Prompttexte in der Sprache der Vorlage für `{{baustein:…}}` (cli-aufrufe/23); fehlt: Bausteine bleiben stehen. */
  texts?: PromptTextOf | undefined
}

export interface TemplateVariable {
  /** Stabil; auch der Schlüssel der Beschreibung im Katalog. */
  id: string
  /** Beide gelten in jeder Vorlage, gleich in welcher Sprache sie steht. */
  names: { de: string; en: string }
  /** Alte Namen, die weiter gelten. */
  aliases?: readonly string[]
  description: keyof TemplateVariableMessages
  context: TemplateVariableContext
  uses: readonly TemplateUse[]
  /** Nimmt das Zeilenende nach dem Platzhalter mit (der Minimap-Abschnitt in `AGENTS.md`). */
  takesLineEnd?: true
  /** Der Wert; `undefined`: ohne Wert, die Vorlage bekommt dort einen leeren Text. */
  resolve(context: TemplateContext): string | undefined
}

/**
 * Was der Hauptprozess für die Beispielwerte im Katalog der Variablen liest (cli-aufrufe/38): Umgebung, Datum und
 * Branch mit Basis, im Worktree als Worktree. Ticket, Feature, Epic und Konfiguration hat die Oberfläche schon.
 */
export interface TemplateExample {
  environment: { name: string; path: string }
  date: string
  git?: { branch: string; base: string } | undefined
  worktree?: { name: string; branch: string; base: string } | undefined
}
