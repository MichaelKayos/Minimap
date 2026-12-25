// Der Datensatz eines Pull Requests unter .minimap/pull-requests/<id>.md: reine Auswertung, ohne Dateien und gh.
// Der Datensatz ist der PR (lokal zuerst): eigene ID, Stufe, Zuweisungen, Mitarbeitende, Arbeitsstand, Branch, Basis,
// Worktree, Kommentare; `github` bleibt null, bis der PR auf GitHub verknüpft ist. Das Kommandozeilenprogramm dazu ist
// .claude/skills/claim-pr/pr-record.mjs. Fassung 1 (Datei <nummer>-<slug>.md, GitHub-Felder oben) wird beim Lesen
// zu Fassung 3. Fassung 4 (mit Azure DevOps gekoppelt, ADR 0058) schreibt nur Minimap selbst: Hier gilt sie als nicht
// lesbar, damit kein Schritt sie zurückstuft.
import { createHash } from 'node:crypto'
import { parse } from 'yaml'

const SCHEMA_VERSION = 3

export const FIELDS =
  'number,title,url,id,state,isDraft,closed,closedAt,createdAt,updatedAt,mergedAt,mergedBy,author,assignees,labels,milestone,baseRefName,headRefName,headRefOid,headRepository,headRepositoryOwner,isCrossRepository,maintainerCanModify,mergeable,mergeStateStatus,reviewDecision,reviewRequests,latestReviews,statusCheckRollup,additions,deletions,changedFiles,commits,closingIssuesReferences,autoMergeRequest,comments,body'

/** Die Stufen in ihrer Reihenfolge; auf GitHub je ein Label `stage:<stufe>`. */
export const STAGES = ['ideation', 'design', 'refinement', 'in-development', 'in-review']

/** Abgelöste Labels und die Stufe, die an ihre Stelle tritt. */
const RETIRED_LABELS = { 'in-development': 'in-development', 'ready-for-review': 'in-review' }

/** Abschnitte unter der Beschreibung, die das Schreiben behält. Der Spiegel der GitHub-Kommentare entsteht neu. */
const KEPT_SECTIONS = ['Kommentare', 'Übergaben', 'Mitarbeit']
const MIRROR = '## Kommentare auf GitHub'
const MARKER = /<!--\s*minimap-pr:\s*([\w-]+)\s*-->/
const FAILING = ['failure', 'error', 'timed_out', 'action_required', 'startup_failure']

const login = (u) => u?.login ?? u?.name ?? u?.slug ?? null

/** Kurzer Slug aus Titel oder Branch, höchstens `max` Zeichen, an einer Wortgrenze gekürzt. */
function slugOf(title, max = 48) {
  const slug = String(title)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s/-]/g, '')
    .trim()
    .replace(/[\s_/]+/g, '-')
  if (slug.length <= max) return slug || 'pr'
  return slug.slice(0, max).replace(/-[^-]*$/, '') || slug.slice(0, max)
}

/**
 * Die ID eines PRs: `pr-<slug des Branchs>-<7 Zeichen Hash>`. Branch und `seed` (node_id auf GitHub, sonst Branch und
 * Zeit) ändern sich nie, anders als der Titel: So kommt jeder Checkout auf dieselbe ID.
 */
export function idFor(branch, seed) {
  const hash = createHash('sha1').update(String(seed)).digest('hex').slice(0, 7)
  return `pr-${slugOf(branch, 32)}-${hash}`
}

/** Die Zeile, die eine lokal entstandene ID in der Beschreibung auf GitHub festhält. */
export function idMarker(id) {
  return `<!-- minimap-pr: ${id} -->`
}

/** Die Vorlage als leere Beschreibung: ohne ihre Kommentare; Zeilen, in denen mehr als der Kommentar steht, bleiben. */
export function emptyDescription(template) {
  return template
    .replaceAll('\r\n', '\n')
    .replace(/^<!--[\s\S]*?-->\n*/gm, '')
    .replace(/[ \t]*<!--[\s\S]*?-->/g, '')
    .trim()
}

/** Die ID aus der Markierung einer Beschreibung, oder null. */
export function idFromBody(body) {
  return MARKER.exec(body ?? '')?.[1] ?? null
}

