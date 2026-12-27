/**
 * Schreibt die Agentennotiz aus `report_result` unter `## Ergebnis` der
 * Auftragsdatei (design-studio/24, S8): je Rückmeldung `### <ID>` mit den
 * Zeilen, die `readHandoffBody` liest. Eine frühere Notiz zu derselben
 * Rückmeldung wird ersetzt, der Hinweis der App fällt weg, alles andere bleibt.
 * Rein; geschrieben wird im Hauptprozess über `update` mit `expect`.
 */
import type { HandoffBodyWords } from './handoff-result'

/** Was der Agent zu einer Rückmeldung gemeldet hat, schon geprüft. */
interface ReportedNote {
  note: string
  change: string
  files?: readonly string[] | undefined
  openPoints?: readonly string[] | undefined
  check?: string | undefined
}

const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/

const levelOf = (line: string): number | undefined => HEADING.exec(line)?.[1]?.length

function noteBlock({ note, change, files, openPoints, check }: ReportedNote, { fields }: HandoffBodyWords): string[] {
  const field = (label: string, value: string | undefined) => (value ? [`- ${label}: ${value}`] : [])
  return [
    `### ${note}`,
    '',
    ...field(fields.change, change),
    ...field(fields.files, files?.join(', ')),
    ...field(fields.check, check),
    ...field(fields.open, openPoints?.join('; ')),
    ''
  ]
}

/** Ohne den Block `### … <note> …` bis zur nächsten Überschrift derselben oder höheren Stufe. */
function withoutNote(lines: readonly string[], note: string): string[] {
  const out: string[] = []
  let skipping = false
  for (const line of lines) {
    const level = levelOf(line)
    if (level !== undefined && level <= 3) skipping = level === 3 && line.includes(note)
    if (!skipping) out.push(line)
  }
  return out
}

const trimEnd = (lines: string[]): string[] => {
  const out = [...lines]
  while (out.length && !out.at(-1)!.trim()) out.pop()
  return out
}

/**
 * Der Text mit der Notiz zu `reported.note`. `write`: die Wörter, mit denen die
 * Zeilen entstehen (Sprache der App); `known`: alle Sprachen, in denen die Datei
 * entstanden sein kann (Überschrift „Ergebnis“ und Hinweise).
 */
export function withAgentNote(
  text: string,
  write: HandoffBodyWords,
  known: readonly HandoffBodyWords[],
  reported: ReportedNote
): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n'
  const lines = text.split(/\r?\n/)
  const titles = new Set([write, ...known].map(({ result }) => result))
  const hints = new Set([write, ...known].flatMap(({ resultHint, toolHint }) => [resultHint.trim(), toolHint.trim()]))
  const start = lines.findLastIndex((line) => levelOf(line) === 2 && titles.has(HEADING.exec(line)![2]!))
  const head = start < 0 ? [...trimEnd(lines), '', `## ${write.result}`] : lines.slice(0, start + 1)
  const rest = start < 0 ? [] : lines.slice(start + 1)
  const endAt = rest.findIndex((line) => (levelOf(line) ?? 9) <= 2)
  const section = endAt < 0 ? rest : rest.slice(0, endAt)
  const after = endAt < 0 ? [] : rest.slice(endAt)
  const kept = trimEnd(withoutNote(section, reported.note).filter((line) => !hints.has(line.trim())))
  const body = [...(kept.some((line) => line.trim()) ? [...kept, ''] : ['']), ...noteBlock(reported, write)]
  return [...head, ...body, ...after].join(eol)
}
