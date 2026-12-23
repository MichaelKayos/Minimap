// Liest die Spur eines Plans aus den Dateien, die es ohnehin gibt: Anforderungen und Gates im Plan,
// `**Anforderungen:**` und Belege in den Tickets (docs/wertstrom/artefakte.md). Schreibt nichts.
import { posix } from 'node:path'

const PRIORITIES = ['muss', 'soll', 'kann']
const EVIDENCE = ['test', 'befehl', 'screenshot', 'commit', 'manuell']
/** `offen` und `nicht erfüllt` halten auf; G11 trägt das Urteil über die Wirkung. */
const DECIDED = ['erfüllt', 'übersprungen', 'erreicht', 'teilweise', 'verfehlt', 'unbekannt']

/** Leer ist auch ein Strich, ein stehen gebliebener Platzhalter `<…>` und „unbekannt“. */
const blank = (text) =>
  ['', 'unbekannt'].includes(text.replace(/(?<!\()<(?!https?:)[^<>]*>/gu, '').replace(/[\s.·–—-]+/gu, ''))

/** Ohne Codeblöcke und Kommentare: Beispiele zählen nicht. */
const prose = (text) =>
  text
    .replaceAll('\r\n', '\n')
    .replace(/^(```|~~~)[\s\S]*?^\1/gmu, '')
    .replace(/<!--[\s\S]*?-->/gu, '')

/** Der Text unter `## <Name>` bis zur nächsten Überschrift derselben Ebene. */
function section(text, name) {
  const lines = prose(text).split('\n')
  const start = lines.findIndex((l) => l.trim().toLowerCase() === '## ' + name.toLowerCase())
  if (start < 0) return undefined
  const rest = lines.slice(start + 1)
  const end = rest.findIndex((l) => /^##?\s/u.test(l))
  return (end < 0 ? rest : rest.slice(0, end)).join('\n').trim()
}

function requirement(line) {
  const match = /^[-*]\s+(~~)?\*\*(A\d+):?\*\*(.*)$/u.exec(line.trim())
  if (!match) return undefined
  const [, dropped, id, rest = ''] = match
  const parts = rest.split(' · ').map((p) => p.trim())
  const source = parts
    .find((p) => p.startsWith('Quelle:'))
    ?.slice(7)
    .trim()
  return {
    id,
    dropped: dropped !== undefined,
    priority: PRIORITIES.find((p) => parts.includes(p)),
    sourced: source !== undefined && !blank(source)
  }
}

function gate(line) {
  const cells = line.split(/(?<!\\)\|/u).map((c) => c.trim())
  cells[1] = (cells[1] ?? '').replaceAll('**', '')
  if (!/^G\d+$/u.test(cells[1])) return undefined
  const [, id, date, verdict, who, evidence = ''] = cells
  return { id, date, verdict, who, evidence }
}

/** @param {string} text */
export function readPlan(text) {
  const rows = (section(text, 'Gates') ?? '').split('\n').map(gate).filter(Boolean)
  return {
    title: /^#\s+(.+)$/mu.exec(text)?.[1]?.trim() ?? '',
    missing: ['Problem', 'Hypothese', 'Ziel'].filter((name) => blank(section(text, name) ?? '')),
    // Eine umbrochene Anforderung ist eine Zeile.
    requirements: (section(text, 'Anforderungen') ?? '')
      .replace(/\n[ \t]+(?![-*]\s)/gu, ' ')
      .split('\n')
      .map(requirement)
      .filter(Boolean),
    // Ein wiederholtes Gate bekommt eine neue Zeile. Die letzte zählt.
    gates: [...new Map(rows.map((row) => [row.id, row])).values()],
    outcome: !blank(section(text, 'Wirkung') ?? '')
  }
}

/** Dieselbe Regel wie `readEvidence` in src/shared/workflow/evidence.ts, ohne die Prüfung der Bildpfade. */
function isEvidence(value) {
  const [kind = '', text = '', commit, ...extra] = value.split('·').map((part) => part.trim())
  if (!EVIDENCE.includes(kind) || blank(text) || extra.length) return false
  return commit === undefined ? kind === 'manuell' : /^[0-9a-f]{4,64}$/iu.test(commit)
}

function criteriaOf(body) {
  const found = []
  for (const line of body.split('\n')) {
    const box = /^\s*[-*]\s+\[([ xX])\]\s+(.+)$/u.exec(line)
    if (box) found.push({ text: (box[2] ?? '').trim(), done: box[1] !== ' ', evidence: 0 })
    const given = /^\s+[-*]\s+Beleg:(.*)$/u.exec(line)?.[1]
    const last = found.at(-1)
    if (last && given !== undefined && isEvidence(given)) last.evidence++
  }
  return found
}

function linkedPlans(body, file) {
  const line = /^(?:[-*]\s+)?\**Plan:\**\s*(.+)$/mu.exec(body)?.[1] ?? ''
  return [...line.matchAll(/\]\(<?([^)>#\s]+)[^)]*\)/gu)].map((m) =>
    posix.normalize(posix.join(posix.dirname(file), (m[1] ?? '').replaceAll('\\', '/')))
  )
}

/** „A1, A3“, „A1–A3“ und „A1 bis A3“. */
function idsOf(text) {
  const spread = text.replace(/\bA(\d+)\s*(?:–|-|bis)\s*A(\d+)\b/gu, (_, from, to) =>
    Array.from({ length: Math.max(0, to - from + 1) }, (_x, i) => 'A' + (Number(from) + i)).join(' ')
  )
  return [...new Set(spread.match(/\bA\d+\b/gu) ?? [])]
}

/** Nur was vor `## Comments` steht, gehört zum Ticket. */
export function readTicket(text, file) {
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

const proven = (c) => c.done && c.evidence > 0

function requirementGaps(row) {
  if (row.dropped)
    return row.tickets.map((t) => ({ kind: 'gestrichen', where: t, text: `nennt die gestrichene ${row.id}` }))
  const gaps = []
  if (!row.sourced) gaps.push({ kind: 'quelle', where: row.id, text: 'hat keine Quelle' })
  if (!row.priority) gaps.push({ kind: 'rang', where: row.id, text: 'hat keinen Rang (muss, soll, kann)' })
  if (row.priority !== 'kann' && row.priority !== 'soll' && !row.tickets.length)
    gaps.push({ kind: 'ticket', where: row.id, text: 'hat kein Ticket' })
  return gaps
}

/** Offen darf ein Kriterium nur sein, solange weder Häkchen noch Status etwas anderes behaupten. */
function evidenceGaps({ file, criteria, status }) {
  return criteria
    .filter((c) => !proven(c) && (c.done || status === 'resolved'))
    .map((c) => ({ kind: 'beleg', where: file, text: `ohne Beleg: ${c.text}` }))
}

function ticketGaps(ticket, known) {
  const gaps = []
  for (const id of ticket.requirements)
    if (!known.has(id))
      gaps.push({ kind: 'unbekannt', where: ticket.file, text: `nennt ${id}, die der Plan nicht kennt` })
  if (known.size && !ticket.requirements.length)
    gaps.push({ kind: 'ohneBezug', where: ticket.file, text: 'nennt keine Anforderung' })
  if (!ticket.criteria.length) gaps.push({ kind: 'kriterien', where: ticket.file, text: 'hat keine Abnahmekriterien' })
  return [...gaps, ...evidenceGaps(ticket)]
}

function gateGaps(gates) {
  const gap = (g, text) => ({ kind: 'gate', where: g.id, text })
  return gates.flatMap((g) => {
    if (!DECIDED.includes(g.verdict)) return [gap(g, blank(g.verdict) ? 'ohne Urteil' : g.verdict)]
    if (!blank(g.evidence)) return []
    return [gap(g, g.verdict === 'übersprungen' ? 'übersprungen ohne Grund' : 'ohne Beleg')]
  })
}

/** Verbindet Plan und Tickets. `tickets` darf fremde enthalten; es zählen nur die mit Link auf den Plan. */
export function trace(plan, planFile, tickets) {
  const own = tickets.filter((t) => t.plans.includes(planFile) && !['wontfix', 'archived'].includes(t.status))
  const rows = plan.requirements.map((r) => {
    const linked = own.filter((t) => t.requirements.includes(r.id))
    const criteria = linked.flatMap((t) => t.criteria)
    return {
      ...r,
      tickets: linked.map((t) => t.file),
      criteria: criteria.length,
      proven: criteria.filter(proven).length
    }
  })
  const active = rows.filter((r) => !r.dropped)
  const criteria = own.flatMap((t) => t.criteria)
  const known = new Set(rows.map((r) => r.id))
  const absent = plan.missing.map((name) => ({ kind: 'abschnitt', where: 'Plan', text: `${name} fehlt` }))
  for (const id of new Set(rows.map((r) => r.id).filter((name, i, all) => all.indexOf(name) !== i)))
    absent.push({ kind: 'doppelt', where: id, text: 'kommt mehrfach vor' })
  if (!rows.length) absent.push({ kind: 'abschnitt', where: 'Plan', text: 'Anforderungen fehlen' })
  return {
    title: plan.title,
    requirements: rows,
    gates: plan.gates,
    outcome: plan.outcome,
    coverage: {
      requirements: { total: active.length, withTicket: active.filter((r) => r.tickets.length).length },
      criteria: { total: criteria.length, proven: criteria.filter(proven).length }
    },
    gaps: [
      ...absent,
      ...rows.flatMap(requirementGaps),
      ...own.flatMap((t) => ticketGaps(t, known)),
      ...gateGaps(plan.gates)
    ]
  }
}

const open = ({ criteria }) =>
  criteria.proven < criteria.total
    ? `Noch ohne Beleg: ${criteria.total - criteria.proven} Kriterien.`
    : 'Alle Kriterien belegt.'

/** Die Ausgabe für das Terminal, als Markdown lesbar. */
export function report(result) {
  const { requirements, gates, coverage, gaps } = result
  const short = (file) =>
    file
      .replace(/^\.scratch\//u, '')
      .replace('/issues/', '/')
      .replace(/\.md$/u, '')
  return [
    `# Spur: ${result.title}`,
    '',
    '| Anforderung | Rang | Tickets | Kriterien belegt |',
    '| --- | --- | --- | --- |',
    ...requirements.map(
      (r) =>
        `| ${r.id}${r.dropped ? ' (gestrichen)' : ''} | ${r.priority ?? '?'} | ${r.tickets.map(short).join(', ') || 'keins'} | ${r.proven} von ${r.criteria} |`
    ),
    '',
    `Anforderungen mit Ticket: ${coverage.requirements.withTicket} von ${coverage.requirements.total}`,
    `Kriterien mit Beleg: ${coverage.criteria.proven} von ${coverage.criteria.total}`,
    `Gates: ${gates.map((g) => `${g.id} ${g.verdict}`).join(', ') || 'keine eingetragen'}`,
    `Wirkung: ${result.outcome ? 'eingetragen' : 'offen'}`,
    '',
    gaps.length ? `## ${gaps.length} Lücken` : `Keine Lücke in der Struktur. ${open(coverage)}`,
    ...(gaps.length
      ? ['', ...gaps.map((g) => `- ${g.where.startsWith('.scratch/') ? short(g.where) : g.where}: ${g.text}`)]
      : []),
    ''
  ].join('\n')
}
