// Schritt 2 der Umstellung von .scratch auf Bereiche: schreibt Inhalte um, nachdem move.mjs verschoben hat.
// Aufruf: node scripts/scratch-migration/rewrite.mjs  (aus der Wurzel des Repositorys)
//
// - Tickets: neue Nummer im Titel, `**Früher:**`-Zeile, `Blocked by` mit neuen Nummern (`bereich/NN` über Bereiche).
// - Alle verschobenen Markdown-Dateien: relative Links und Pfade auf das neue Ziel.
// - Überall (auch außerhalb von .scratch): `.scratch/<altes-feature>/…` und `<altes-feature>/NN` auf das Neue.
// - Je Bereich eine spec.md mit Titel, Beschreibung und den Spezifikationen der alten Features.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, posix } from 'node:path'
import { AREAS } from './areas.mjs'

const OUT = 'docs/agents/scratch-migration'
const FEATURES = ['session-app', 'architektur', 'windows-terminal', 'i18n', 'feinschliff', 'nachlauf', 'html-vorschau', 'herkunft', 'markdown-breite', 'git-branch', 'ai-workflow', 'git-clone']
const F = FEATURES.join('|')

function rows(file) {
  const [head, ...lines] = readFileSync(join(OUT, file), 'utf8').trimEnd().split('\n')
  const cols = head.split('\t')
  return lines.map((line) => Object.fromEntries(line.split('\t').map((value, i) => [cols[i], value ?? ''])))
}

const tickets = rows('tickets.tsv').map((t) => {
  const m = /^\.scratch\/([^/]+)\/issues\/(\d+)-/.exec(t.oldPath)
  return { ...t, feature: m[1], number: m[2].padStart(2, '0') }
})
const files = rows('files.tsv')
const ticketOf = new Map(tickets.map((t) => [`${t.feature}/${t.number}`, t]))
const ticketAt = new Map(tickets.map((t) => [t.newPath, t]))

// Alt → neu für Dateien, und für Ordner, deren Dateien alle am selben neuen Ort landen.
const fileMap = new Map([...tickets, ...files].map(({ oldPath, newPath }) => [oldPath, newPath]))
const dirMap = new Map()
const dirConflict = new Set()
for (const [oldPath, newPath] of fileMap) {
  let o = posix.dirname(oldPath)
  let n = posix.dirname(newPath)
  // Aufwärts, solange beide Ordner gleich heißen; der Feature-Ordner selbst bleibt aus.
  while (o.split('/').length > 2) {
    if (dirMap.has(o) && dirMap.get(o) !== n) dirConflict.add(o)
    else dirMap.set(o, n)
    if (posix.basename(o) !== posix.basename(n)) break
    o = posix.dirname(o)
    n = posix.dirname(n)
  }
}
for (const dir of dirConflict) dirMap.delete(dir)

// Hauptbereich eines alten Features: wo seine spec.md jetzt liegt.
// Ohne spec.md (git-clone): der Bereich seiner Tickets.
const mainArea = Object.fromEntries(
  FEATURES.map((f) => [f, fileMap.has(`.scratch/${f}/spec.md`) ? /^\.scratch\/([^/]+)\//.exec(fileMap.get(`.scratch/${f}/spec.md`))[1] : tickets.find((t) => t.feature === f).area])
)

/** Neuer Ort eines alten Pfads (relativ zur Wurzel), oder `undefined`. */
function mapPath(path) {
  const slash = path.endsWith('/') ? '/' : ''
  const p = posix.normalize(path).replace(/\/$/, '')
  if (fileMap.has(p)) return fileMap.get(p)
  if (dirMap.has(p)) return dirMap.get(p) + slash
  let m = /^\.scratch\/([^/]+)\/issues\/(\d+)$/.exec(p)
  if (m && ticketOf.has(`${m[1]}/${m[2].padStart(2, '0')}`)) {
    const t = ticketOf.get(`${m[1]}/${m[2].padStart(2, '0')}`)
    return `.scratch/${t.area}/issues/${t.newNumber}`
  }
  m = /^\.scratch\/([^/]+)(\/issues)?$/.exec(p)
  if (m && mainArea[m[1]]) return `.scratch/${mainArea[m[1]]}${m[2] ?? ''}${slash}`
  // Muster wie assets/09-*.jpg: Ordner abbilden, Name behalten.
  if (p.includes('*') && dirMap.has(posix.dirname(p))) return `${dirMap.get(posix.dirname(p))}/${posix.basename(p)}`
  return undefined
}

const idFor = (t, fromArea) => (t.area === fromArea ? t.newNumber : `${t.area}/${t.newNumber}`)
const fullId = (t) => `${t.area}/${t.newNumber}`

// A: Markdown-Links relativ zur Datei.
function rewriteLinks(text, oldPath, newPath) {
  return text.replace(/\[([^\]\n]*)\]\(([^)\s]+)\)/g, (all, label, href) => rewriteLink(label, href, oldPath, newPath) ?? all)
}

