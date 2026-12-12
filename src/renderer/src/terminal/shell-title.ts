/**
 * Der Titel einer Shell (terminal/47, Plan `.scratch/terminal/specs/shell.md`,
 * Entscheidungen 11 und 19): aus der Titel-Sequenz (OSC 0/2), sonst „Terminal“
 * und der Ordnername; gleiche Titel ab der zweiten Shell mit Nummer. Reine
 * Logik ohne Vue; die Texte kommen aus dem Katalog.
 */
import { folderName } from './shell-facts'

/** So lang darf ein gesetzter Titel höchstens werden; den Rest kürzt die Anzeige ohnehin. */
export const MAX_TITLE = 200

/**
 * Ein absoluter Windows-Pfad auf eine `.exe`, auch in Anführungszeichen: So
 * nennt ConPTY beim Start das Programm (gemessen mit `powershell.exe` 5.1 und
 * `cmd.exe`, Triage von terminal/47). Das ist kein Titel.
 */
const EXE_PATH = /^"?(?:[a-z]:[\\/]|\\\\)[^"]*\.exe"?$/i

/**
 * Was von einem Titel aus der Sequenz bleibt: ohne Steuerzeichen, Leerraum am
 * Rand und gekürzt. `undefined`: Er gilt als leer (auch nur der Pfad einer `.exe`).
 */
export function cleanTitle(raw: string): string | undefined {
  const text = raw.replace(/\p{Cc}/gu, '').trim()
  if (!text || EXE_PATH.test(text)) return undefined
  return [...text].length > MAX_TITLE ? `${[...text].slice(0, MAX_TITLE - 1).join('')}…` : text
}

/** Was eine Shell für ihren Titel weiß. */
interface TitleFacts {
  /** Der Titel aus der Sequenz, schon bereinigt (`cleanTitle`). */
  title?: string | undefined
  /** „Terminal hier öffnen“: der Ordner relativ zur Umgebung; ohne die Wurzel. */
  startIn?: string | undefined
  /** „Im Terminal öffnen“: der Ordner eines Worktrees, absolut (worktree-management/22). */
  worktree?: string | undefined
  /** Der Startordner als absoluter Pfad, sobald der Hauptprozess ihn nennt. */
  folder?: string | undefined
}

/**
 * Der Ordnername im Titel: der letzte Teil des Ordners aus „Terminal hier
 * öffnen“, sonst der Name des Worktrees, sonst der Name der Umgebung
 * (`rootName`), bis er bekannt ist der des Startordners vom Hauptprozess.
 */
function shownFolder({ startIn, worktree, folder }: TitleFacts, rootName: string | undefined): string {
  return folderName(startIn) || folderName(worktree) || rootName || folderName(folder)
}

/**
 * Wonach gleiche Titel gezählt werden, unabhängig von der Sprache: der gesetzte
 * Titel oder der gezeigte Ordnername. Den kennt die Shell mit dem Namen der
 * Umgebung schon vor der Antwort des Hauptprozesses; so bekommt sie keine
 * zweite Nummer, wenn die kommt.
 */
export function titleKey(shell: TitleFacts, rootName: string | undefined): string {
  return shell.title === undefined ? `folder:${shownFolder(shell, rootName)}` : `title:${shell.title}`
}

/** Die Nummer einer Shell und der Schlüssel, für den sie gilt. */
export interface TitleNumber {
  key: string
  number: number
}

/**
 * Die Nummern gleicher Titel (Entscheidung 19). Eine Shell behält ihre Nummer,
 * solange ihr Schlüssel bleibt; schließt eine, rücken die anderen nicht nach.
 * Eine neue oder umbenannte nimmt die kleinste freie Nummer ihres Schlüssels,
 * in der Reihenfolge der Liste. Die erste ist 1 und trägt keine Nummer.
 */
