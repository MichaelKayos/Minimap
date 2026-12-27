// Übernimmt Issues eines roten Nachtlaufs als Ticket (testarchitektur/66): `npm run nachtlauf:tickets` liest die offenen
// Issues mit dem Label `nachtlauf` (scripts/lib/nachtlauf.mjs schreibt sie) und legt je Issue ohne Ticket eines unter
// `.scratch/testarchitektur/issues/` an, im Format von docs/agents/issue-tracker.md (Typ `bug`, Status `needs-triage`).
// Ein Ticket, das die Adresse des Issues nennt, bekommt neue Kommentare des Issues unter `## Comments`.
import * as v from 'valibot'
import { jsonLines } from './nachtlauf.mjs'

/**
 * @typedef {{ url: string, body: string, createdAt: string, trusted: boolean }} IssueComment
 * `trusted`: vom Workflow (GitHub Actions) oder von jemandem mit Rechten im Repository; nur dann kommt der Text
 * ins Ticket, sonst nur der Link.
 * @typedef {{ number: number, url: string, title: string, body: string, createdAt: string, trusted: boolean, comments: readonly IssueComment[] }} Issue
 * `trusted` wie beim Kommentar: Ein Issue von jemandem ohne Rechte im Repository wird kein Ticket, auch wenn jemand
 * mit Rechten ihm das Label gab; sonst läse ein Agent fremden Text als Auftrag.
 */

/** Wer im Repository mitarbeitet; der Text anderer Kommentare kommt nicht ins Ticket, das Agenten lesen. */
const TRUSTED_ROLES = new Set(['OWNER', 'MEMBER', 'COLLABORATOR'])
const BOTS = new Set(['github-actions', 'app/github-actions', 'github-actions[bot]'])

const Text = v.fallback(v.string(), '')
const Author = v.object({
  author: v.fallback(v.object({ login: Text }), { login: '' }),
  authorAssociation: Text
})
const CommentSchema = v.object({ url: v.pipe(v.string(), v.nonEmpty()), body: Text, createdAt: Text })
const IssueSchema = v.object({
  number: v.number(),
  url: v.pipe(v.string(), v.nonEmpty()),
  title: Text,
  body: Text,
  createdAt: Text,
  comments: v.fallback(v.array(v.unknown()), [])
})

/**
 * Ob ein Kommentar oder Issue vom Workflow oder von jemandem mit Rechten im Repository stammt.
 * @param {unknown} entry Issue oder Kommentar aus `gh issue list --json author,comments`
 * @param {string} [role] die Rolle, wenn sie nicht im Eintrag steht (Issues: aus `associationsFrom`)
 */
const trusted = (entry, role) => {
  const read = v.safeParse(Author, entry)
  if (!read.success) return false
  return TRUSTED_ROLES.has(role ?? read.output.authorAssociation) || BOTS.has(read.output.author.login)
}

/**
 * Die Rolle der Verfasser je Issue aus `gh api repos/<repo>/issues --jq '.[] | {number, author_association}'`:
 * `gh issue list` nennt sie nur für Kommentare.
 * @param {string} text
 * @returns {Map<number, string>}
 */
export function associationsFrom(text) {
  const lines = jsonLines(text, v.object({ number: v.number(), author_association: v.string() }))
  return new Map(lines.map((line) => [line.number, line.author_association]))
}

/**
 * Liest die Ausgabe von `gh issue list --json number,url,title,body,createdAt,author,comments`; ungültige Einträge
 * fallen weg. `roles` nennt die Rolle des Verfassers je Issue; fehlt sie, gilt nur der Workflow als vertraut.
 * @param {unknown} json
 * @param {ReadonlyMap<number, string>} roles
 * @returns {Issue[]}
 */
