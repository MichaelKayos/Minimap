/**
 * Naht „Agenten-CLI“ (cli-aufrufe/02, ADR 0045): startet einen fertigen Aufruf aus dem Startdienst
 * (`src/main/cli-calls/`). Umgesetzt in `adapters/platform/agent-cli.ts` über `ClaudeProcess`: Pipes mit der Allowlist
 * über `printClaude`, einmal ausgeführt mit der Umgebung der Plattform über `runClaude`, der Befehl für die PTY über
 * `claudeTerminal` (cli-aufrufe/03). Das Programm finden `AgentPrograms` (Adapter) und `ProgramLookup` im Startdienst
 * (cli-aufrufe/07): ein Pfad je Anbieter, gewählt oder automatisch.
 */
import type { Refused } from '../../shared/file-problem'
import type { ProgramProvider } from '../../shared/cli-calls/overrides'
import type {
  CallPlan,
  CallRequest,
  CallValues,
  ChosenProfile,
  CliCallReason,
  PathOverrides
} from '../../shared/cli-calls/types'
import type { ClaudePrintOptions, ClaudePrintResult, ShellResult, TerminalCommand } from './claude-cli'

/**
 * Ein gefundenes Programm. `shell`: `claude` ist in der Login-Shell kein Programm, sondern etwa ein Alias oder eine
 * Funktion (ADR 0007); dann startet die Plattform über die Shell, und `file` ist nur der Name.
 */
export interface FoundProgram {
  file: string
  shell?: string
}

/** Kein Programm gefunden, oder der gewählte Pfad ist kein passendes (Spec „Gründe“). */
export type ProgramReason = Extract<CliCallReason, 'program-missing' | 'program-incompatible'>

/**
 * Das Programm eines Anbieters für jeden seiner Wege (`ProgramLookup.locate` im Startdienst): gewählt und geprüft,
 * sonst automatisch gefunden. So bekommen es die Adapter vom Zusammenbau.
 */
export type LocateProgram = (provider: ProgramProvider) => Promise<FoundProgram | Refused<ProgramReason>>

/** Die Programmsuche je Anbieter (cli-aufrufe/07), umgesetzt in `adapters/agent-programs/`. */
export interface AgentPrograms {
  /**
   * Ohne `chosen` sucht sie automatisch, jedes Mal neu (Start der App, „Erneut prüfen“): Claude über die Plattform
   * (Login-Shell, `claude.exe` vor `.cmd`), Codex und `agy` in ihren Ordnern. Mit `chosen` nimmt sie den gewählten Pfad,
   * wenn es ihn als Datei gibt; die Plattform startet Claude danach mit ihm.
   */
  find(provider: ProgramProvider, chosen?: string): Promise<FoundProgram | undefined>
  /**
   * Die Ausgabe von `--version` aus der Probe des Katalogs, mit den gespeicherten Abweichungen ihres Wegs
   * (`PROBE_PATHS`); `undefined`, wenn das Programm nicht lief.
   */
  version(provider: ProgramProvider, file: string, overrides?: PathOverrides): Promise<string | undefined>
  /**
   * Die Ausgabe von `--help` aus der Probe des Katalogs für einen Weg (bei Codex die Hilfe seines Unterbefehls, Q14),
   * mit den gespeicherten Abweichungen der Probe; `undefined`, wenn das Programm nicht lief (cli-aufrufe/10).
   */
  help?(provider: ProgramProvider, file: string, path: string, overrides?: PathOverrides): Promise<string | undefined>
  /** Der Stand der Datei, damit eine Prüfung nur nach einer Änderung neu läuft; `undefined`: keine Datei. */
  identity(file: string): Promise<string | undefined>
}

/** Wie ein Aufruf über Pipes läuft; Eingabe und Variablen kommen aus dem Aufruf. */
export type AgentCliOptions = Omit<ClaudePrintOptions, 'stdin' | 'env'>

/** Wie ein Aufruf mit der Umgebung der Plattform einmal läuft; `timing` misst die Teile des Starts. */
export interface AgentRunOptions {
  cwd?: string
  timing?: string
}

export interface AgentCli {
  /** Ob der Port über Pipes starten kann (bei Claude `printClaude`); fehlt es, kann er es. */
  readonly pipes?: boolean
  /** Startet `plan` mit stdin und stdout; ein Exit-Code ungleich 0 ist ein Ergebnis. */
  spawn(plan: CallPlan, options: AgentCliOptions, stdout: (text: string) => void): Promise<ClaudePrintResult>
  /** Führt `plan` einmal mit der Umgebung der Plattform aus; scheitert der Start, wirft es wie `runClaude`. */
  run?(plan: CallPlan, options?: AgentRunOptions): Promise<ShellResult>
  /** Der Befehl für die PTY; die PTY bleibt beim Terminal-Vertrag (ADR 0026). */
  terminal?(plan: CallPlan): TerminalCommand
}

/** Der Startdienst, wie ein Anbieter ihn sieht; der Zusammenbau gibt ihn dem Anbieter. */
export interface CliCalls {
  /** Ob `start` einen Prozess starten kann. */
  readonly pipes: boolean
  /**
   * Die wirksame Abbildung eines Profils mit den gespeicherten Abweichungen (cli-aufrufe/29), wie der nächste Start
   * sie nimmt; für die Prüfungen eines Adapters (Modus und Werkzeuge im `init`). `undefined` wie `profileValues`.
   */
  profile(path: string, chosen: ChosenProfile): CallValues | undefined
  /** Die gespeicherten Abweichungen eines Wegs, wie der nächste Start sie nimmt; für die Pflichtliste von `--help`. */
  overrides(path: string): PathOverrides
  /**
   * Setzt den Aufruf zusammen und startet ihn mit stdin und stdout: Wege `pipe` und Wege `run`, die nur die Allowlist
   * erben (bei Claude `claude -p`); ein Grund, wenn er sich nicht zusammensetzen lässt oder der Weg anders startet.
   */
  start(
    path: string,
    request: CallRequest,
    options: AgentCliOptions,
    stdout: (text: string) => void
  ): Promise<ClaudePrintResult | Refused<CliCallReason>>
  /** Führt einen Weg `run`, der die ganze Umgebung erbt, einmal aus; ohne `run` am Port `path-unsupported`. */
  run(path: string, request: CallRequest, options?: AgentRunOptions): Promise<ShellResult | Refused<CliCallReason>>
  /**
   * Fragt vor einem Befehl für die PTY die Hilfe der CLI, wenn der Weg Zusatzargumente hat (zwischengespeichert);
   * `terminal` prüft sie danach gegen sie (`flag-unknown`). Ohne lesbare Hilfe bleibt es „nicht prüfbar“;
   * `undefined`: nichts zu fragen, der Befehl entsteht ohne Warten.
   */
  terminalHelp(path: string): Promise<void> | undefined
  /** Der Befehl für die PTY eines Wegs `terminal`. */
  terminal(path: string, request: CallRequest): TerminalCommand | Refused<CliCallReason>
}
