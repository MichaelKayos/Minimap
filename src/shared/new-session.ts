/** Was der Dialog „Neue Session“ zur Wahl stellt und was er zurückgibt. */

export const models = ['fable', 'opus', 'sonnet', 'haiku'] as const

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

export type Model = (typeof models)[number]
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
  /** Taste, die zusammen mit Enter startet (Cmd bzw. Strg). */
  shortcutModifier: 'metaKey' | 'ctrlKey'
  /** Das Kürzel zum Starten, so wie es beschriftet wird. */
  startShortcut: string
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
