// Findet die Claude-Code-Sitzungen eines Pull Requests und zählt ihre Signale für `pr-retro`:
//   npm run pr:sitzungen -- <pr-nummer|branch> [--also <branch>]… [--projects <ordner>] [--all] [--since <iso>]
//                           [--json] [--no-gh] [--codex]
// Eine Sitzung gehört zum PR, wenn eine ihrer Zeilen auf dem Kopf-Branch oder einem Teil-Branch `pr-<n>/…` lief
// (`gitBranch`) oder Claude Code sie mit dem PR verknüpfte (`pr-link`). Gesucht wird in den Sitzungsordnern
// (`~/.claude/projects/<pfad mit - statt Trennzeichen>`) des Hauptcheckouts, der Worktrees des PRs und der Ordner
// `…--claude-worktrees-pr-<n>-*` (auch wenn die Worktrees schon entfernt sind); `--all` nimmt jeden Ordner des
// Repositorys. Subagenten (`<sitzung>/subagents/agent-*.jsonl`) zählen bei ihrer Sitzung. Die Ausgabe enthält nur
// Zählungen, Sitzungs-IDs, Zeitpunkte und Befehlsschlüssel, nie Text aus den Nachrichten. Die Logik steht in
// scripts/lib/pr-sessions.mjs.
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { ghFailure, parseJson, reasonText } from '../lib/ci-failures.mjs'
import { parseRecordFile } from '../lib/pr-record.mjs'
import {
  belongsToPr,
  commitRange,
  encodeProjectDir,
  findPrRecord,
  formatReport,
  joinedSubagents,
  needlesOf,
  parseArgs,
  parseLines,
  projectDirs,
  prRefOf,
  prWorktrees,
  reviewCounts,
  searchFrom,
  subagentType,
  summarizeCommits,
  summarizeRuns,
  summarizeSession,
  totalsOf
} from '../lib/pr-sessions.mjs'

const args = parseArgs(process.argv.slice(2))

/** @param {string} message @returns {never} */
function fail(message) {
  console.error(message)
  process.exit(1)
}