/** Die Stufe aus den Labels: `stage:<stufe>` geht vor, sonst ein abgelöstes Label, sonst null. */
export function stageOf(labels) {
  const stage = labels.find((l) => l.startsWith('stage:'))?.slice(6)
  if (stage && STAGES.includes(stage)) return stage
  return labels.map((l) => RETIRED_LABELS[l]).find(Boolean) ?? null
}

/** Ergebnis eines Checks: Abschluss, sonst Zustand, sonst Status, sonst ausstehend. */
function resultOf(check) {
  const value = [check.conclusion, check.state, check.status].find(Boolean) ?? 'PENDING'
  return value.toLowerCase()
}

function checksOf(rollup) {
  const checks = (rollup ?? []).map((c) => ({ name: c.name ?? c.context, result: resultOf(c) }))
  const count = (results) => checks.filter((c) => results.includes(c.result)).length
  return {
    passing: count(['success', 'neutral']),
    failing: count(FAILING),
    pending: count(['pending', 'queued', 'in_progress', 'expected', 'waiting', 'requested']),
    skipped: count(['skipped', 'cancelled', 'stale']),
    failing_names: checks.filter((c) => FAILING.includes(c.result)).map((c) => c.name)
  }
}

function headRepository(pr) {
  return pr.headRepositoryOwner && pr.headRepository
    ? `${login(pr.headRepositoryOwner)}/${pr.headRepository.name}`
    : null
}

const lower = (value) => value?.toLowerCase()
const logins = (list) => (list ?? []).map(login)

function prIdentity(pr) {
  return {
    number: pr.number,
    url: pr.url,
    node_id: pr.id,
    state: lower(pr.state),
    draft: pr.isDraft,
    author: login(pr.author),
    assignees: logins(pr.assignees),
    labels: (pr.labels ?? []).map((l) => l.name),
    milestone: pr.milestone?.title ?? null,
    head_sha: pr.headRefOid,
    head_repository: headRepository(pr),
    cross_repository: pr.isCrossRepository,
    maintainer_can_modify: pr.maintainerCanModify
  }
}

function prReview(pr) {
  return {
    mergeable: lower(pr.mergeable),
    merge_state: lower(pr.mergeStateStatus),
    auto_merge: !!pr.autoMergeRequest,
    review_decision: lower(pr.reviewDecision) || null,
    review_requests: logins(pr.reviewRequests),
    reviews: (pr.latestReviews ?? []).map((r) => ({ by: login(r.author), state: lower(r.state), at: r.submittedAt })),
    checks: checksOf(pr.statusCheckRollup)
  }
}

function prHistory(pr) {
  return {
    additions: pr.additions,
    deletions: pr.deletions,
    changed_files: pr.changedFiles,
    commits: (pr.commits ?? []).length,
    comments: (pr.comments ?? []).length,
    closing_issues: (pr.closingIssuesReferences ?? []).map((i) => i.url ?? i.number),
    created_at: pr.createdAt,
    updated_at: pr.updatedAt,
    closed_at: pr.closedAt || null,
    merged_at: pr.mergedAt || null,
    merged_by: login(pr.mergedBy)
  }
}

/** Der Block `github` aus `gh pr view --json`. */
function githubBlock(pr, now) {
  return { ...prIdentity(pr), ...prReview(pr), ...prHistory(pr), synced_at: now }
}

/** Ein neuer Datensatz ohne GitHub. */
export function newMeta({
  title,
  branch,
  base = 'main',
  assignee = null,
  worktree = null,
  stage = 'ideation',
  now,
  seed
}) {
  return {
    schema_version: SCHEMA_VERSION,
    id: idFor(branch, seed ?? `${branch}@${now}`),
    title,
    stage,
    assignees: assignee ? [assignee] : [],
    collaborators: [],
    claim: { status: assignee ? 'claimed' : 'open', since: assignee ? now : null },
    blocked_by: [],
    arbeitsstand: null,
    branch,
    base,
    worktree,
    created_at: now,
    updated_at: now,
    github: null
  }
}

const contributors = (labels) => labels.filter((l) => l.startsWith('contributor:')).map((l) => l.slice(12))
const union = (...lists) => [...new Set(lists.flat().filter(Boolean))]

