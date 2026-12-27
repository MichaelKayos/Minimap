import type { NativeRow } from './native-timeline'

/** Eine geänderte Datei dieser Session und das Ereignis, an dem das vorhandene Review sie öffnet. */
export type ReviewTarget = { path: string; sequence: number }
/** Eine Fundstelle in einer Ausgabe, die zu einer geänderten Datei gehört. */
type Evidence = { path: string; line: number; sequence: number }

const normalized = (path: string) => path.replaceAll('\\', '/').replace(/^(?:\.\/)+/, '')

/**
 * Die Dateien, die das vorhandene Review dieser Session kennt (native-agent-sessions/48): nur Dateiänderungen
 * mit Ziel, eine gelöschte nicht. Je Pfad gilt die letzte Änderung.
 */
export function reviewTargets(rows: readonly NativeRow[]): ReviewTarget[] {
  const targets = new Map<string, number>()
  for (const row of rows) {
    if (row.kind !== 'event' || row.event.kind !== 'tool') continue
    const tool = row.event.tool
    if (tool.action !== 'file' || !tool.target || tool.change === 'deleted') continue
    targets.set(normalized(tool.target), row.event.sequence)
  }
  return [...targets].map(([path, sequence]) => ({ path, sequence }))
}

/** Der eine Pfad endet an einer Segmentgrenze mit dem anderen. */
function sameFile(a: string, b: string) {
  const [long, short] = a.length >= b.length ? [a, b] : [b, a]
  return long === short || long.endsWith('/' + short)
}

/**
 * Das Review-Ereignis zu einer Pfadangabe aus Agentenausgaben. Die Angabe bleibt eine Beschriftung: Sie wählt
 * nur unter den schon geänderten Dateien und öffnet nie selbst etwas. Mehrdeutig heißt kein Sprung.
 */
export function reviewFor(path: string | undefined, targets: readonly ReviewTarget[]): number | undefined {
  if (!path) return undefined
  const wanted = normalized(path)
  const matches = targets.filter((target) => sameFile(target.path, wanted))
  return matches.length === 1 ? matches[0]!.sequence : undefined
}

/** Die erste geänderte Zeile der neuen Fassung aus einem Unified-Diff; ohne Hunk-Kopf keine. */
export function firstChangedLine(diff: string): number | undefined {
  let line: number | undefined
  for (const text of diff.split('\n')) {
    const head = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(text)
    if (head) line = Math.max(1, Number(head[1]))
    else if (line === undefined) continue
    else if (text.startsWith('+') || text.startsWith('-')) return line
    else if (text.startsWith(' ')) line++
  }
  return undefined
}

const location = /((?:[A-Za-z]:)?[\w.\\/@-]+\.\w+):(\d+)/g

/** Die erste Fundstelle `Pfad:Zeile` einer Ausgabe, die zu einer geänderten Datei dieser Session gehört. */
export function outputEvidence(text: string, targets: readonly ReviewTarget[]): Evidence | undefined {
  for (const [, path = '', line = ''] of text.matchAll(location)) {
    const sequence = reviewFor(path, targets)
    const target = targets.find((item) => item.sequence === sequence)
    if (target) return { path: target.path, line: Number(line), sequence: target.sequence }
  }
  return undefined
}
