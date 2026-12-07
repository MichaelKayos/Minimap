// Schritt 0 der Umstellung von .scratch auf Bereiche: schreibt die Zuordnungstabelle.
// Aufruf: node scripts/scratch-migration/mapping.mjs  (aus der Wurzel des Repositorys)
// Ändert nichts unter .scratch; schreibt nur docs/agents/scratch-migration/.
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'

const SCRATCH = '.scratch'
const OUT = 'docs/agents/scratch-migration'

// Reihenfolge der alten Features nach ihrem ersten Commit; danach wird je Bereich nummeriert.
const FEATURE_ORDER = [
  'session-app', 'architektur', 'windows-terminal', 'i18n', 'feinschliff', 'nachlauf',
  'html-vorschau', 'herkunft', 'markdown-breite', 'git-branch', 'ai-workflow', 'git-clone',
]

import { AREAS } from './areas.mjs'

// Bereich je altem Feature; Ausnahmen je Ticketnummer.
const DEFAULT_AREA = {
  'session-app': 'sessions', architektur: 'technik', 'windows-terminal': 'terminal', i18n: 'app-rahmen',
  feinschliff: 'technik', nachlauf: 'technik', 'html-vorschau': 'dateien', herkunft: 'sessions',
  'markdown-breite': 'dateien', 'git-branch': 'integrationen', 'ai-workflow': 'workflow-board',
  'git-clone': 'integrationen',
}
const OVERRIDES = {
  'session-app': {
    terminal: [3, 17],
    dateien: [5, 33, 34, 35, 36, 40, 43, 44, 45, 48, 52, 53, 54, 55, 56, 58, 60],
    'app-rahmen': [4, 19, 20, 39, 47, 59],
    technik: [6, 10, 11, 12, 18],
  },
  architektur: { terminal: [1] },
  'windows-terminal': { sessions: [6] },
  feinschliff: {
    terminal: [2, 7, 8, 9, 24],
    sessions: [4, 5, 6, 10, 12, 14, 16],
    'app-rahmen': [3, 11, 13, 15, 17],
  },
  nachlauf: { terminal: [4] },
}

// Wohin die übrigen Dateien eines alten Features gehen (Bereich der Spezifikation).
const DOC_AREA = { ...DEFAULT_AREA }

function areaOf(feature, number) {
  for (const [area, numbers] of Object.entries(OVERRIDES[feature] ?? {})) if (numbers.includes(number)) return area
  return DEFAULT_AREA[feature]
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

// Felder wie das Board sie liest: Frontmatter vor Zeile, nur vor „## Comments“.
function ticketInfo(text) {
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? ''
  const body = text.slice(text.indexOf('\n## Comments') >= 0 ? 0 : 0).split(/\n## Comments\b/)[0]
  const field = (name) =>
    new RegExp(`^${name}:\\s*(.+)$`, 'mi').exec(fm)?.[1]?.trim() ??
    new RegExp(`^\\*{0,2}${name}:?\\*{0,2}:?\\s*(.+)$`, 'mi').exec(body)?.[1]?.replace(/\*/g, '').trim()
  const status = (field('Status') ?? '').split(/\s/)[0] || 'needs-triage'
  const type = (field('Type') ?? 'task').split(/\s/)[0]
  const blockedBy = field('Blocked by') ?? ''
  const title = /^#\s+(?:\d+:\s*)?(.+)$/m.exec(body)?.[1]?.trim() ?? ''
  const unticked = (body.match(/^- \[ \]/gm) ?? []).length
  const ticked = (body.match(/^- \[x\]/gim) ?? []).length
  return { status, type, blockedBy, title, ticked, total: ticked + unticked }
}

const tickets = []
const files = []
for (const feature of FEATURE_ORDER) {
  const root = join(SCRATCH, feature)
  for (const path of walk(root).sort()) {
    const rel = relative(root, path)
    const m = /^issues\/(\d+)-(.+\.md)$/.exec(rel)
    if (m) {
      const number = Number(m[1])
      tickets.push({ feature, number, oldPath: path, slug: m[2], area: areaOf(feature, number), ...ticketInfo(readFileSync(path, 'utf8')) })
      continue
    }
    const area = DOC_AREA[feature]
    let target
    if (rel === 'spec.md') target = `specs/${feature}.md`
    else if (/^[^/]+\.md$/.test(rel)) target = `specs/${feature}-${rel}`
    else {
      const [top, ...rest] = rel.split('/')
      target = `${top}/${feature}/${rest.join('/')}`
    }
    files.push({ oldPath: path, newPath: join(SCRATCH, area, target) })
  }
}

// Neue Nummern je Bereich. Die Nummern der ersten Zuordnung (PINNED, 6. Dezember 2026)
// bleiben; was danach dazukam, steht hinten, hinter den Tickets, die die Umstellung
// selbst anlegte (RESERVED: Sammel-Tickets und Linux).
const PINNED = new Map(
  readFileSync(new URL('./pinned.tsv', import.meta.url), 'utf8').trim().split('\n').slice(1)
    .map((line) => line.split('\t')).map(([oldPath, area, number]) => [oldPath, { area, number: Number(number) }])
)
const RESERVED = { sessions: 38, terminal: 21, technik: 41 }
const counters = {}
for (const t of tickets) {
  const pin = PINNED.get(t.oldPath)
  if (pin?.area === t.area) t.pinned = pin.number
}
for (const t of tickets) {
  if (t.pinned) counters[t.area] = Math.max(counters[t.area] ?? 0, t.pinned, RESERVED[t.area] ?? 0)
}
for (const t of tickets) {
  const n = t.pinned ?? (counters[t.area] = Math.max(counters[t.area] ?? 0, RESERVED[t.area] ?? 0) + 1)
  t.newNumber = String(n).padStart(2, '0')
  t.newPath = join(SCRATCH, t.area, 'issues', `${t.newNumber}-${t.slug}`)
}

// Blocker umschreiben; die in einem anderen Bereich zusätzlich zur Ansicht markieren.
const byKey = new Map(tickets.map((t) => [`${t.feature}/${t.number}`, t]))
function blockersOf(t) {
  const plain = t.blockedBy.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\([^)]*\)/g, '')
  if (/^\s*None\b/i.test(plain) || !plain.trim()) return []
  const range = /(\d+)\s*(?:bis|to|–|-)\s*(\d+)/.exec(plain)
  const nums = range
    ? Array.from({ length: Number(range[2]) - Number(range[1]) + 1 }, (_, i) => Number(range[1]) + i)
    : [...plain.matchAll(/(?<![\d.])(\d{1,2})(?![\d.])/g)].map((x) => Number(x[1]))
  return nums.map((n) => byKey.get(`${t.feature}/${n}`)).filter(Boolean)
}
for (const t of tickets) {
  const blockers = blockersOf(t)
  // Im selben Bereich die Nummer, sonst `bereich/NN` (das Board löst beides auf).
  t.newBlockedBy = blockers.map((b) => (b.area === t.area ? b.newNumber : `${b.area}/${b.newNumber}`)).join(', ')
  t.crossBlockers = blockers.filter((b) => b.area !== t.area).map((b) => `${b.area}/${b.newNumber}`).join(', ')
}

