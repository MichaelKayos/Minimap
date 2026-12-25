/**
 * Die Spur eines Plans (docs/wertstrom/artefakte.md): Anforderungen und Gates aus dem Plan, `**Anforderungen:**` und
 * Belege aus den Tickets. Gelesen von der Projektkarte (projektkarte/09) und von `npm run wertstrom:spur`
 * (scripts/lib/wertstrom.mjs). Ohne Importe, weil Node diese Datei für das Skript direkt lädt.
 */
export const PRIORITIES = ['muss', 'soll', 'kann'] as const
export type Priority = (typeof PRIORITIES)[number]
const EVIDENCE = ['test', 'befehl', 'screenshot', 'commit', 'manuell']
const SKIPPED = 'übersprungen'
/** `offen` und `nicht erfüllt` halten auf; G11 trägt das Urteil über die Wirkung. */
const DECIDED = ['erfüllt', SKIPPED, 'erreicht', 'teilweise', 'verfehlt', 'unbekannt']
export const OUTCOME_GATE = 'G11'

interface PlanRequirement {
  id: string
  /** Das Verhalten, ohne Rang und Quelle. */
  text: string
  dropped: boolean
  priority: Priority | undefined
  sourced: boolean
}

export interface PlanGate {
  id: string
  date: string
  verdict: string
  who: string
  evidence: string
}

interface Plan {
  title: string
  missing: string[]
  requirements: PlanRequirement[]
  gates: PlanGate[]
  /** Ob unter `## Wirkung` etwas steht. */
  outcome: boolean
}

interface TraceCriterion {
  text: string
  done: boolean
  evidence: number
}

interface TraceTicket {
  file: string
  plans: string[]
  requirements: string[]
  status: string
  criteria: TraceCriterion[]
}