/** Frühere Ansprüche getrennt von den auf GitHub bestätigten Zuweisungen aufbewahren. */
function migrateAssignments({ owner, ...rest }) {
  const next = { ...rest, schema_version: SCHEMA_VERSION }
  if (!rest.github) return { ...next, assignees: owner ? [owner] : [] }
  const assignees = rest.github.assignees ?? []
  const github = { ...rest.github, assignees }
  if (!owner || assignees.some((name) => lower(name) === lower(owner))) return { ...next, github }
  return { ...next, github, claim: { ...rest.claim, pending_assignees: [owner] } }
}

/** Fassung 1 bündelt zuerst die GitHub-Felder wie Fassung 2. Beide übernehmen danach die Zuweisungen. */
export function migrate(meta, body = '') {
  if (meta.schema_version === SCHEMA_VERSION) return meta
  if (meta.schema_version === 2) return migrateAssignments(meta)
  const labels = meta.labels ?? []
  const { number, url, node_id, state, draft, author, assignees, milestone, head_sha, synced_at } = meta
  const rest = { head_repository: meta.head_repository, cross_repository: meta.cross_repository }
  return migrateAssignments({
    schema_version: 2,
    id: idFromBody(body) ?? idFor(meta.head ?? meta.title, node_id ?? number),
    title: meta.title,
    stage: stageOf(labels),
    owner: meta.claim?.owner ?? null,
    collaborators: contributors(labels),
    claim: { status: meta.claim?.status ?? 'open', since: meta.claim?.since ?? null },
    blocked_by: [],
    arbeitsstand: null,
    branch: meta.head,
    base: meta.base,
    worktree: meta.claim?.worktree ?? null,
    created_at: meta.created_at,
    updated_at: synced_at,
    github: {
      ...{ number, url, node_id, state, draft, author, assignees, labels, milestone, head_sha, ...rest },
      ...pick(meta, GITHUB_TAIL),
      synced_at
    }
  })
}

const GITHUB_TAIL = [
  'maintainer_can_modify',
  'mergeable',
  'merge_state',
  'auto_merge',
  'review_decision',
  'review_requests',
  'reviews',
  'checks',
  'additions',
  'deletions',
  'changed_files',
  'commits',
  'closing_issues',
  'updated_at',
  'closed_at',
  'merged_at',
  'merged_by'
]

function pick(object, keys) {
  return Object.fromEntries(keys.filter((k) => k in object).map((k) => [k, object[k]]))
}

function claimSince(previous, active, assignee, now) {
  const before = previous?.github?.assignees ?? previous?.assignees ?? []
  const old = union(before, previous?.claim?.pending_assignees ?? []).map(lower)
  if (active.length === old.length && active.every((name) => old.includes(lower(name)))) {
    return previous?.claim?.since ?? null
  }
  return assignee && active.includes(assignee) ? now : null
}

/** Ausstehende Übernahmen bleiben erhalten, bis GitHub die Zuweisung bestätigt. */
export function claimOf(previous, { event = undefined, assignee = undefined, assignees, now }) {
  const prior = previous?.claim
  const confirmed = assignees.map(lower)
  const pending = (prior?.pending_assignees ?? []).filter((name) => !confirmed.includes(lower(name)))
  const active = union(assignees, pending)
  if (!active.length) {
    const released = event === 'released' || prior?.status === 'released'
    return { status: released ? 'released' : 'open', since: null }
  }
  const since = claimSince(previous, active, assignee, now)
  return { status: 'claimed', since, ...(pending.length ? { pending_assignees: pending } : {}) }
}

/** Kleiner Abgleich aus der PR-Liste. Alle übrigen Felder bleiben beim letzten vollständigen Stand. */
export function triageMeta(previous, pr, now) {
  const github = previous.github
  if (!github || github.number !== pr.number || github.url !== pr.html_url || pr.state !== 'open') return null
  if (!Array.isArray(pr.labels) || !Array.isArray(pr.assignees)) return null
  const labels = pr.labels.map((label) => label?.name)
  const assignees = pr.assignees.map((person) => person?.login)
  if ([...labels, ...assignees].some((name) => typeof name !== 'string' || !name)) return null
  if (JSON.stringify([labels, assignees]) === JSON.stringify([github.labels, github.assignees])) return previous
  return {
    ...previous,
    updated_at: now,
    stage: stageOf(labels) ?? previous.stage,
    claim: claimOf(previous, { assignees, now }),
    github: { ...github, labels, assignees }
  }
}

