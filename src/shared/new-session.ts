/** Was der Dialog „Neue Session“ zur Wahl stellt und was er zurückgibt. */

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

export const efforts = ['low', 'medium', 'high', 'xhigh', 'max'] as const

/** In der Reihenfolge des Dialogs: `bypassPermissions` steht unten. */
export const permissionModes = [
  'manual',
  'acceptEdits',
  'plan',
  'auto',
  'dontAsk',
  'bypassPermissions'
] as const

export type Effort = (typeof efforts)[number]
export type PermissionMode = (typeof permissionModes)[number]

/**
 * Was die App sich je Umgebung merkt. Fehlt ein Wert, gilt „Standard“: Dann
 * setzt die App keinen Schalter.
 */
export interface NewSessionChoices {
  /** Startordner, relativ zur Umgebung. `''` ist die Umgebung selbst. */
  folder: string
  model?: Model | undefined
  effort?: Effort | undefined
  permissionMode?: PermissionMode | undefined
}

/** Eine Eingabe im Dialog. Name und erste Nachricht merkt sich die App nie. */
export interface NewSessionRequest extends NewSessionChoices {
  name: string
  prompt: string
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