mkdirSync(OUT, { recursive: true })
const tsv = (rows, cols) => [cols.join('\t'), ...rows.map((r) => cols.map((c) => String(r[c] ?? '').replace(/\t/g, ' ')).join('\t'))].join('\n') + '\n'
writeFileSync(join(OUT, 'tickets.tsv'), tsv(tickets, ['oldPath', 'newPath', 'area', 'newNumber', 'status', 'type', 'ticked', 'total', 'newBlockedBy', 'crossBlockers', 'title']))
writeFileSync(join(OUT, 'files.tsv'), tsv(files, ['oldPath', 'newPath']))

// Übersicht zum Prüfen.
const lines = ['# Umstellung von `.scratch` auf Bereiche: Zuordnung (Schritt 0)', '',
  'Erzeugt von `scripts/scratch-migration/mapping.mjs`. Noch ist nichts verschoben. Zum Ändern einer Zuordnung `OVERRIDES` im Skript anpassen und neu erzeugen.', '',
  '| Bereich | Tickets | offen | davon Blocker in anderem Bereich |', '|---|---|---|---|']
for (const area of Object.keys(AREAS)) {
  const ts = tickets.filter((t) => t.area === area)
  const open = ts.filter((t) => !['resolved', 'archived', 'wontfix'].includes(t.status))
  lines.push(`| \`${area}\` | ${ts.length} | ${open.length} | ${ts.filter((t) => t.crossBlockers).length} |`)
}
lines.push(`| **Summe** | ${tickets.length} | ${tickets.filter((t) => !['resolved', 'archived', 'wontfix'].includes(t.status)).length} | |`, '')
for (const area of Object.keys(AREAS)) {
  lines.push(`## \`${area}\`: ${AREAS[area].title}`, '', AREAS[area].description, '', '| Neu | Früher | Titel | Status | Kriterien | Blocked by (neu) | Blocker anderswo |', '|---|---|---|---|---|---|---|')
  for (const t of tickets.filter((x) => x.area === area)) {
    lines.push(`| ${t.newNumber} | \`${t.feature}/${String(t.number).padStart(2, '0')}\` | ${t.title.replace(/\|/g, '\\|')} | ${t.status} | ${t.ticked}/${t.total} | ${t.newBlockedBy} | ${t.crossBlockers} |`)
  }
  lines.push('')
}
lines.push('## Übrige Dateien', '', `${files.length} Dateien. Spezifikationen, Karten und Pläne nach \`<bereich>/specs/\`, \`research/\`, \`prototype/\` und \`assets/\` je altem Feature in einen Unterordner. Liste: \`files.tsv\`.`, '')
const docs = files.filter((f) => !f.oldPath.includes('/assets/'))
lines.push('| Früher | Neu |', '|---|---|', ...docs.map((f) => `| \`${f.oldPath}\` | \`${f.newPath}\` |`), `| \`…/assets/…\` (${files.length - docs.length} Dateien) | \`<bereich>/assets/<altes-feature>/…\` |`, '')
writeFileSync(join(OUT, 'README.md'), lines.join('\n'))

// Prüfungen.
for (const area of Object.keys(AREAS)) {
  const numbers = tickets.filter((t) => t.area === area).map((t) => t.newNumber)
  if (new Set(numbers).size !== numbers.length) throw new Error(`Doppelte Nummern in ${area}`)
}
const targets = [...tickets.map((t) => t.newPath), ...files.map((f) => f.newPath)]
if (new Set(targets).size !== targets.length) throw new Error('Doppelte Zielpfade')
for (const p of targets) if (existsSync(p)) throw new Error(`Ziel existiert schon: ${p}`)
console.log(`${tickets.length} Tickets, ${files.length} weitere Dateien; Bereiche:`, counters)
