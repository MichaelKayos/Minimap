/** Die einzelnen Dateien der Zonen; ein Eintrag mit `/` am Ende gilt in `neutralShared` für den ganzen Ordner. */
interface FrameClasses {
  frame: readonly string[]
  common: readonly string[]
  neutralShared: readonly string[]
}
/** `count` ist die Zahl aus der ersten Zeile der Liste, null ohne lesbare Zahl; `lines` sind die Einträge, `strays` andere Zeilen. */
interface FrameList {
  count: number | null
  lines: string[]
  strays: string[]
}
type FrameLists = ReadonlyMap<string, FrameList>
interface Judgement {
  exit: 0 | 1
  added: string[]
  orphaned: { file: string; line: string }[]
  /** Listen mit fehlender oder falscher Zahl, als `<Datei>: <was zu tun ist>`. */
  miscounts: string[]
  /** Listen mit fremdem Namen, Zeilen, die kein Eintrag sind, und doppelte Einträge, als `<Datei>: <was zu tun ist>`. */
  flaws: string[]
  /** Dateien der erlaubten Listen, die es nicht gibt; allein kein Fehler. */
  missing: string[]
  message: string
}

export const FRAME_CONFIG: string
export function parseList(text: string): FrameList
export function readLists(folder: string): Map<string, FrameList>
export function readFrameLists(): Map<string, FrameList>
export function areaFilesOf(lists: FrameLists): string[]
export function frameZones(classes: FrameClasses, areaFiles: readonly string[]): { name: string; patterns: string[] }[]
export function frameConfig(): string
export function judgeFrameImports(found: readonly string[], lists: FrameLists): Judgement
export function judgeFrameRun(
  run: { status: number | null; stdout: string | null },
  lists: FrameLists
): { exit: 0 | 1 | 2; message: string }
export function readStoreImporterLists(): Map<string, FrameList>
export function judgeStoreImporters(found: readonly string[], lists: FrameLists, enforced?: boolean): Judgement
