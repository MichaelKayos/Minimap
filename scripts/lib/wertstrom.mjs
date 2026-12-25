// Liest die Spur eines Plans aus den Dateien, die es ohnehin gibt: Anforderungen und Gates im Plan,
// `**Anforderungen:**` und Belege in den Tickets (docs/wertstrom/artefakte.md). Schreibt nichts.
// Gelesen wird mit demselben Modul wie auf der Projektkarte; hier stehen die Lücken und der Bericht.
import {
  isBlank,
  isDecided,
  isProven,
  isSkipped,
  linkRequirements,
  readPlan,
  readTicket,
  ticketsOfPlan
} from '../../src/shared/workflow/plan-trace.ts'

export { readPlan, readTicket }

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
    .filter((c) => !isProven(c) && (c.done || status === 'resolved'))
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
    if (!isDecided(g)) return [gap(g, isBlank(g.verdict) ? 'ohne Urteil' : g.verdict)]
    if (!isBlank(g.evidence)) return []
    return [gap(g, isSkipped(g) ? 'übersprungen ohne Grund' : 'ohne Beleg')]
  })
}

/** Verbindet Plan und Tickets. `tickets` darf fremde enthalten; es zählen nur die mit Link auf den Plan. */
export function trace(plan, planFile, tickets) {
  const own = ticketsOfPlan(planFile, tickets)
  const sum = (list, key) => list.reduce((total, t) => total + t[key], 0)
  const rows = linkRequirements(plan, own).map((r) => ({
    ...r,
    tickets: r.tickets.map((t) => t.file),
    criteria: sum(r.tickets, 'criteria'),
    proven: sum(r.tickets, 'proven')
  }))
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
      criteria: { total: criteria.length, proven: criteria.filter(isProven).length }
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
