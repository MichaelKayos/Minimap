/**
 * Liest und ändert Ticket- und Feature-Dateien. Bestehende Tickets ohne
 * Frontmatter (`**Status:** …`, `**Blocked by:** …`) bleiben lesbar;
 * optionales Frontmatter ergänzt sie (.scratch/ai-workflow/spec.md, Abschnitt
 * „Markdown als Arbeitsstand“). Beim Schreiben bleiben Zeilenenden, unbekannte
 * Felder und der übrige Text erhalten.
 */
import type { Criterion, Ticket } from './model'

/** `NN-slug.md` im Ordner `issues/`. */
export const ISSUE_FILE = /^(\d+)-[^/\\]+\.md$/i

/** Was eine Datei an Zeilenenden und Marke am Anfang hat. */
interface Shape {
  bom: boolean
  eol: '\n' | '\r\n'
}

function shapeOf(text: string): Shape {
  return { bom: text.startsWith('\uFEFF'), eol: /\r\n/.test(text) ? '\r\n' : '\n' }
}

export function normalize(text: string): string {
  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
}

function restore(text: string, shape: Shape): string {
  return (shape.bom ? '\uFEFF' : '') + (shape.eol === '\r\n' ? text.replace(/\n/g, '\r\n') : text)
}

/** Ändert den Text in normalisierter Form und gibt ihn in der Form der Datei zurück. */
function edit(markdown: string, change: (text: string) => string): string {
  return restore(change(normalize(markdown)), shapeOf(markdown))
}

export function splitMarkdown(markdown: string): { frontmatter: string | undefined; body: string } {
  const match = /^---[ \t]*\n(?:([\s\S]*?)\n)?---[ \t]*(?:\n|$)/.exec(markdown)
  if (!match) return { frontmatter: undefined, body: markdown }
  return { frontmatter: match[1] ?? '', body: markdown.slice(match[0].length) }
}

