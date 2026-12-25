// Der Bericht zur Spur eines Plans: gibt jeder Lücke ihre Wörter und schreibt alles für das Terminal. Gelesen und geprüft
// wird mit den Modulen der App (`plan-trace.ts` und `plan-gaps.ts` in src/shared/workflow/). Schreibt nichts.

/** Eine einzelne Kennung; sonst ist `subject` ein Bereich, wie er im Ticket steht, und trifft vielleicht nur zum Teil zu. */
const isSingleId = (subject) => /^A\d+$/u.test(subject)

/** Je Art einer Lücke, was dem Ort fehlt. */
const words = {
  abschnitt: ({ subject }) => `${subject} ${subject === 'Anforderungen' ? 'fehlen' : 'fehlt'}`,
  doppelt: () => 'kommt mehrfach vor',
  gestrichen: ({ subject }) =>
    isSingleId(subject) ? `nennt die gestrichene ${subject}` : `nennt im Bereich ${subject} gestrichene Kennungen`,
  quelle: () => 'hat keine Quelle',
  rang: () => 'hat keinen Rang (muss, soll, kann)',
  ticket: () => 'hat kein Ticket',
  unbekannt: ({ subject }) =>
    isSingleId(subject)
      ? `nennt ${subject}, die der Plan nicht kennt`
      : `nennt im Bereich ${subject} Kennungen, die der Plan nicht kennt`,
  bereich: ({ subject }) => `nennt den Bereich ${subject}, der sich nicht aufzählen lässt (zu groß oder rückwärts)`,
  ohneBezug: () => 'nennt keine Anforderung',
  kriterien: () => 'hat keine Abnahmekriterien',
  beleg: ({ subject }) => `ohne Beleg: ${subject}`,
  gate: ({ problem, verdict }) => gateWords[problem] ?? verdict
}
const gateWords = {
  'no-verdict': 'ohne Urteil',
  'no-evidence': 'ohne Beleg',
  'no-reason': 'übersprungen ohne Grund'
}

/** Die Spur mit einem Text je Lücke, so wie `--json` sie ausgibt. */
export const withTexts = (result) => ({
  ...result,
  gaps: result.gaps.map((gap) => ({ kind: gap.kind, where: gap.where, text: words[gap.kind](gap) }))
})

/** Zahl und Wort, bei genau einem in der Einzahl. */
const counted = (count, one, many) => `${count} ${count === 1 ? one : many}`

const open = ({ criteria }) =>
  criteria.proven < criteria.total
    ? `Noch ohne Beleg: ${counted(criteria.total - criteria.proven, 'Kriterium', 'Kriterien')}.`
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
    gaps.length ? `## ${counted(gaps.length, 'Lücke', 'Lücken')}` : `Keine Lücke in der Struktur. ${open(coverage)}`,
    ...(gaps.length
      ? ['', ...gaps.map((g) => `- ${g.where.startsWith('.scratch/') ? short(g.where) : g.where}: ${g.text}`)]
      : []),
    ''
  ].join('\n')
}
