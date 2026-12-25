/**
 * Was ein Befehl des Projekt-Kits ist (geteilte-domaene/10). Ein neuer Befehl ist ein Modul unter `commands/` und eine
 * Zeile in `commands/index.ts`; Aufruf, `--json`, Exit-Code und `needsMinimap` macht `run.ts` für alle gleich.
 */
import type { ParseArgsConfig } from 'node:util'
import type { Problem, ProjectFiles } from './files'

/** Was ohne Minimap fehlt: `what` für Programme, `name` und `why` für Menschen. */
export interface Need {
  what: string
  name: string
  why: string
}

/** Die Antwort: `data` für `--json`, `text` für Menschen (als Markdown lesbar). */
export interface Answer {
  data: Record<string, unknown>
  text: string
  /** Dateien, die sich nicht lesen ließen; mit einer davon endet der Befehl mit 1. */
  problems?: Problem[]
  /** Was zu dem hinzukommt, das immer fehlt (`ALWAYS_NEEDS`). */
  needsMinimap?: Need[]
  /** Nennt auch der Text, wofür Minimap nötig ist? `--json` nennt es immer (E254). */
  showsNeeds?: boolean
  /** Endet auch ohne Unlesbares mit 1, etwa `spur --streng` bei einer Lücke. */
  failed?: boolean
}

/** Ein falscher Aufruf, als Satz (Exit 2). */
export interface Misuse {
  misuse: string
  /** Der Aufruf des Befehls (`callOf`), wenn es ihn gibt; der Text nennt ihn darunter. */
  call?: string
}

export interface Call {
  /** Die Angaben hinter dem Befehl. */
  args: string[]
  /** Der Wert einer Option mit Text. */
  text(option: string): string | undefined
  /** Ist der Schalter gesetzt? */
  has(option: string): boolean
}

/** Was jeder Befehl bekommt. */
interface Context {
  files: ProjectFiles
  /** Der Text der laufenden Datei, für `version`. */
  kit: string
  commands: readonly Command[]
}

export interface Command {
  name: string
  /** Die Angaben hinter dem Namen, wie in der Hilfe. */
  usage: string
  purpose: string
  /** Wie viele Angaben er braucht und höchstens nimmt. */
  arguments: readonly [min: number, max: number]
  options: NonNullable<ParseArgsConfig['options']>
  run(call: Call, context: Context): Answer | Misuse
}

/** Wie der Befehl aufgerufen wird, wie in der Hilfe. */
export const callOf = ({ name, usage }: Pick<Command, 'name' | 'usage'>): string => `${name} ${usage}`.trim()