/** Ein Link `[label](href)` mit neuem Ziel, oder `undefined`, wenn er bleibt, wie er ist. */
function rewriteLink(label, href, oldPath, newPath) {
  if (/^([a-z]+:|#|\/|\$\{)/i.test(href)) return undefined
  const [path, anchor = ''] = href.split(/(?=#)/)
  const slash = path.endsWith('/') ? '/' : ''
  const oldTarget = posix.normalize(posix.join(posix.dirname(oldPath), path))
  const mapped = mapPath(oldTarget + slash)
  if (!mapped && oldPath === newPath) return undefined
  if (!mapped && !existsSync(oldTarget)) {
    // Schon vorher kein Ziel: Links von der Wurzel aus (wie in einer PR-Beschreibung) bleiben so geschrieben.
    const fromRoot = mapPath(posix.normalize(path) + slash)
    return fromRoot ? `[${label}](${fromRoot}${anchor})` : undefined
  }
  const target = mapped ?? oldTarget
  let rel = posix.relative(posix.dirname(newPath), target.replace(/\/$/, '')) || '.'
  if (target.endsWith('/')) rel += '/'
  return `[${ticketLabel(label, target, newPath)}](${rel}${anchor})`
}

/** Linktext, der die alte Nummer des Ziel-Tickets ist, bekommt die neue. */
function ticketLabel(label, target, newPath) {
  const t = ticketAt.get(target)
  const number = /^(#?)(\d{1,2})$/.exec(label)
  if (!t || !number || number[2].padStart(2, '0') !== t.number) return label
  const fromArea = newPath.startsWith('.scratch/') ? newPath.split('/')[1] : undefined
  return number[1] + (fromArea ? idFor(t, fromArea) : fullId(t))
}

// D: Pfade in Backticks relativ zur Datei (`../assets/…`) oder zum alten Feature-Ordner (`assets/…`).
function rewriteBacktickPaths(text, oldPath, newPath, feature) {
  const newRoot = newPath.split('/').slice(0, 2).join('/')
  return text.replace(/`((?:\.\.\/)*(?:assets|research|prototype|nachlauf|issues)\/?[^`\s]*)`/g, (all, path) => {
    const fromFile = path.startsWith('../')
    const base = fromFile ? posix.dirname(oldPath) : `.scratch/${feature}`
    const mapped = mapPath(posix.join(base, path) + (path.endsWith('/') && !posix.join(base, path).endsWith('/') ? '/' : ''))
    if (!mapped) return all
    const from = fromFile ? posix.dirname(newPath) : newRoot
    let rel = posix.relative(from, mapped.replace(/\/$/, ''))
    if (mapped.endsWith('/')) rel += '/'
    return `\`${rel}\``
  })
}

// E: Die Zeile `Blocked by` eines Tickets.
function rewriteBlockedBy(text, t) {
  return text.replace(/^((?:\*\*)?Blocked by:(?:\*\*)?)(.*)$/m, (all, label, value) => {
    const local = (n) => ticketOf.get(`${t.feature}/${n.padStart(2, '0')}`)
    const semi = value.indexOf(';')
    let head = semi < 0 ? value : value.slice(0, semi)
    const tail = semi < 0 ? '' : value.slice(semi)
    if (/none|keine/i.test(head) || !head.trim()) {
      head = head.replace(/\b(\d{2})\b/g, (n) => (local(n) ? idFor(local(n), t.area) : n))
    } else if (/\bbis\b/.test(head)) {
      // `01 bis 22` oder `Phase 0 ([01](…) bis [08](…))`: ausschreiben, ein Name davor bleibt in Klammern.
      const r = /\[?(\d{1,2})\]?(?:\([^)]*\))?\s*bis\s*\[?(\d{1,2})\]?/.exec(head)
      const ids = []
      for (let n = Number(r[1]); n <= Number(r[2]); n++) if (local(String(n))) ids.push(idFor(local(String(n)), t.area))
      const name = head.slice(0, r.index).replace(/[\s(]+$/, '').trim()
      head = ` ${ids.join(', ')}${name ? ` (${name})` : ''}`
    } else {
      head = head
        .replace(/\[(\d+)\]/g, (all2, n) => (local(n) ? `[${idFor(local(n), t.area)}]` : all2))
        .replace(/(^|[,\s])(\d{1,2})(?=\s*(?:\(|,|:|$))/g, (all2, pre, n) => (local(n) ? pre + idFor(local(n), t.area) : all2))
    }
    return label + head + tail
  })
}

// C: `<altes-feature>/NN`, auch Ketten wie `windows-terminal/03` und `/04`.
function rewriteTicketRefs(text) {
  const re = new RegExp(String.raw`(?<![\w/.-])(${F})/(\d{1,2})(?![\w-])((?:\`?\s*(?:,|und|and|oder|or)\s*\`?/\d{1,2}(?![\w-]))*)`, 'g')
  return text.replace(re, (all, feature, n, chain) => {
    const t = ticketOf.get(`${feature}/${n.padStart(2, '0')}`)
    if (!t) return all
    const rest = chain.replace(/\/(\d{1,2})/g, (all2, m) => {
      const u = ticketOf.get(`${feature}/${m.padStart(2, '0')}`)
      return u ? fullId(u) : all2
    })
    return fullId(t) + rest
  })
}

// B: `.scratch/<altes-feature>/…` und `<altes-feature>/<datei>`.
function rewriteFeaturePaths(text) {
  const re = new RegExp(String.raw`(?<![\w/.-])(\.scratch/)?(${F})(/[\w./*-]*)?`, 'g')
  return text.replace(re, (all, prefix = '', feature, rest = '') => {
    if (!prefix && !rest) return all
    if (!prefix && /^\/\d{1,2}$/.test(rest)) return all
    // Satzzeichen am Ende gehören nicht zum Pfad.
    const trail = /[.]+$/.exec(rest)?.[0] ?? ''
    const path = `.scratch/${feature}${rest.slice(0, rest.length - trail.length)}`
    const mapped = mapPath(path)
    if (!mapped) return all
    return (prefix ? mapped : mapped.replace(/^\.scratch\//, '')) + trail
  })
}

const changed = []
function update(path, fn) {
  const before = readFileSync(path, 'utf8')
  const after = fn(before)
  if (after !== before) {
    writeFileSync(path, after)
    changed.push(path)
  }
}

// Verschobene Markdown-Dateien.
for (const [oldPath, newPath] of fileMap) {
  if (!newPath.endsWith('.md')) continue
  const feature = oldPath.split('/')[1]
  const t = ticketAt.get(newPath)
  update(newPath, (text) => {
    // Zuerst `Blocked by` (liest die alten Nummern, auch in Linktexten), dann die Links.
    if (t) text = rewriteBlockedBy(text, t)
    text = rewriteLinks(text, oldPath, newPath)
    text = rewriteBacktickPaths(text, oldPath, newPath, feature)
    text = rewriteTicketRefs(text)
    text = rewriteFeaturePaths(text)
    if (t) {
      text = text.replace(/^# \d+:/m, `# ${t.newNumber}:`)
      text = text.replace(/^(# .*)$/m, `$1\n\n**Früher:** \`${t.feature}/${t.number}\``)
    }
    return text
  })
}

// Dateien außerhalb von .scratch.
const SKIP = new Set(['node_modules', '.git', 'out', 'dist', 'out-e2e', 'out-e2e-real', '.claude', '.scratch', 'build', 'artifacts'])
function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = dir === '.' ? name : join(dir, name)
    if (SKIP.has(name) || path === OUT || path === 'scripts/scratch-migration') return []
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}
for (const path of walk('.')) {
  if (!/\.(md|ts|mts|mjs|cjs|js|vue|json|ya?ml|html)$/.test(path)) continue
  update(path, (text) => {
    if (!new RegExp(String.raw`(${F})/`).test(text)) return text
    text = rewriteLinks(text, path, path)
    text = rewriteTicketRefs(text)
    return rewriteFeaturePaths(text)
  })
}

// spec.md je Bereich.
for (const [area, { title, description }] of Object.entries(AREAS)) {
  const specs = files.filter((f) => f.newPath.startsWith(`.scratch/${area}/specs/`) && /\/specs\/[^/]+\.md$/.test(f.newPath) && f.oldPath.endsWith('/spec.md'))
  const lines = ['---', `title: "${title}"`, `description: "${description}"`, '---', '', `# ${title}`, '',
    'Der Bereich sammelt die Tickets mehrerer früherer Features. Jedes Ticket nennt unter **Früher:** seine alte Nummer.', '',
    '## Spezifikationen', '']
  for (const spec of specs) {
    const text = readFileSync(spec.newPath, 'utf8')
    const specTitle = /^title:\s*"?(.*?)"?\s*$/m.exec(text)?.[1] ?? posix.basename(spec.newPath, '.md')
    const specDescription = /^description:\s*"?(.*?)"?\s*$/m.exec(text)?.[1] ?? ''
    const old = spec.oldPath.split('/')[1]
    lines.push(`- [${specTitle}](specs/${posix.basename(spec.newPath)}) (früher \`${old}\`)${specDescription ? `: ${specDescription}` : ''}`)
  }
  const others = files.filter((f) => f.newPath.startsWith(`.scratch/${area}/specs/`) && !f.oldPath.endsWith('/spec.md'))
  if (others.length) {
    lines.push('', 'Dazu:', '')
    for (const f of others) lines.push(`- [${posix.basename(f.newPath)}](specs/${posix.basename(f.newPath)}) (früher \`${f.oldPath.replace(/^\.scratch\//, '')}\`)`)
  }
  const foreign = [...new Set(tickets.filter((t) => t.area === area && mainArea[t.feature] !== area).map((t) => t.feature))]
  if (foreign.length) {
    lines.push('', 'Tickets aus Features, deren Spezifikation in einem anderen Bereich liegt:', '')
    for (const f of foreign) {
      const nums = tickets.filter((t) => t.area === area && t.feature === f).map((t) => t.newNumber).join(', ')
      lines.push(`- \`${f}\` ([Spezifikation](../${mainArea[f]}/specs/${f}.md)): ${nums}`)
    }
  }
  const path = `.scratch/${area}/spec.md`
  if (existsSync(path)) throw new Error(`Gibt es schon: ${path}`)
  writeFileSync(path, lines.join('\n') + '\n')
  changed.push(path)
}

console.log(`${changed.length} Dateien geändert`)
console.log(changed.filter((p) => !p.startsWith('.scratch/')).join('\n'))