export function issuesFrom(json, roles) {
  if (!Array.isArray(json)) return []
  return json.flatMap((entry) => {
    const issue = v.safeParse(IssueSchema, entry)
    if (!issue.success) return []
    const comments = issue.output.comments.flatMap((one) => {
      const comment = v.safeParse(CommentSchema, one)
      return comment.success ? [{ ...comment.output, trusted: trusted(one) }] : []
    })
    return [{ ...issue.output, trusted: trusted(entry, roles.get(issue.output.number) ?? ''), comments }]
  })
}

const UMLAUTS = /** @type {Record<string, string>} */ ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })
const MAX_SLUG = 60

/**
 * Die nächste freie Nummer aus den Dateinamen eines Ordners `issues/`, zweistellig oder länger.
 * @param {readonly string[]} names
 */
export function nextNumber(names) {
  const numbers = names.map((name) => /^(\d+)-.*\.md$/.exec(name)?.[1]).filter((found) => found !== undefined)
  const next = Math.max(0, ...numbers.map(Number)) + 1
  return String(next).padStart(2, '0')
}

/**
 * Der Teil des Dateinamens nach der Nummer: klein, Umlaute umschrieben, nur Buchstaben, Ziffern und `-`.
 * @param {string} title
 */
export function slugOf(title) {
  const slug = title
    .toLowerCase()
    .replace(/[äöüß]/g, (letter) => UMLAUTS[letter] ?? letter)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug.slice(0, MAX_SLUG).replace(/-+$/, '') || 'nachtlauf'
}

/** @param {string} text */
const oneLine = (text) => text.replace(/\s+/g, ' ').trim()
/** @param {string} iso */
const dayOf = (iso) => /^\d{4}-\d{2}-\d{2}/.exec(iso)?.[0] ?? ''

/**
 * Die Abschnitte eines Issues aus scripts/lib/nachtlauf.mjs: der Satz unter „Was passiert“ und die Zeilen unter
 * „Läufe“. Ein Issue von Hand ohne diese Abschnitte nimmt seine erste Textzeile.
 * @param {string} body
 */
function issueParts(body) {
  const lines = body.split(/\r?\n/)
  const section = (/** @type {string} */ heading) => {
    const start = lines.findIndex((line) => line.trim() === heading)
    if (start < 0) return []
    const end = lines.findIndex((line, index) => index > start && line.startsWith('## '))
    return lines.slice(start + 1, end < 0 ? undefined : end)
  }
  const content = (/** @type {string[]} */ part) =>
    part.map((line) => line.trim()).filter((line) => line && !line.startsWith('<!--'))
  const happened = content(section('## Was passiert'))[0] ?? content(lines)[0] ?? ''
  const runs = content(section('## Läufe')).filter((line) => line.startsWith('- '))
  return { happened: oneLine(happened), runs }
}

/**
 * Die Zeilen eines Kommentars für `## Comments`: jede Zeile eines Laufs, sonst der Text in einer Zeile; am Ende die
 * Adresse des Kommentars, an der ein späterer Aufruf ihn wiedererkennt. Von einem Kommentar ohne Rechte im
 * Repository nur Datum und Link.
 * @param {IssueComment} comment
 */
function commentLines(comment) {
  const link = `([Kommentar im Issue](${comment.url}))`
  if (!comment.trusted)
    return [`- ${dayOf(comment.createdAt)}, Kommentar ohne Rechte im Repository, nicht übernommen ${link}`]
  const lines = comment.body
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('<!--'))
  const runs = lines.filter((line) => line.startsWith('- '))
  const entries = runs.length
    ? runs.map((line) => line.slice(2))
    : [`${dayOf(comment.createdAt)}, ${oneLine(lines.join(' '))}`]
  return entries.map((entry) => `- ${entry} ${link}`)
}

/**
 * Der Text eines neuen Tickets zum Issue.
 * @param {Issue} issue
 * @param {string} number die Nummer des Tickets
 */