/** @param {string} program @param {string[]} argv */
function run(program, argv) {
  const result = spawnSync(program, argv, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const code = result.error && 'code' in result.error ? String(result.error.code) : undefined
  return {
    ok: result.status === 0,
    stdout: String(result.stdout),
    stderr: String(result.stderr),
    code,
    status: result.status
  }
}

/**
 * @param {string[]} argv
 * @returns {any}
 */
function gh(argv) {
  if (!args.gh) return undefined
  const result = run('gh', argv)
  if (result.ok) return parseJson(result.stdout)
  console.error(
    `gh ${argv.slice(0, 2).join(' ')}: ${reasonText(ghFailure(result))} ${result.stderr.trim().split('\n')[0] ?? ''}`
  )
  return undefined
}

/** @param {string[]} argv */
function git(argv) {
  const result = run('git', argv)
  return result.ok ? result.stdout.trim() : ''
}

/** @param {string} folder */
function readRecords(folder) {
  if (!existsSync(folder)) return []
  const names = readdirSync(folder).filter((name) => name.endsWith('.md'))
  return names.map((name) => parseRecordFile(readFileSync(join(folder, name), 'utf8'))?.meta)
}

const target =
  args.target ?? fail('Aufruf: npm run pr:sitzungen -- <pr-nummer|branch> [--also <branch>] [--all] [--json] [--codex]')
const record = findPrRecord(readRecords(join(process.cwd(), '.minimap', 'pull-requests')), target)
const remote = gh([
  'pr',
  'view',
  target.replace('#', ''),
  '--json',
  'number,headRefName,baseRefName,createdAt,headRefOid,mergeCommit'
])
const ref = prRefOf({ target, record, remote, also: args.also })
const head = ref.head ?? fail(`Kein Branch für PR ${target}: weder GitHub noch ein Datensatz kennt ihn.`)
const pr = { ...ref, head }

const headRef = git(['rev-parse', '--verify', '--quiet', head]) ? head : `origin/${head}`
const range = commitRange({ base: pr.base, head: headRef, remote })
const commits = summarizeCommits(git(['log', '--format=%H%x1f%P%x1f%aI%x1f%s', range]), pr.number)
const since = args.since ?? searchFrom([commits.first, pr.createdAt])
const limits = args.since === undefined ? {} : { since: args.since }

const main = dirname(git(['rev-parse', '--path-format=absolute', '--git-common-dir']))
const prefix = encodeProjectDir(resolve(main))
const roots = [main, ...prWorktrees(git(['worktree', 'list', '--porcelain']), pr)]
if (pr.worktree) roots.push(resolve(main, pr.worktree))
const wanted = roots.map((p) => encodeProjectDir(resolve(p)))
const projects = args.projects ?? join(homedir(), '.claude', 'projects')
const hasProjects = existsSync(projects)
if (!hasProjects && (!args.codex || args.projects)) fail(`Kein Sitzungsordner unter ${projects}.`)
const dirs = projectDirs(hasProjects ? readdirSync(projects) : [], { prefix, wanted, number: pr.number, all: args.all })
const needles = needlesOf(pr)
const scanned = { dirs: dirs.length, files: 0, badLines: 0 }

/** @param {string} file */
function linesOf(file) {
  const parsed = parseLines(readFileSync(file, 'utf8'))
  scanned.badLines += parsed.bad
  return parsed.lines
}

/** @param {string} file */
function metaOf(file) {
  return existsSync(file) ? parseJson(readFileSync(file, 'utf8')) : undefined
}

/**
 * Die Subagenten einer Sitzung mit ihrem Typ aus `<agent>.meta.json`; sie zählen ganz.
 * @param {string} folder
 */
function subagentsOf(folder) {
  if (!existsSync(folder)) return []
  return readdirSync(folder)
    .filter((name) => name.endsWith('.jsonl'))
    .map((name) => ({
      type: subagentType(metaOf(join(folder, name.replace(/\.jsonl$/, '.meta.json')))),
      summary: summarizeSession(linesOf(join(folder, name)), pr, { ...limits, wholeSession: true })
    }))
}

/** @param {string} file */
function isCandidate(file) {
  if (since !== undefined && statSync(file).mtimeMs < since) return false
  scanned.files++
  const text = readFileSync(file, 'utf8')
  return needles.some((needle) => text.includes(needle))
}

const sessions = []
for (const dir of dirs) {
  const names = readdirSync(join(projects, dir)).filter((name) => name.endsWith('.jsonl'))
  for (const name of names.filter((n) => isCandidate(join(projects, dir, n)))) {
    const summary = summarizeSession(linesOf(join(projects, dir, name)), pr, limits)
    if (!belongsToPr(summary)) continue
    const id = name.replace(/\.jsonl$/, '')
    const subagents = joinedSubagents(summary, subagentsOf(join(projects, dir, id, 'subagents')))
    sessions.push({ id, file: `${dir}/${name}`, summary, subagents })
  }
}
sessions.sort((a, b) => String(a.summary.start).localeCompare(String(b.summary.start)))

const runList = gh(['run', 'list', '--branch', head, '--limit', '500', '--json', 'conclusion,status,workflowName'])
const runs = args.gh ? summarizeRuns(runList) : undefined
const view = pr.number === undefined ? undefined : gh(['pr', 'view', String(pr.number), '--json', 'reviews,comments'])
const inline = view
  ? run('gh', ['api', `repos/{owner}/{repo}/pulls/${pr.number}/comments`, '--paginate', '--jq', '.[].id'])
  : undefined
const reviews = view ? reviewCounts(view, inline?.ok ? inline.stdout : '') : undefined

const report = { pr: { head, number: pr.number }, sessions, scanned, commits, runs, reviews }
if (args.codex) {
  const { codexReport, formatCodex } = await import('../lib/pr-codex.ts')
  const codex = await codexReport({
    home: process.env.CODEX_HOME || join(homedir(), '.codex'),
    remote: git(['remote', 'get-url', 'origin']),
    roots,
    pr,
    since: args.since
  })
  console.log(
    args.json
      ? JSON.stringify({ ...report, ...totalsOf(sessions), codex }, null, 2)
      : formatReport(report) + '\n\n' + formatCodex(codex)
  )
} else {
  console.log(args.json ? JSON.stringify({ ...report, ...totalsOf(sessions) }, null, 2) : formatReport(report))
}