/** Leer ist auch ein Strich, ein stehen gebliebener Platzhalter `<…>` und „unbekannt“. */
export const isBlank = (text: string): boolean =>
  ['', 'unbekannt'].includes(text.replace(/(?<!\()<(?!https?:)[^<>]*>/gu, '').replace(/[\s.·–—-]+/gu, ''))

export const isDecided = (gate: Pick<PlanGate, 'verdict'>): boolean => DECIDED.includes(gate.verdict)
export const isSkipped = (gate: Pick<PlanGate, 'verdict'>): boolean => gate.verdict === SKIPPED

/** Ohne Codeblöcke und Kommentare: Beispiele zählen nicht. */
const prose = (text: string): string =>
  text
    .replaceAll('\r\n', '\n')
    .replace(/^(```|~~~)[\s\S]*?^\1/gmu, '')
    .replace(/<!--[\s\S]*?-->/gu, '')

/** Der Text unter `## <Name>` bis zur nächsten Überschrift derselben Ebene. */
function section(text: string, name: string): string {
  const lines = prose(text).split('\n')
  const start = lines.findIndex((l) => l.trim().toLowerCase() === '## ' + name.toLowerCase())
  if (start < 0) return ''
  const rest = lines.slice(start + 1)
  const end = rest.findIndex((l) => /^##?\s/u.test(l))
  return (end < 0 ? rest : rest.slice(0, end)).join('\n').trim()
}

/** Was vor Quelle und Grund des Wegfalls steht, ohne den Rang. */
function behaviour(parts: string[]): string {
  const end = parts.findIndex((p) => /^(?:Quelle:|entfallen\b)/u.test(p))
  return (end < 0 ? parts : parts.slice(0, end))
    .map((p) => p.replace(/~~$/u, '').trim())
    .filter((p) => p && !PRIORITIES.some((rank) => rank === p))
    .join(' · ')
}

function requirement(line: string): PlanRequirement | undefined {
  const match = /^[-*]\s+(~~)?\*\*(A\d+):?\*\*(.*)$/u.exec(line.trim())
  if (!match) return undefined
  const [, dropped, id = '', rest = ''] = match
  const parts = rest.split(' · ').map((p) => p.trim())
  const source = parts.find((p) => p.startsWith('Quelle:'))?.slice('Quelle:'.length)
  return {
    id,
    text: behaviour(parts),
    dropped: dropped !== undefined,
    priority: PRIORITIES.find((p) => parts.includes(p)),
    sourced: source !== undefined && !isBlank(source)
  }
}

function gate(line: string): PlanGate | undefined {
  const [, name = '', date = '', verdict = '', who = '', evidence = ''] = line
    .split(/(?<!\\)\|/u)
    .map((cell) => cell.trim())
  const id = name.replaceAll('**', '')
  return /^G\d+$/u.test(id) ? { id, date, verdict, who, evidence } : undefined
}

export function readPlan(text: string): Plan {
  const rows = section(text, 'Gates')
    .split('\n')
    .flatMap((line) => gate(line) ?? [])
  return {
    title: /^#\s+(.+)$/mu.exec(text)?.[1]?.trim() ?? '',
    missing: ['Problem', 'Hypothese', 'Ziel'].filter((name) => isBlank(section(text, name))),
    // Eine umbrochene Anforderung ist eine Zeile.
    requirements: section(text, 'Anforderungen')
      .replace(/\n[ \t]+(?![-*]\s)/gu, ' ')
      .split('\n')
      .flatMap((line) => requirement(line) ?? []),
    // Ein wiederholtes Gate bekommt eine neue Zeile. Die letzte zählt.
    gates: [...new Map(rows.map((row) => [row.id, row])).values()],
    outcome: !isBlank(section(text, 'Wirkung'))
  }
}

/** Dieselbe Regel wie `readEvidence` in evidence.ts, ohne die Prüfung der Bildpfade. */
function isEvidence(value: string): boolean {
  const [kind = '', text = '', commit, ...extra] = value.split('·').map((part) => part.trim())
  if (!EVIDENCE.includes(kind) || isBlank(text) || extra.length) return false
  return commit === undefined ? kind === 'manuell' : /^[0-9a-f]{4,64}$/iu.test(commit)
}

function criteriaOf(body: string): TraceCriterion[] {
  const found: TraceCriterion[] = []
  for (const line of body.split('\n')) {
    const box = /^\s*[-*]\s+\[([ xX])\]\s+(.+)$/u.exec(line)
    if (box) found.push({ text: (box[2] ?? '').trim(), done: box[1] !== ' ', evidence: 0 })
    const given = /^\s+[-*]\s+Beleg:(.*)$/u.exec(line)?.[1]
    const last = found.at(-1)
    if (last && given !== undefined && isEvidence(given)) last.evidence++
  }
  return found
}

/** Der Link `target` aus der Datei `file`, relativ zur Wurzel und mit `/`. */
function linkTarget(file: string, target: string): string {
  const path = file.split('/').slice(0, -1)
  for (const part of target.replaceAll('\\', '/').split('/')) {
    if (part === '..' && path.length && path.at(-1) !== '..') path.pop()
    else if (part && part !== '.') path.push(part)
  }
  return path.join('/')
}

function linkedPlans(body: string, file: string): string[] {
  const line = /^(?:[-*]\s+)?\**Plan:\**\s*(.+)$/mu.exec(body)?.[1] ?? ''
  return [...line.matchAll(/\]\(<?([^)>#\s]+)[^)]*\)/gu)].map((m) => linkTarget(file, m[1] ?? ''))
}

/** „A1, A3“, „A1–A3“ und „A1 bis A3“. */
function idsOf(text: string): string[] {
  const spread = text.replace(/\bA(\d+)\s*(?:–|-|bis)\s*A(\d+)\b/gu, (_, from: string, to: string) =>
    Array.from({ length: Math.max(0, Number(to) - Number(from) + 1) }, (_x, i) => 'A' + (Number(from) + i)).join(' ')
  )
  return [...new Set(spread.match(/\bA\d+\b/gu) ?? [])]
}

/** Nur was vor `## Comments` steht, gehört zum Ticket. */
export function readTicket(text: string, file: string): TraceTicket {
  const body = prose(text).split(/^## (?:Comments|Kommentare)\s*$/mu)[0] ?? ''
  const named = /^\*\*Anforderungen:\*\*\s*(.+)$/mu.exec(body)?.[1] ?? ''
  return {
    file,
    plans: linkedPlans(body, file),
    requirements: idsOf(named),
    // Wie auf dem Board gewinnt der Kopf der Datei.
    status: (/^---\n[\s\S]*?^status:\s*([\w-]+)/mu.exec(body) ?? /^\**Status:\**\s*([\w-]+)/mu.exec(body))?.[1] ?? '',
    criteria: criteriaOf(body)
  }
}

export const isProven = (c: TraceCriterion): boolean => c.done && c.evidence > 0

/** Die Tickets mit Link auf den Plan, ohne verworfene und archivierte. */
export const ticketsOfPlan = (planFile: string, tickets: readonly TraceTicket[]): TraceTicket[] =>
  tickets.filter((t) => t.plans.includes(planFile) && !['wontfix', 'archived'].includes(t.status))

/** Je Anforderung die Tickets, die sie nennen, mit ihren Kriterien und den belegten davon. */
export function linkRequirements(plan: Pick<Plan, 'requirements'>, own: readonly TraceTicket[]) {
  return plan.requirements.map((r) => ({
    ...r,
    tickets: own
      .filter((t) => t.requirements.includes(r.id))
      .map((t) => ({ file: t.file, criteria: t.criteria.length, proven: t.criteria.filter(isProven).length }))
  }))
}