/** Ein einfacher YAML-Wert: mit Anführungszeichen oder ohne. */
export function scalar(value: unknown): string {
  if (typeof value !== 'string' || !value) return ''
  if (value.startsWith('"')) {
    try {
      return String(JSON.parse(value))
    } catch {
      return value
    }
  }
  if (value.startsWith("'") && value.endsWith("'") && value.length > 1) return value.slice(1, -1).replace(/''/g, "'")
  return value
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Wert eines Felds: Text, eine Liste aus `- …`-Zeilen oder `undefined`, wenn es fehlt. */
export function frontmatterField(frontmatter: string | undefined, key: string): string | string[] | undefined {
  if (frontmatter === undefined) return undefined
  const start = new RegExp(`^${escapeRegExp(key)}:[ \\t]*(.*)$`, 'm').exec(frontmatter)
  if (!start) return undefined
  const inline = (start[1] ?? '').trim()
  if (inline) return inline
  const rest = frontmatter.slice(start.index + start[0].length)
  const list = /^(?:\n[ \t]*-[ \t]+[^\n]+)+/.exec(rest)?.[0]
  return list ? [...list.matchAll(/^[ \t]*-[ \t]+(.+)$/gm)].map((item) => scalar((item[1] ?? '').trim())) : ''
}

function fieldText(frontmatter: string | undefined, key: string): string {
  const value = frontmatterField(frontmatter, key)
  return Array.isArray(value) ? '' : scalar(value)
}

/** Eine Liste aus dem Frontmatter: `[a, b]`, JSON oder `- …`-Zeilen. */
export function readList(value: string | string[] | undefined): string[] {
  if (Array.isArray(value)) return value.filter(Boolean)
  if (!value) return []
  try {
    const parsed: unknown = JSON.parse(value)
    if (Array.isArray(parsed)) {
      return parsed
        .filter((item): item is string | number => typeof item === 'string' || typeof item === 'number')
        .map(String)
        .filter(Boolean)
    }
  } catch {
    // Auch eine YAML-Liste ohne Anführungszeichen.
  }
  return value
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map((item) => item.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean)
}

/** `**Label:** Wert` oder `Label: Wert` im Text eines Tickets. */
export function legacyField(body: string, label: string): string | undefined {
  return new RegExp(`^(?:\\*\\*)?${escapeRegExp(label)}:(?:\\*\\*)?[ \\t]*([^\\n]+)`, 'mi').exec(body)?.[1]?.trim()
}

/** Höchstens so viele Nummern ergibt ein Bereich. */
const MAX_RANGE = 200

const pad = (number: string | number): string => String(number).padStart(2, '0')

/**
 * Die Nummern aus `**Blocked by:** 02, 03` und ähnlichem: auch Links wie
 * `[02](…)`, Kommentare in Klammern oder hinter `;` und Bereiche wie `05 bis 09`.
 */
export function legacyBlockers(line = ''): string[] {
  const ids = new Set<string>()
  const plain = line
    .replace(/\[(#?\d+)\]\([^)]*\)/g, '$1')
    .replace(/\([^)]*\)/g, '')
    .split(';')[0] ?? ''
  const range = /^\s*#?(\d+)\s*(?:bis|to|-|–)\s*#?(\d+)\s*$/i.exec(plain)
  if (range) {
    const first = Number(range[1])
    const last = Number(range[2])
    if (last >= first && last - first < MAX_RANGE) {
      for (let id = first; id <= last; id++) ids.add(pad(id))
    }
    return [...ids]
  }
  for (const token of plain.split(',')) {
    const id = /^\s*[`#]*(\d+)(?!\d)[`#]*\s*$/.exec(token)?.[1]
    if (id) ids.add(pad(id))
  }
  return [...ids]
}

/** Checklisten-Zeilen, in der Reihenfolge der Datei. */
const CRITERION = /^([ \t]*[-*] \[)([ xX])(\] )(.*)$/gm

export function criteriaOf(body: string): Criterion[] {
  return [...body.matchAll(CRITERION)].map((match) => ({ checked: match[2] !== ' ', label: (match[4] ?? '').trim() }))
}

/** Das Statuswort vorn, ohne Formatierung: „resolved — siehe unten“ ergibt `resolved`. */
export function statusWord(text: string): string {
  return /^[`*_]*([\w-]+)/.exec(text)?.[1]?.toLowerCase() ?? ''
}

/** Der Teil eines Pfads nach `<root>/<feature>/issues/`. */
export function ticketLocation(path: string): { feature: string; file: string; number: string } | undefined {
  const parts = path.split('/')
  const file = parts.at(-1) ?? ''
  const issues = parts.at(-2)
  const feature = parts.at(-3)
  const number = ISSUE_FILE.exec(file)?.[1]
  if (!feature || issues !== 'issues' || number === undefined) return undefined
  return { feature, file, number: pad(number) }
}

/** Liest ein Ticket. `path` relativ zur Umgebung, `hash` vom Leser. */
export function readTicket(path: string, text: string, hash: string): Ticket | undefined {
  const location = ticketLocation(path)
  if (!location) return undefined
  const markdown = normalize(text)
  const { frontmatter, body } = splitMarkdown(markdown)
  const field = (key: string): string => fieldText(frontmatter, key)
  const statusText = field('status') || legacyField(body, 'Status') || ''
  const blockedByField = frontmatterField(frontmatter, 'blocked_by')
  return {
    path,
    feature: location.feature,
    number: location.number,
    title: field('title') || /^#[ \t]+(?:#?\d+:[ \t]*)?(.+)$/m.exec(body)?.[1]?.trim() || location.file.slice(0, -3),
    description: field('description') || legacyField(body, 'What to build') || '',
    type: (field('type') || legacyField(body, 'Type') || 'task').toLowerCase(),
    status: statusWord(statusText),
    statusText,
    stage: field('stage'),
    blockedBy: blockedByField === undefined
      ? legacyBlockers(legacyField(body, 'Blocked by'))
      : readList(blockedByField).map((value) => pad(value.replace(/^#/, ''))),
    criteria: criteriaOf(body),
    references: [...new Set(readList(frontmatterField(frontmatter, 'references')))],
    sessions: [...new Set(readList(frontmatterField(frontmatter, 'sessions')))],
    markdown,
    hash
  }
}

/** Titel und Beschreibung eines Features aus `spec.md`, ersatzweise aus dem Ordnernamen. */
export function featureInfo(id: string, spec: string | undefined): { title: string; description: string } {
  const { frontmatter, body } = splitMarkdown(normalize(spec ?? ''))
  const title = fieldText(frontmatter, 'title') || /^#[ \t]+(.+)$/m.exec(body)?.[1]?.trim()
  const fallback = id.replace(/[-_]+/g, ' ').replace(/^./u, (letter) => letter.toLocaleUpperCase())
  let description = fieldText(frontmatter, 'description')
  if (!description) {
    // Der erste Absatz aus Text, ohne Überschrift, Liste, Zitat oder Tabelle.
    const paragraph = body.trim().split(/\n\s*\n/).find((text) => /^[^\s#[>|*\-<]/.test(text))
    description = paragraph?.replace(/\s+/g, ' ').slice(0, 180) ?? ''
  }
  return { title: title || fallback, description }
}

/** Ein Wert fürs Frontmatter: Listen und Text mit Sonderzeichen als JSON, das YAML ebenso liest. */
function yamlValue(value: string | readonly string[]): string {
  if (typeof value !== 'string') return JSON.stringify(value)
  return /^[\w./-]+$/.test(value) && !/^(true|false|null|yes|no|on|off|~)$/i.test(value) && !/^[\d.]+$/.test(value)
    ? value
    : JSON.stringify(value)
}

/** Setzt ein Feld im Frontmatter oder legt es an. Andere Felder bleiben, wie sie sind. */
export function setField(markdown: string, name: string, value: string | readonly string[]): string {
  return edit(markdown, (text) => {
    const { frontmatter, body } = splitMarkdown(text)
    const line = `${name}: ${yamlValue(value)}`
    if (frontmatter === undefined) return `---\n${line}\n---\n\n${body}`
    // Auch die `- …`-Zeilen einer Liste darunter.
    const pattern = new RegExp(`^${escapeRegExp(name)}:[^\\n]*(?:\\n[ \\t]*-[ \\t]+[^\\n]*)*`, 'm')
    const changed = pattern.test(frontmatter)
      ? frontmatter.replace(pattern, () => line)
      : [frontmatter, line].filter(Boolean).join('\n')
    return `---\n${changed}\n---\n${body}`
  })
}

/** Hakt das Kriterium an der Stelle `index` an oder ab. */
export function setCriterion(markdown: string, index: number, checked: boolean): string {
  return edit(markdown, (text) => {
    const { body } = splitMarkdown(text)
    let current = -1
    const changed = body.replace(CRITERION, (match, start: string, _mark: string, end: string, label: string) => {
      current++
      return current === index ? `${start}${checked ? 'x' : ' '}${end}${label}` : match
    })
    return text.slice(0, text.length - body.length) + changed
  })
}

/** Entfernt das Kriterium an der Stelle `index`. */
export function removeCriterion(markdown: string, index: number): string {
  return edit(markdown, (text) => {
    const { body } = splitMarkdown(text)
    let current = -1
    const changed = body.replace(new RegExp(`${CRITERION.source}\\n?`, 'gm'), (match) => {
      current++
      return current === index ? '' : match
    })
    return text.slice(0, text.length - body.length) + changed
  })
}

/**
 * Hängt ein Kriterium an die letzte Checkliste an. Ohne Checkliste entsteht
 * der Abschnitt `heading` vor „## Comments“ oder am Ende.
 */
export function addCriterion(markdown: string, label: string, heading: string): string {
  const line = `- [ ] ${label.replace(/\s+/g, ' ').trim()}`
  return edit(markdown, (text) => {
    const { body } = splitMarkdown(text)
    const head = text.slice(0, text.length - body.length)
    const matches = [...body.matchAll(CRITERION)]
    const last = matches.at(-1)
    if (last?.index !== undefined) {
      const end = last.index + last[0].length
      return head + body.slice(0, end) + `\n${line}` + body.slice(end)
    }
    const section = `## ${heading}\n\n${line}\n\n`
    const comments = /^## Comments[ \t]*$/m.exec(body)
    if (comments) return head + body.slice(0, comments.index) + section + body.slice(comments.index)
    return head + body.replace(/\n*$/, '\n\n') + section.replace(/\n+$/, '\n')
  })
}

const LEGACY_STATUS = /^((?:\*\*)?Status:(?:\*\*)?[ \t]*)([^\n]*)$/im

/**
 * Setzt den Tracker-Status dort, wo er steht: im Frontmatter oder in der
 * Zeile `**Status:**`. Ein Kommentar hinter dem alten Statuswort entfällt.
 * Ohne beides kommt die Zeile unter die Überschrift.
 */
export function setStatus(markdown: string, status: string): string {
  const { frontmatter } = splitMarkdown(normalize(markdown))
  if (frontmatterField(frontmatter, 'status') !== undefined) return setField(markdown, 'status', status)
  return edit(markdown, (text) => {
    const parts = splitMarkdown(text)
    const head = text.slice(0, text.length - parts.body.length)
    if (LEGACY_STATUS.test(parts.body)) {
      return head + parts.body.replace(LEGACY_STATUS, (_match, label: string) => `${label}${status}`)
    }
    const heading = /^#[ \t]+[^\n]*\n/m.exec(parts.body)
    const at = heading ? heading.index + heading[0].length : 0
    return head + parts.body.slice(0, at) + `\n**Status:** ${status}\n` + (heading ? '' : '\n') + parts.body.slice(at)
  })
}

/** Eine Überschrift, die Markdown-Zeichen im Namen nicht auswertet. */
function headingText(title: string): string {
  return title.replace(/[\\`*_[\]<>!#]/g, '\\$&')
}

/** Der Text einer neuen `spec.md`. */
export function featureMarkdown(title: string, description: string, ticketsHeading: string): string {
  const header = ['---', `title: ${JSON.stringify(title)}`, ...(description ? [`description: ${JSON.stringify(description)}`] : []), '---', '']
  return [...header, `# ${headingText(title)}`, '', ...(description ? [description, ''] : []), `## ${ticketsHeading}`, '', '[issues/](issues/)', ''].join('\n')
}

/** Der Text eines neuen Tickets im Format des Trackers. */
export function ticketMarkdown(input: {
  number: string
  title: string
  type: string
  description: string
  status: string
  criteriaHeading: string
}): string {
  const description = input.description.replace(/\s*\n\s*/g, ' ').trim()
  return [
    `# ${input.number}: ${headingText(input.title.trim())}`,
    '',
    `**What to build:** ${description}`,
    '',
    `**Type:** ${input.type}`,
    '',
    `**Status:** ${input.status}`,
    '',
    `## ${input.criteriaHeading}`,
    '',
    '## Comments',
    ''
  ].join('\n')
}

/** Ein Ordnername aus einem Namen: klein, ohne Umlaute und Sonderzeichen. */
export function folderSlug(title: string, length = 40): string {
  return title
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, length)
    .replace(/^-+|-+$/g, '')
}
