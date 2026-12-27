/**
 * Das Programm je Anbieter und die Prüfung der Zusatzargumente über `--help`, wie der Teil „Aufruf“ sie braucht
 * (cli-aufrufe/09). Der Vertrag hat beides noch nicht: Das gewählte Programm steht in `providers.executable` nur für
 * Codex (cli-aufrufe/07), und die Vorschau (`cliCalls.preview`) kennt keine Hilfe der CLI, also weder
 * `flag-unknown` noch „nicht prüfbar“. Dieses Modul steht für die Anfragen, die cli-aufrufe/10 dazu braucht
 * (Vorschlag: `cliCalls.program` mit Wählen und Zurücksetzen je Anbieter, und in der Vorschau je Zusatzargument ein
 * Zustand). Die Daten setzt der Clickdummy (`daten.ts`); der Entwurf liest nur.
 */
import { reactive } from 'vue'
import type { ProgramProvider } from '@src/shared/cli-calls/providers'

/** Wie `FoundProgram` und `ProgramReason` des Ports (`main/ports/agent-cli.ts`), dazu Version und Hilfe. */
export interface ProgramView {
  /** Der gewählte Pfad; fehlt: automatisch gesucht. */
  chosen?: string
  /** Der gefundene oder gewählte Pfad, wenn er passt. */
  file?: string
  version?: string
  state: 'ready' | 'program-missing' | 'program-incompatible'
  /** Die Ausgabe von `--help`; fehlt: keine lesbare Hilfe. */
  help?: string
}

export const programs = reactive<Record<ProgramProvider, ProgramView>>({
  claude: { state: 'ready' },
  codex: { state: 'ready' },
  antigravity: { state: 'ready' }
})

/** Was der Dateidialog des Fensters liefert und was „Zurücksetzen“ tut; setzt der Clickdummy. */
export const programActions = {
  choose: async (_provider: ProgramProvider): Promise<void> => {},
  reset: async (_provider: ProgramProvider): Promise<void> => {}
}

export type FlagCheck = 'unknown' | 'unchecked'

/**
 * Je Zusatzargument, das wie ein Flag aussieht, ob die Hilfe es nennt: `unknown` (gäbe beim Start `flag-unknown`),
 * ohne lesbare Hilfe `unchecked`; Werte und bekannte Flags ohne Zustand. `-c schlüssel=wert` prüft keine Hilfe.
 */
export function flagChecks(args: readonly string[], help: string | undefined): (FlagCheck | undefined)[] {
  const known = help === undefined ? undefined : new Set(help.match(/--?[A-Za-z][A-Za-z0-9-]*/g))
  return args.map((arg) => {
    const flag = /^--?[A-Za-z][A-Za-z0-9-]*/.exec(arg)?.[0]
    if (!flag) return undefined
    if (!known) return 'unchecked'
    return known.has(flag) ? undefined : 'unknown'
  })
}