/** Art eines Blockers aus seinem Verweis: PR-ID oder `#<n>`, Ticketpfad unter `.scratch/`, Issue-URL, sonst `other`. */
export function blockerKind(ref) {
  if (/^pr-/.test(ref) || /^#\d+$/.test(ref) || /\/pull\/\d+/.test(ref)) return 'pr'
  if (/^\.scratch\/.+\.md$/.test(ref)) return 'ticket'
  if (/\/issues\/\d+/.test(ref)) return 'issue'
  return 'other'
}

/**
 * Blocker nach einem Schritt: `block` fügt einen Verweis hinzu (derselbe Verweis bekommt nur den neuen Grund),
 * `unblock` nimmt einen weg, `all` alle.
 */
export function blockersOf(previous, { block, reason, unblock, now }) {
  let list = (previous ?? []).filter((b) => unblock !== 'all' && b.ref !== unblock)
  if (block) {
    const since = list.find((b) => b.ref === block)?.since ?? now
    list = [
      ...list.filter((b) => b.ref !== block),
      { ref: block, kind: blockerKind(block), reason: reason ?? null, since }
    ]
  }
  return list
}

/** Was ein Schritt von GitHub übernimmt; ohne `pr` nichts. */
function fromGitHub(pr, now) {
  if (!pr) return {}
  return {
    labels: (pr.labels ?? []).map((l) => l.name),
    id: idFromBody(pr.body) ?? idFor(pr.headRefName ?? pr.title, pr.id ?? pr.number),
    title: pr.title,
    branch: pr.headRefName,
    base: pr.baseRefName,
    created_at: pr.createdAt,
    github: githubBlock(pr, now)
  }
}

/**
 * Fassung 3 nach einem Schritt. `pr`: die Ausgabe von `gh pr view --json` oder null (nur lokal). `options`: `assignee`,
 * `event`, `contributor`, `worktree`, `stage` (ausdrücklich gesetzt), `block`, `reason`, `unblock`, `now`. Die ID und das Erstelldatum bleiben.
 */
export function updateMeta(previous, pr, options) {
  const { now } = options
  const remote = fromGitHub(pr, now)
  const kept = previous ?? {}
  const latest = (key) => remote[key] ?? kept[key] ?? null
  const github = latest('github')
  const local = options.assignee ? [options.assignee] : (kept.assignees ?? [])
  const assignees = github?.assignees ?? (options.event === 'released' ? [] : local)
  return {
    schema_version: SCHEMA_VERSION,
    id: kept.id ?? remote.id,
    title: latest('title'),
    stage: options.stage ?? (remote.labels && stageOf(remote.labels)) ?? kept.stage ?? null,
    ...(github ? {} : { assignees }),
    claim: claimOf(previous, { ...options, assignees }),
    collaborators: union(kept.collaborators ?? [], contributors(remote.labels ?? []), options.contributor),
    blocked_by: blockersOf(kept.blocked_by, options),
    arbeitsstand: kept.arbeitsstand ?? null,
    branch: latest('branch'),
    base: latest('base'),
    worktree: options.worktree ?? kept.worktree ?? null,
    created_at: kept.created_at ?? remote.created_at ?? now,
    updated_at: now,
    github
  }
}

/** Die Fassung, wenn sie neuer ist, als dieses Skript kennt; sonst null. */
export function newerVersion(text) {
  const head = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text)?.[1] ?? ''
  const version = Number(/^schema_version:\s*["']?(\d+)/m.exec(head)?.[1])
  return version > SCHEMA_VERSION ? version : null
}

/**
 * Liest einen Datensatz: Frontmatter (als Fassung 3), Beschreibung und die behaltenen Abschnitte; null ohne Frontmatter
 * oder bei einer neueren Fassung.
 */
export function parseRecordFile(text) {
  const normalized = text.replace(/\r\n/g, '\n')
  const match = /^---\n([\s\S]*?)\n---\n/.exec(normalized)
  if (!match || newerVersion(normalized)) return null
  const { description, sections } = splitBody(normalized.slice(match[0].length))
  return { meta: migrate(parse(match[1] ?? '') ?? {}, description), description, sections }
}

function splitBody(rest) {
  const lines = rest.replace(/^\n*# .*\n/, '').split('\n')
  if (/^\n*`pr-/.test(lines.slice(0, 2).join('\n'))) lines.splice(0, lines.findIndex((l) => l.startsWith('`pr-')) + 1)
  const start = lines.findIndex((l) => KEPT_SECTIONS.some((s) => l === `## ${s}`) || l === MIRROR)
  const cut = start === -1 ? lines.length : start
  return { description: lines.slice(0, cut).join('\n').trim(), sections: keptSections(lines.slice(cut)) }
}

/** Die behaltenen Abschnitte als Text, ohne den Spiegel der GitHub-Kommentare. */
function keptSections(lines) {
  const kept = []
  let keep = true
  for (const line of lines) {
    if (line.startsWith('## ')) keep = line !== MIRROR
    if (keep) kept.push(line)
  }
  return kept.join('\n').trim()
}

/** Fügt eine Zeile unter `## <section>` an, legt den Abschnitt bei Bedarf an; eine vorhandene Zeile bleibt einmal. */
export function addLine(sections, section, line) {
  const heading = `## ${section}`
  const text = sections.includes(heading) ? sections : `${sections}\n\n${heading}\n`.trim()
  if (text.split('\n').includes(line)) return text
  const lines = text.split('\n')
  const at = lines.indexOf(heading)
  const end = lines.findIndex((l, i) => i > at && l.startsWith('## '))
  lines.splice(end === -1 ? lines.length : end, 0, line)
  return lines.join('\n').replace(/\n{3,}/g, '\n\n')
}

/** Der Spiegel der GitHub-Kommentare: je Kommentar Datum, Autor, erste Zeile und Verweis. */
export function mirrorOf(comments) {
  if (!comments?.length) return ''
  const line = (c) => {
    const first = (c.body ?? '').trim().split('\n')[0].slice(0, 120)
    return `- ${String(c.createdAt).slice(0, 10)} · ${login(c.author)} · ${first}${c.url ? ` ([Link](${c.url}))` : ''}`
  }
  return `${MIRROR}\n\n${comments.map(line).join('\n')}`
}

/** Frontmatter als YAML; Zeichenketten als JSON-Zeichenketten, die gültiges YAML sind. */
function yaml(value, indent = '') {
  if (value === null || value === undefined) return 'null'
  if (typeof value === 'string') return JSON.stringify(value)
  if (typeof value !== 'object') return String(value)
  if (Array.isArray(value)) {
    if (!value.length) return '[]'
    return value
      .map((v) => `\n${indent}- ${typeof v === 'object' && v ? yaml(v, indent + '  ').trimStart() : yaml(v)}`)
      .join('')
  }
  const keys = Object.keys(value)
  if (!keys.length) return '{}'
  return keys
    .map((k, i) => {
      const v = value[k]
      const nested = v && typeof v === 'object' && (Array.isArray(v) ? v.length : Object.keys(v).length)
      return `${i || indent ? '\n' + indent : ''}${k}:${nested ? yaml(v, indent + '  ') : ' ' + yaml(v)}`
    })
    .join('')
}

/** Der ganze Datensatz als Text. `mirror`: der Spiegel der GitHub-Kommentare (leer ohne GitHub). */
export function renderRecord(meta, description, sections, mirror = '') {
  const where = meta.github ? `[#${meta.github.number}](${meta.github.url})` : 'noch nicht auf GitHub'
  const parts = [
    `---\n${yaml(meta)}\n---`,
    `# ${meta.title}`,
    `\`${meta.id}\` · ${where} · Stufe: ${meta.stage ?? 'keine'}`,
    description || '_Keine Beschreibung._',
    sections || '## Kommentare',
    mirror
  ]
  return `${parts.filter(Boolean).join('\n\n')}\n`
}

/**
 * Der passende Datensatz unter `records` ({ file, meta }): erst die ID, dann die GitHub-Nummer, dann ein noch nicht
 * verknüpfter Datensatz desselben Branchs, dann die Markierung in der Beschreibung.
 */
export function findRecord(records, { id, number, branch, marker }) {
  const by = (test) => records.find((r) => test(r.meta))
  return (
    (id && by((m) => m.id === id)) ||
    (number !== undefined && by((m) => m.github?.number === number)) ||
    (branch && by((m) => !m.github && m.branch === branch)) ||
    (marker && by((m) => m.id === marker)) ||
    null
  )
}

/** Nur das Frontmatter ersetzen, auch bei älteren Notizen mit eigenen Abschnitten. */
export function replaceFrontmatter(text, meta) {
  return text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, () => ['---', yaml(meta), '---', ''].join('\n'))
}