export function numberTitles(
  previous: ReadonlyMap<string, TitleNumber>,
  shells: readonly { id: string; key: string }[]
): Map<string, TitleNumber> {
  const next = new Map<string, TitleNumber>()
  const used = new Map<string, Set<number>>()
  const take = (key: string, number: number): void => void used.set(key, (used.get(key) ?? new Set()).add(number))
  for (const { id, key } of shells) {
    const kept = previous.get(id)
    if (kept?.key !== key) continue
    next.set(id, kept)
    take(key, kept.number)
  }
  for (const { id, key } of shells) {
    if (next.has(id)) continue
    let number = 1
    while (used.get(key)?.has(number)) number++
    next.set(id, { key, number })
    take(key, number)
  }
  return next
}

/**
 * Die Nummern nach dem Neuladen (Entscheidung 19): Jede Shell aus `seeds`
 * bekommt wieder die Nummer, die der Hauptprozess sich merkte, für ihren
 * Schlüssel von jetzt; es sei denn, die Shell hat schon eine oder eine andere
 * trägt diese Nummer für denselben Schlüssel. Danach behält `numberTitles` sie.
 */
export function seedNumbers(
  previous: ReadonlyMap<string, TitleNumber>,
  seeds: readonly { id: string; key: string; number: number }[]
): Map<string, TitleNumber> {
  const next = new Map(previous)
  const taken = (key: string, number: number): boolean =>
    [...next.values()].some((one) => one.key === key && one.number === number)
  for (const { id, key, number } of seeds) {
    if (next.has(id) || taken(key, number)) continue
    next.set(id, { key, number })
  }
  return next
}

interface TitleTexts {
  title(folder: string): string
  numbered(title: string, number: number): string
}

/** Der Titel, wie Kachel, Feld und Baum ihn zeigen: gesetzt oder „Terminal · Ordner“, ab 2 mit Nummer. */
export function shellTitleText(
  shell: TitleFacts,
  rootName: string | undefined,
  number: number,
  texts: TitleTexts
): string {
  const base = shell.title ?? texts.title(shownFolder(shell, rootName))
  return number > 1 ? texts.numbered(base, number) : base
}

/** Der Startordner relativ zur Umgebung, wie im Clickdummy: „Minimap/src/main“; die Wurzel ist der Name der Umgebung. */
export function startFolderLabel(environmentName: string, startIn: string | undefined): string {
  const inside = startIn?.replaceAll('\\', '/').replace(/^\/+|\/+$/g, '')
  return inside ? `${environmentName}/${inside}` : environmentName
}

/**
 * Der Ordner relativ zur Umgebung aus dem vollen Startordner, etwa nach dem
 * Neuladen (terminal/48: der Hauptprozess nennt nur den vollen Pfad); ohne die
 * Wurzel und ohne einen Ordner außerhalb.
 */
export function startInOf(folder: string | undefined, root: string | undefined): string | undefined {
  if (!folder || !root) return undefined
  const base = root.replace(/[\\/]+$/, '')
  if (!folder.startsWith(base) || !/^[\\/]./.test(folder.slice(base.length))) return undefined
  return folder.slice(base.length + 1).replaceAll('\\', '/')
}

/**
 * Höchstens ein Wechsel je Bild: Ein Programm, das den Titel schnell wechselt,
 * lässt die Kachel nicht springen. `apply` bekommt nur den letzten Titel eines
 * Bildes; `schedule` ist `requestAnimationFrame`.
 */
export function titlePerFrame(
  apply: (title: string) => void,
  schedule: (run: () => void) => unknown
): { push(title: string): void; dispose(): void } {
  let pending: string | undefined
  let waiting = false
  let disposed = false
  return {
    push(title) {
      pending = title
      if (waiting || disposed) return
      waiting = true
      schedule(() => {
        waiting = false
        if (disposed || pending === undefined) return
        const last = pending
        pending = undefined
        apply(last)
      })
    },
    dispose() {
      disposed = true
    }
  }
}
