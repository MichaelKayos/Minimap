/**
 * Der Verlauf fürs Handy in fester Größe (remote-control/09): das Ende, Älteres seitenweise. Ein Transkript kann viele
 * MB groß sein; hinaus geht nur, was eine Seite fasst, und ohne Pfade des Rechners.
 */
import type { RemoteHistory } from './index'
import type { HistoryEntry } from '../session'
import { shortened } from '../util/cut-text'

/** So viele Einträge und Zeichen (als JSON) hat eine Seite höchstens; ein Eintrag allein darf darüber liegen. */
export const PAGE_ENTRIES = 100
export const PAGE_CHARS = 60_000
/** So viel zeigt das Handy von einer Nachricht. */
export const MESSAGE_CHARS = 20_000

/** Womit ein voller Pfad beginnt, auch hinter `=`, `file://`, `-I` oder Anführungszeichen. Adressen (`https://…`) und `~/…` nicht. */
const START = /(?:file:\/\/|(?<=(?:^|\s)-[a-z])|(?<![\w.~/\\-]))/.source
/** Ein Teil eines Pfads ohne Leerzeichen, außer maskiert oder in Anführungszeichen. */
const PART = /(?:\\[\s"'`;|&<>()]|"[^"]*"|'[^']*'|[^\s"'`;|&<>()\\/])+/.source
/** Mit Laufwerk darf vor dem nächsten Trenner auch ein Leerzeichen stehen: `cmd` nimmt solche Pfade ohne Anführungszeichen. */
const DRIVE = /[a-z]:[\\/]+(?:[^"'`;|&<>()\\/:]+[\\/]+)+[^\s"'`;|&<>()\\/]*/.source
const PLAIN = String.raw`(?:[a-z]:[\\/]|\\\\|\/(?!\/))(?:${PART}[\\/]+)+(?:${PART})?`
const QUOTED = /(?<quote>["'`])(?<inner>(?:\\[^]|(?!\k<quote>)[^])*)(?<end>\k<quote>|$)/.source
const quotedOrPath = new RegExp(`${QUOTED}|${START}(?:${DRIVE}|${PLAIN})`, 'gi')
/** In Anführungszeichen reicht der Pfad bis an ihr Ende. */
const pathToEnd = new RegExp(String.raw`${START}(?:[a-z]:[\\/]|\\\\|\/(?!\/))[^\\/]+[\\/][^]*`, 'i')
const wholePath = /^(?:file:\/\/)?(?:[a-z]:[\\/]|\\\\|\/(?!\/))[^\\/]+[\\/]/i

const lastPart = (path: string): string =>
  '…/' + path.slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1)

/**
 * Von einem vollen Pfad bleibt der letzte Teil: `/home/ich/notizen/a.md` wird zu `…/a.md`. Wo ein Pfad in
 * Anführungszeichen endet, ist nicht sicher; dann verschwindet eher zu viel.
 */
export const withoutFullPaths = (target: string): string =>
  target.replace(quotedOrPath, (found: string, quote?: string, inner: string = '', end: string = '') =>
    quote ? quote + inner.replace(pathToEnd, lastPart) + end : lastPart(found)
  )

/** Werkzeuge, deren Ziel ein Befehl ist. Bei jedem anderen ist ein Ziel, das wie ein voller Pfad beginnt, im Ganzen einer. */
const COMMAND_TOOLS: readonly string[] = ['Bash', 'PowerShell']

const shownTarget = (name: string, target: string): string =>
  !COMMAND_TOOLS.includes(name) && wholePath.test(target) ? lastPart(target) : withoutFullPaths(target)

function shown(entry: HistoryEntry): HistoryEntry {
  if (entry.kind === 'tool') return entry.target ? { ...entry, target: shownTarget(entry.name, entry.target) } : entry
  return { ...entry, text: shortened(entry.text, MESSAGE_CHARS) }
}

/** Die Seite, die vor dem Eintrag `before` endet, ohne Angabe die letzte. `from` zählt ab dem Anfang des Verlaufs. */
export function historyPage(history: readonly HistoryEntry[], before = history.length): RemoteHistory {
  const entries: HistoryEntry[] = []
  let from = Math.min(before, history.length)
  let chars = 0
  while (from > 0 && entries.length < PAGE_ENTRIES) {
    const entry = shown(history[from - 1]!)
    chars += JSON.stringify(entry).length
    if (entries.length && chars > PAGE_CHARS) break
    entries.push(entry)
    from--
  }
  return { from, entries: entries.reverse() }
}