export function ticketText(issue, number) {
  const { happened, runs } = issueParts(issue.body)
  return [
    `# ${number}: ${oneLine(issue.title)}`,
    '',
    `**What to build:** ${happened}`,
    '',
    '**Type:** bug',
    '',
    '**Status:** needs-triage',
    '',
    '## Was passiert',
    '',
    happened,
    '',
    '## Abnahmekriterien',
    '',
    '- [ ] Die Ursache ist benannt (Test, Treiber oder App) und unter `## Comments` beschrieben.',
    '- [ ] Ein Test stellt den Fehler nach und besteht nach der Behebung.',
    '- [ ] Der nächste Nachtlauf ist für diesen Fall grün.',
    '',
    '## Comments',
    '',
    `- ${dayOf(issue.createdAt)}: aus dem GitHub-Issue [#${issue.number}](${issue.url}) übernommen (\`npm run nachtlauf:tickets\`).`,
    ...runs,
    ...issue.comments.flatMap(commentLines),
    ''
  ].join('\n')
}

/**
 * Ob ein Ticket zum Issue gehört: Es nennt dessen Adresse.
 * @param {string} text
 * @param {Issue} issue
 */
const belongsTo = (text, issue) => text.includes(`(${issue.url})`)

/**
 * Die Zeilen, die einem vorhandenen Ticket fehlen: je Kommentar des Issues, dessen Adresse das Ticket noch nicht nennt.
 * @param {string} text
 * @param {Issue} issue
 */
function missingLines(text, issue) {
  return issue.comments.filter((comment) => !text.includes(`(${comment.url})`)).flatMap(commentLines)
}

/**
 * Hängt Zeilen an das Ende des Tickets (`## Comments` ist der letzte Abschnitt).
 * @param {string} text
 * @param {readonly string[]} lines
 */
function appendLines(text, lines) {
  if (!lines.length) return text
  return `${text.replace(/\s*$/, '')}\n${lines.join('\n')}\n`
}

/**
 * @typedef {{ action: 'create', name: string, text: string, issue: number }
 *   | { action: 'update', name: string, text: string, issue: number, added: number }
 *   | { action: 'untrusted', issue: number, url: string }} TicketAction
 * `untrusted`: ein Issue von jemandem ohne Rechte im Repository, ohne Ticket; es wird keines.
 */

/**
 * Plant die Änderungen: ein neues Ticket je vertrautem Issue ohne Ticket (Nummern fortlaufend), sonst die fehlenden
 * Kommentare. Ein fremdes Issue ohne Ticket nennt der Plan nur (`untrusted`).
 * Ohne Änderung keine Aktion: Ein zweiter Aufruf ändert nichts.
 * @param {readonly Issue[]} issues
 * @param {readonly { name: string, text: string }[]} tickets die Dateien unter `.scratch/testarchitektur/issues/`
 * @returns {TicketAction[]}
 */
export function planTickets(issues, tickets) {
  /** @type {TicketAction[]} */
  const actions = []
  const names = tickets.map((one) => one.name)
  for (const issue of [...issues].sort((a, b) => a.number - b.number)) {
    const ticket = tickets.find((one) => belongsTo(one.text, issue))
    if (ticket) {
      const lines = missingLines(ticket.text, issue)
      if (lines.length)
        actions.push({
          action: 'update',
          name: ticket.name,
          text: appendLines(ticket.text, lines),
          issue: issue.number,
          added: lines.length
        })
      continue
    }
    if (!issue.trusted) {
      actions.push({ action: 'untrusted', issue: issue.number, url: issue.url })
      continue
    }
    const number = nextNumber(names)
    // Der Name nach dem letzten Titel des Falls; Datei und Gruppen stehen im Ticket.
    const name = `${number}-${slugOf(issue.title.split(' › ').at(-1) ?? issue.title)}.md`
    names.push(name)
    actions.push({ action: 'create', name, text: ticketText(issue, number), issue: issue.number })
  }
  return actions
}
