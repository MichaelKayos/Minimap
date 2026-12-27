/** Was der Dialog „Neue Session“ zur Wahl stellt und was er zurückgibt. */
import type { ExtensionTarget } from './extension-tools/tools'
import * as v from 'valibot'
import { efforts, type AgentProviderId } from './agent-provider'
import type { ProfileId } from './cli-calls/types'
import type { InstanceId } from './sessions/provider-target'
import type { WorktreeUnavailable } from './git/new-worktree'

/**
 * Die einzige Stelle mit festen Modell-Namen: die Aliase von Claude Code, ihr
 * Eigenname für die Oberfläche (in jeder Sprache gleich) und das Model, auf das
 * der Alias zeigt. Ändert sich mit neuen Modellen.
 */
export const modelAliases = {
  fable: { name: 'Fable', model: 'claude-fable-5-2' },
  opus: { name: 'Opus', model: 'claude-opus-5-5' },
  sonnet: { name: 'Sonnet', model: 'claude-sonnet-5-5' },
  haiku: { name: 'Haiku', model: 'claude-haiku-5-5' }
} as const

export type Model = keyof typeof modelAliases

/** In der Reihenfolge des Dialogs. */
export const models = Object.keys(modelAliases) as readonly Model[]

/** Erlaubt sowohl Claude-Aliase als auch vollständige Modell-IDs mit Bindestrich (z. B. Gemini). */
export const sessionModelSchema = v.union([
  v.picklist(models),
  v.pipe(v.string(), v.nonEmpty(), v.maxLength(120), v.regex(/^[a-zA-Z0-9]+-[a-zA-Z0-9._-]+$/))
])

export type SessionModel = string

export { efforts }

/** In der Reihenfolge des Dialogs: `bypassPermissions` steht unten. */
export const permissionModes = ['manual', 'acceptEdits', 'plan', 'auto', 'dontAsk', 'bypassPermissions'] as const

export type Effort = (typeof efforts)[number]

/**
 * Was die App sich je Umgebung merkt. Fehlt ein Wert, gilt „Standard“: Dann
 * setzt die App keinen Schalter.
 */
export interface NewSessionChoices {
  /** Startordner, relativ zur Umgebung. `''` ist die Umgebung selbst. */
  folder: string
  providerId?: AgentProviderId | undefined
  model?: SessionModel | undefined
  effort?: Effort | undefined
  /**
   * Das Profil des Starts (cli-aufrufe/31, Q16), eines der Profile des Wegs (`startProfiles`); die Abbildung des Wegs
   * setzt den Modus der CLI (`--permission-mode` bei `claude --bg`, `--mode` bei `agy -i`).
   */
  profile?: ProfileId | undefined
}

/**
 * Wo die Session arbeitet (worktree-management/04): in einem neuen Worktree,
 * der von `base` abzweigt, mit dem Ticket (Pfad relativ zur Umgebung) als
 * Besitzer, ohne Ticket dem Feature (Ordnername, worktree-management/05), und
 * `short` als `<kurz>` einer freien Session; oder in einem vorhandenen
 * Worktree der Umgebung. Ohne Angabe im Ordner selbst. Die App merkt sich die
 * Wahl nicht.
 */
export type WorktreeRequest =
  | {
      kind: 'new'
      base: string
      ticket?: string | undefined
      feature?: string | undefined
      short: string
      /** Nur nach expliziter Vorschau für einen Chat. Keine automatische Umbenennung. */
      expected?: { branch: string; path: string }
      /** Der Aufbau zeigt „Worktree wird vorbereitet“ (aus `WorktreeForm.prepares`, worktree-management/06). */
      prepares?: boolean | undefined
    }
  | {
      kind: 'existing'
      path: string
      /**
       * „Ausführen“ (Q34): genau diese Befehle der Vorbereitung hat der Nutzer
       * gerade zugelassen; der Start führt sie im Worktree aus, wenn er noch
       * genau diese nennt, sonst fragt er neu.
       */
      setup?: string[] | undefined
    }

/** Eine Eingabe im Dialog. Name und erste Nachricht merkt sich die App nie. */
export interface NewSessionRequest extends NewSessionChoices {
  /** Automatisch gesetzte Startoptionen gelten nur für diese eine Übergabe. */
  remember?: false | undefined
  name: string
  prompt: string
  worktree?: WorktreeRequest | undefined
  /** Die Instanz des Kontos (mehrere-konten/04); ohne Angabe das Standardkonto des Ordners. Die App merkt sie sich hier nicht. */
  account?: InstanceId | undefined
  /** Das Studio startet die Session für einen Prototyp: Sie bekommt das Werkzeug `report_result` (design-studio/24). */
  studio?: true | undefined
  /**
   * Arbeitsstand-Zugang über lokales MCP (M15, Ticket 69): Nur beim Start einer Claude-Terminal-Session
   * durch Minimap bekommt sie die Datei für `--mcp-config`; der Nutzer wählt es ausdrücklich.
   */
  workContexts?: true | undefined
  /**
   * Die Session baut diese Erweiterung: Sie bekommt den Werkzeugsatz „extensions“ (erweiterungen/17, Q35). Nur aus der
   * Vorlage „Neue Erweiterung“ oder nach Freigabe des Nutzers für diese Session (erweiterungen/13); sonst fehlt es.
   */
  extension?: ExtensionTarget | undefined
}

/**
 * Was der Dialog zur Wahl eines Worktrees braucht. `unavailable`: warum sich
 * keiner wählen lässt, als Wort. `base` und `bases`: die Basis, der
 * ausgecheckte Branch zuerst. `dirty`: Im Hauptordner sind Änderungen nicht
 * committet (`null`: unbekannt). `names`: Name, Branch und Ort eines neuen
 * Worktrees, wenn er jetzt angelegt würde.
 */
export interface WorktreeForm {
  unavailable?: WorktreeUnavailable | undefined
  base?: string | undefined
  bases: string[]
  dirty: boolean
  short: string
  names?: { name: string; branch: string; path: string } | undefined
  /**
   * Gibt es Befehle der Vorbereitung (`.minimap/worktree.json` oder Lockdatei),
   * nach dem Stand des Hauptordners (worktree-management/06)?
   */
  prepares?: boolean | undefined
}

/** Womit der Dialog beginnt. */
export interface NewSessionForm {
  choices: NewSessionChoices
}

/** Die Ordner der Umgebung, relativ zu ihr, die oberen Ebenen zuerst. */
export interface FolderList {
  folders: string[]
  /** `true`: Es gibt mehr Ordner, als die App auflistet. */
  truncated: boolean
}

/**
 * Was ohne Schalter nach den Claude-Einstellungen gälte. Was die App nicht
 * findet, fehlt.
 */
export interface ClaudeDefaults {
  model?: string | undefined
  effort?: string | undefined
  permissionMode?: string | undefined
}
