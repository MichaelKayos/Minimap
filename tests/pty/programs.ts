/**
 * Die abstrakten Programme der PTY-Konformitätssuite (testarchitektur/15, architecture/58) und was
 * sie ausgeben. Jeder Treiber bildet sie auf sich ab: der echte Unix-Adapter auf
 * `/bin/sh`, die Schleifen-Treiber auf `scriptedProcess`, das Fake-PTY auf
 * Aufrufe von `output` und `exit`. Die Beschreibung steht in
 * `fixtures/pty/conformance-cases.json`.
 */
export type ConformanceProgram =
  | { kind: 'sleep' | 'echo-input' | 'stubborn' | 'size-report' | 'missing' | 'unopenable' | 'never-starts' }
  | { kind: 'exit'; code: number }
  | { kind: 'print'; text: string; code: number }
  | { kind: 'repeat'; text: string; times: number }
  | { kind: 'split-utf8'; text: string }
  | { kind: 'cut'; text: string; at: number }
  | { kind: 'show-launch'; args: string[]; probe: string }
  /**
   * Ein Kindprozess (terminal/74): Das Programm startet ein Kind, das still
   * weiterläuft, meldet `child <PID>` mit Zeilenumbruch und wartet bis zum
   * Beenden; für `tree()` am Port.
   */
  | { kind: 'child' }
  /**
   * Ein Prozessbaum (terminal/25): Die Shell startet einen Prozess, der hangup
   * und terminate ignoriert, und meldet `survivor <PID>`: in eigener Gruppe (wie
   * ein Job), in ihrer (wie `claude` hinter der Login-Shell), `orphan` am
   * Terminal, aber ohne Elternteil (`( cmd & )`), oder `detached` in eigener
   * Sitzung ohne Terminal, gestartet von einem Kind, das weiterläuft (wie der
   * Hintergrunddienst von Claude Code, solange `claude --bg` läuft).
   * `stubborn`: Die Shell selbst ignoriert hangup und terminate.
   */
  | {
      kind: 'tree'
      root: 'cooperative' | 'stubborn'
      survivor: 'own-group' | 'same-group' | 'orphan' | 'detached'
    }

/** Was `show-launch` ausgibt: jedes Argument, dann Arbeitsordner und `MINIMAP_PROBE`, je in eckigen Klammern. */
export function launchReport(args: readonly string[], cwd: string, probe: string): string {
  return [...args, cwd, probe].map((part) => `[${part}]`).join('')
}

/** Je Art eines Programms eine Funktion; so bildet ein Treiber die Programme ohne lange Verzweigung ab. */
export type ProgramHandlers<A extends unknown[], R> = {
  [K in ConformanceProgram['kind']]: (program: ConformanceProgram & { kind: K }, ...rest: A) => R
}

/** Ruft die Funktion zur Art von `program`. */
export function byKind<A extends unknown[], R>(
  handlers: ProgramHandlers<A, R>,
  program: ConformanceProgram,
  ...rest: A
): R {
  const handle = handlers[program.kind] as (program: ConformanceProgram, ...rest: A) => R
  return handle(program, ...rest)
}

/** Kein feststehender Text. */
const unknownText = (): undefined => undefined

/** Je Art, was sie ungestört ausgibt (Tabelle statt Verzweigung). */
const printedBy: ProgramHandlers<[cwd: string], string | undefined> = {
  print: ({ text }) => text,
  'split-utf8': ({ text }) => text,
  cut: ({ text }) => text,
  repeat: ({ text, times }) => text.repeat(times),
  'show-launch': ({ args, probe }, cwd) => launchReport(args, cwd, probe),
  'echo-input': unknownText,
  exit: unknownText,
  missing: unknownText,
  'never-starts': unknownText,
  'size-report': unknownText,
  sleep: unknownText,
  stubborn: unknownText,
  tree: unknownText,
  child: unknownText,
  unopenable: unknownText
}

/** Der Text, den das Programm ausgibt, wenn es ungestört läuft; `undefined`, wenn das nicht feststeht. */
export function printed(program: ConformanceProgram, cwd: string): string | undefined {
  return byKind(printedBy, program, cwd)
}
