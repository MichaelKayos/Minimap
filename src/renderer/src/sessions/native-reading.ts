/**
 * Lesen im laufenden nativen Verlauf (native-agent-sessions/53): wo jemand liest, ob eine Auswahl ihn festhält und
 * welche fertigen Beiträge eine Ansage wert sind. Reine Entscheidungen ohne Oberfläche.
 */
import { topLineIndex } from './reading'
import type { NativeRow } from './native-timeline'

/** Die Leseposition einer Session: am Ende oder an einer Zeile mit deren Abstand zum oberen Rand. */
export type ReadingPlace =
  | { atEnd: true }
  | {
      atEnd: false
      /** Die Zeile oben im Bild; fehlt, wenn keine zu finden war. */
      rowId: string | undefined
      offset: number
      /** Der Rückfall, wenn die Zeile nicht mehr da ist. */
      scrollTop: number
    }

/** Wo eine Zeile des Verlaufs im Fenster steht. */
interface RowBox {
  id: string
  top: number
  bottom: number
}

/** Die Leseposition aus den Zeilen im Bild; `viewTop` ist der obere Rand des Verlaufs. */
export function placeOf(rows: readonly RowBox[], viewTop: number, scrollTop: number, atEnd: boolean): ReadingPlace {
  if (atEnd) return { atEnd: true }
  const index = topLineIndex(
    rows.map((row) => row.bottom),
    viewTop
  )
  const row = index === undefined ? undefined : rows[index]
  return { atEnd: false, rowId: row?.id, offset: row ? row.top - viewTop : 0, scrollTop }
}

/**
 * Die Scrollhöhe, die eine gemerkte Position wiederherstellt: am Ende das Ende, sonst die Zeile an ihrem alten
 * Abstand (`rowTop` ist ihr oberer Rand jetzt). Ohne die Zeile zählt die gemerkte Scrollhöhe.
 */
export function scrollFor(
  place: ReadingPlace,
  current: { scrollTop: number; scrollHeight: number },
  rowTop: number | undefined,
  viewTop: number
): number {
  if (place.atEnd) return current.scrollHeight
  if (rowTop === undefined) return place.scrollTop
  return current.scrollTop + rowTop - viewTop - place.offset
}

/** Eine nicht leere Textauswahl im Verlauf: Dann springt nichts, damit sie bleibt. */
export function selectionInside<Item>(
  selection: { isCollapsed: boolean; anchorNode: Item | null; focusNode: Item | null } | null,
  history: { contains(node: Item): boolean }
): boolean {
  if (!selection || selection.isCollapsed) return false
  return [selection.anchorNode, selection.focusNode].some((node) => node !== null && history.contains(node))
}

/**
 * Die fertigen Beiträge des Agenten: Antworten und Inhaltsblöcke. Eine laufende Antwort (Zustand in ihrer Zeile)
 * zählt erst, wenn der Lauf sie nicht mehr schreibt (`streaming`); Nutzerbeiträge und Ereignisse sagt der Verlauf selbst.
 */
export function completedIds(rows: readonly NativeRow[], streaming: boolean): string[] {
  return rows.flatMap((row) => {
    if (row.kind === 'block') return [row.id]
    if (row.kind !== 'assistant' || (streaming && row.state === 'streaming')) return []
    return [row.id]
  })
}

/**
 * Bündelt neue fertige Beiträge zu einer Ansage (`say` mit ihrer Zahl) höchstens alle `wait` Millisekunden. Der
 * erste Stand ist der schon vorhandene Verlauf und wird nicht angesagt. `flush` sagt sofort an, was offen ist.
 */
export function createContributionNotes(say: (count: number) => void, wait: number) {
  let known: Set<string> | undefined
  let pending = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  function flush(): void {
    clearTimeout(timer)
    timer = undefined
    if (pending) say(pending)
    pending = 0
  }

  function observe(ids: readonly string[]): void {
    if (!known) {
      known = new Set(ids)
      return
    }
    for (const id of ids) {
      if (known.has(id)) continue
      known.add(id)
      pending += 1
    }
    if (pending && timer === undefined) timer = setTimeout(flush, wait)
  }

  function dispose(): void {
    clearTimeout(timer)
    timer = undefined
    pending = 0
  }

  return { observe, flush, dispose }
}
