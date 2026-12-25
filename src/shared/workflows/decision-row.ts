import { markdownShape, stripBom, toLf } from '../text-shape'
import type { WorkflowNode } from './model'
import type { WorkflowRun } from './journal'
import { serviceAction, type ServiceAction } from './service'

type RowAction = Extract<ServiceAction, { kind: 'file' }> & { decision: { nodeId: string; heading: string } }

/** Eine Dateiaktion, die eine Entscheidung als Tabellenzeile anfügt, statt eine Datei anzulegen (workflows/65). */
export function rowAction(node: WorkflowNode): RowAction | undefined {
  const action = serviceAction(node)
  return action?.kind === 'file' && action.decision ? { ...action, decision: action.decision } : undefined
}

const placeholder = /\{\{\s*([^{}]+?)\s*\}\}/gu

/** Die Namen, die eine Zeile einsetzt: `date`, `evidence` oder ein Wert der Entscheidung. */
export function rowFields(text: string) {
  return Array.from(text.matchAll(placeholder), (match) => match[1] ?? '')
}

/** Ein Wert bleibt in seiner Zelle: keine neue Zeile, keine neue Spalte. */
function cell(value: unknown) {
  return String(value ?? '')
    .replace(/\s+/gu, ' ')
    .replace(/\\/gu, '\\\\')
    .replace(/\|/gu, '\\|')
    .trim()
}

/** Die jüngste angenommene Entscheidung des Gates im Journal. */
function decided(run: WorkflowRun, nodeId: string) {
  return run.checkpoints.findLast((point, index) => {
    if (point.kind !== 'answer' || point.decision !== 'accept') return false
    const asked = run.checkpoints[index - 1]?.state.pending.find((p) => p.invocationId === point.invocationId)
    return asked?.nodeId === nodeId
  })
}

export function decisionRow(run: WorkflowRun, action: RowAction): string | undefined {
  const { nodeId } = action.decision
  const point = decided(run, nodeId)
  if (!point) return undefined
  // Die Werte stehen erst im Prüfpunkt nach der Antwort.
  const values = run.checkpoints.at(-1)?.state.values ?? {}
  const known = new Map<string, unknown>([
    ['date', new Date(point.at).toISOString().slice(0, 10)],
    ['evidence', point.evidence]
  ])
  return action.text.trim().replace(placeholder, (_, name: string) => {
    return cell(known.has(name) ? known.get(name) : values[nodeId + '.' + name])
  })
}

const columns = (row: string) => row.split(/(?<!\\)\|/u).length

/** Fügt die Zeile ans Ende der ersten Tabelle unter der Überschrift an; ohne passende Tabelle `undefined`. */
export function appendRow(markdown: string, heading: string, row: string): string | undefined {
  const lines = toLf(stripBom(markdown)).split('\n')
  const top = lines.findIndex((line) => /^#{1,6}\s/u.test(line) && line.trim() === heading)
  if (top < 0) return undefined
  const next = lines.findIndex((line, index) => index > top && /^#{1,6}\s/u.test(line))
  const end = next < 0 ? lines.length : next
  const rule = lines.findIndex((line, index) => index > top && index < end && /^\|(?:\s*:?-+:?\s*\|)+\s*$/u.test(line))
  if (rule < 0 || columns(lines[rule]!.trim()) !== columns(row)) return undefined
  let at = rule + 1
  while (at < end && lines[at]!.startsWith('|')) at++
  lines.splice(at, 0, row)
  return markdownShape.reshape(lines.join('\n'), markdownShape.shapeOf(markdown))
}
