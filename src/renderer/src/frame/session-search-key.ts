/**
 * Wem Strg+F gilt (suche/07, Q13; aus `use-session-search-key.ts` gezogen, infrastructure/27):
 * der Suche mit „Sessions“, außer ein Feld mit eigener Suche hält die Taste oder der
 * Filter der Seite nimmt sie (`pageFilterTakesKey`).
 */
import { pageFilterTakesKey, type PageKind } from './pages'

/**
 * Seitenleiste und Ribbon (app-rahmen/65); liegt der Fokus in einem von beiden, gilt Strg+F
 * immer der Suche mit „Sessions“. Das Ribbon zählt mit: Wer dort einen Bereich wählt, behält
 * den Fokus im Ribbon, wie früher an den Reitern in der Seitenleiste.
 */
const LEFT_FRAME = '#environment-ribbon, #environment-explorer'

/** Liegt das Ziel des Tastendrucks in Ribbon oder Seitenleiste? */
export const inLeftFrame = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest(LEFT_FRAME) !== null

/**
 * Felder mit eigener Suche behalten Strg+F: ein nativer Chat (nicht beim Prüfen),
 * der Editor und die Suche im Dokument, die Vorschau einer Datei mit ihrer Ansicht „Datei“.
 */
function keepsFindKey(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  if (target.closest('.native-chat:not(.inspecting), .cm-editor, .document-find')) return true
  return !!target.closest('.file-preview')?.querySelector('article[data-profile="file"]')
}

/** Öffnet Strg+F an diesem Ziel die Suche mit „Sessions“? */
export function sessionSearchTakesKey(
  target: EventTarget | null,
  page: PageKind | undefined,
  filterShown: boolean
): boolean {
  if (keepsFindKey(target)) return false
  return !pageFilterTakesKey({ page, filterShown, inSidebar: inLeftFrame(target) })
}
