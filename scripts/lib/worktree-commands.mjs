// Befehle von `npm run worktree:*` (scripts/dev/worktree.mjs): anlegen (auch zu einem PR), auflisten, zusammenführen,
// entfernen und aufräumen. Alles, was git, gh, npm oder das Dateisystem tut, kommt über den Kontext `ctx`; so lässt
// sich jeder Zweig mit einem falschen Kontext prüfen. Fortschritt geht an `ctx.log`, das Ergebnis ist `{ ok, message }`:
// `ok: false` ist eine Ablehnung, die das Skript nach stderr schreibt und mit Exit 1 beendet.
import { join, resolve } from 'node:path'
import * as v from 'valibot'
import { listLines, parseWorktrees, prBranch, prOf, tidyCandidates, worktreeFolder } from './worktree-plan.mjs'

const USAGE = 'Aufruf: node scripts/dev/worktree.mjs add|list|merge|remove|tidy …'
const USAGE_ADD = 'Aufruf: npm run worktree:add -- <branch> [--from <ref>] [--install]'
const USAGE_ADD_PR = 'Aufruf: npm run worktree:add -- --pr <nummer> [<name>]'
const USAGE_MERGE = 'Aufruf: npm run worktree:merge -- <branch> [--into <branch>] [--keep]'
const USAGE_REMOVE = 'Aufruf: npm run worktree:remove -- <pfad|branch> [--delete-branch [--base <ref>]]'
const VALUED = ['--from', '--base', '--pr', '--into']

/**
 * @typedef {{ ok: boolean, out: string, err: string }} Run Ausgabe eines Programms, gekürzt.
 * @typedef {{
 *   cwd: string,
 *   now: () => number,
 *   log: (line: string) => void,
 *   git: (args: string[], options?: { cwd?: string }) => Run,
 *   gh: (args: string[]) => Run,
 *   npmInstall: (cwd: string) => boolean,
 *   fs: {
 *     exists: (path: string) => boolean,
 *     linkKind: (path: string) => 'none' | 'folder' | 'link',
 *     unlink: (path: string) => void,
 *     symlink: (target: string, path: string) => void,
 *     mtimeMs: (path: string) => number | undefined
 *   }
 * }} Context Was die Befehle von außen brauchen; `git` läuft ohne `cwd` in `ctx.cwd`.
 * @typedef {import('./worktree-plan.mjs').Worktree} Tree
 */

const prListSchema = v.array(v.object({ number: v.number(), headRefName: v.string() }))
const prViewSchema = v.object({ headRefName: v.string() })

/** @param {string} message */
const fail = (message) => ({ ok: /** @type {const} */ (false), message })
/** @param {string} [message] */
const done = (message) => (message === undefined ? { ok: /** @type {const} */ (true) } : { ok: true, message })

/**
 * Liest die Argumente nach dem Befehl: Schalter (`--keep`), Optionen mit Wert (`--from <ref>`) und den Rest.
 * @param {string[]} rest
 */
function parseArgs(rest) {
  return {
    flag: (/** @type {string} */ name) => rest.includes(`--${name}`),
    option: (/** @type {string} */ name) => {
      const index = rest.indexOf(`--${name}`)
      return index >= 0 ? rest[index + 1] : undefined
    },
    positional: rest.filter((arg, i) => !arg.startsWith('--') && !VALUED.includes(rest[i - 1] ?? ''))
  }
}

/** Worktrees und der Hauptcheckout (erster Eintrag von `git worktree list`). @param {Context} ctx */
function worktrees(ctx) {
  const list = ctx.git(['worktree', 'list', '--porcelain'])
  if (!list.ok) return fail(list.err || 'git worktree list ist fehlgeschlagen')
  const trees = parseWorktrees(list.out)
  const main = trees[0]?.path
  return main ? { ok: /** @type {const} */ (true), trees, main } : fail('Kein Hauptcheckout gefunden')
}

/** @param {Context} ctx @param {string} path */
const isDirty = (ctx, path) => ctx.git(['status', '--porcelain'], { cwd: path }).out !== ''

/** @param {Context} ctx @param {string} branch */
const branchExists = (ctx, branch) => ctx.git(['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]).ok

/**
 * Löst eine node_modules-Verknüpfung, ohne ihr Ziel anzufassen. Ein echter Ordner bleibt.
 * @param {Context} ctx @param {string} tree
 * @returns {'none' | 'folder' | 'unlinked'}
 */
function unlinkModules(ctx, tree) {
  const link = join(tree, 'node_modules')
  const kind = ctx.fs.linkKind(link)
  if (kind !== 'link') return kind
  ctx.fs.unlink(link)
  return 'unlinked'
}

/**
 * Verlinkt node_modules des Hauptcheckouts in den Worktree; mit `install` oder ohne Quelle installiert npm.
 * @param {Context} ctx @param {string} tree @param {string} main @param {boolean} install
 */
function linkModules(ctx, tree, main, install) {
  const source = join(main, 'node_modules')
  if (install || !ctx.fs.exists(source))
    return ctx.npmInstall(tree) ? done('installiert') : fail('npm install ist fehlgeschlagen')
  ctx.fs.symlink(source, join(tree, 'node_modules'))
  return done(`verlinkt auf ${source}`)
}

/** Offene PRs (Nummer, Kopf-Branch); ohne `gh` oder bei fremder Ausgabe eine leere Liste. @param {Context} ctx */
export function openPrs(ctx) {
  const result = ctx.gh(['pr', 'list', '--state', 'open', '--limit', '500', '--json', 'number,headRefName'])
  const parsed = result.ok ? v.safeParse(prListSchema, parseJson(result.out)) : undefined
  return parsed?.success ? parsed.output : []
}

/** @param {string} text */
function parseJson(text) {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** Kopf-Branch eines PRs, lokal vorhanden (aus `origin` geholt, falls nötig). @param {Context} ctx @param {number} number */
function prHead(ctx, number) {
  const view = ctx.gh(['pr', 'view', String(number), '--json', 'headRefName'])
  const parsed = view.ok ? v.safeParse(prViewSchema, parseJson(view.out)) : undefined
  if (!parsed?.success) return fail(`PR #${number} nicht gefunden: ${view.err}`)
  const head = parsed.output.headRefName
  if (!branchExists(ctx, head)) {
    const fetched = ctx.git(['fetch', 'origin', `pull/${number}/head:${head}`])
    if (!fetched.ok) return fail(fetched.err)
  }
  return { ok: /** @type {const} */ (true), head }
}

/** @param {Context} ctx @param {ReturnType<typeof parseArgs>} args */
function add(ctx, args) {
  const pr = args.option('pr')
  const install = args.flag('install')
  if (pr !== undefined) return addForPr(ctx, Number(pr), args.positional[0], install)
  return create(ctx, args.positional[0], args.option('from'), install)
}

/** @param {Context} ctx @param {number} number @param {string | undefined} name @param {boolean} install */
function addForPr(ctx, number, name, install) {
  const head = prHead(ctx, number)
  if (!head.ok) return head
  if (name) {
    const branch = prBranch(number, name)
    return branch ? create(ctx, branch, head.head, install) : fail(USAGE_ADD_PR)
  }
  const list = worktrees(ctx)
  if (!list.ok) return list
  const existing = list.trees.find((t) => t.branch === head.head)
  if (existing) return done(`Kopf-Branch ${head.head} von #${number} liegt schon in ${existing.path}`)
  return create(ctx, head.head, undefined, install)
}

/**
 * Ordner unter `.claude/worktrees/` des Hauptcheckouts für einen neuen Worktree; abgelehnt, wenn es ihn schon gibt.
 * @param {Context} ctx @param {string | undefined} branch
 */
function placeFor(ctx, branch) {
  const folder = branch && worktreeFolder(branch)
  if (!branch || !folder) return fail(USAGE_ADD)
  const list = worktrees(ctx)
  if (!list.ok) return list
  const path = join(list.main, '.claude', 'worktrees', folder)
  return ctx.fs.exists(path)
    ? fail(`${path} gibt es schon`)
    : { ok: /** @type {const} */ (true), branch, path, main: list.main }
}

/**
 * `git worktree add` für einen vorhandenen Branch oder einen neuen von `from` (sonst HEAD).
 * @param {Context} ctx @param {string} branch @param {string} path @param {string | undefined} from
 */
function addTree(ctx, branch, path, from) {
  const exists = branchExists(ctx, branch)
  if (exists && from) return fail(`Branch ${branch} gibt es schon; --from gilt nur für einen neuen Branch`)
  const made = ctx.git(
    exists ? ['worktree', 'add', path, branch] : ['worktree', 'add', '-b', branch, path, from ?? 'HEAD']
  )
  return made.ok ? done() : fail(made.err)
}

/** @param {Context} ctx @param {string | undefined} branch @param {string | undefined} from @param {boolean} install */
function create(ctx, branch, from, install) {
  const place = placeFor(ctx, branch)
  if (!place.ok) return place
  const made = addTree(ctx, place.branch, place.path, from)
  if (!made.ok) return made
  ctx.log(`Worktree ${place.path} (Branch ${place.branch})`)
  const modules = linkModules(ctx, place.path, place.main, install)
  if (!modules.ok) return modules
  ctx.log(`node_modules ${modules.message}`)
  return done('Agenten wechseln mit EnterWorktree (path) hinein; jeder Shell-Aufruf beginnt mit cd in diesen Ordner.')
}

/** Löscht einen Branch nur, wenn er ganz im Basisbranch liegt. @param {Context} ctx @param {string} branch @param {string} base */
function dropBranch(ctx, branch, base) {
  if (!ctx.git(['merge-base', '--is-ancestor', branch, base]).ok)
    return fail(`Branch ${branch} liegt nicht ganz in ${base}; bleibt`)
  const dropped = ctx.git(['branch', '-D', branch])
  return dropped.ok ? done() : fail(`Branch ${branch}: ${dropped.err}`)
}

/**
 * Entfernt einen Worktree (node_modules-Verknüpfung zuerst gelöst) und auf Wunsch seinen Branch.
 * @param {Context} ctx @param {string} path @param {string | undefined} branch @param {boolean} deleteBranch
 * @param {string} base Basis, in der der Branch ganz liegen muss, bevor er gelöscht wird
 * @returns {{ ok: boolean, message: string }}
 */
function removeTree(ctx, path, branch, deleteBranch, base) {
  if (ctx.fs.exists(path)) {
    const modules = unlinkModules(ctx, path)
    const removed = ctx.git(['worktree', 'remove', path])
    if (!removed.ok) return fail(`${path}: ${removed.err}`)
    if (modules === 'unlinked') ctx.log(`${path}: node_modules-Verknüpfung gelöst`)
  }
  const drop = deleteBranch && branch ? dropBranch(ctx, branch, base) : undefined
  if (drop && !drop.ok) return drop
  return { ok: true, message: `${path} entfernt${drop ? `, Branch ${branch} gelöscht` : ''}` }
}

/**
 * Ziel des Zusammenführens: `--into` oder der Kopf-Branch des PRs eines `pr-<nummer>/…`-Branchs.
 * @param {Context} ctx @param {string} branch @param {string | undefined} into
 */
function mergeTarget(ctx, branch, into) {
  if (into) return { ok: /** @type {const} */ (true), head: into }
  const part = prOf(branch, [])
  return part
    ? prHead(ctx, part.number)
    : fail(`Wohin? ${branch} ist kein pr-<nummer>/…-Branch; --into <branch> angeben`)
}

/** @param {Context} ctx @param {ReturnType<typeof parseArgs>} args */
function merge(ctx, args) {
  const [branch] = args.positional
  if (!branch) return fail(USAGE_MERGE)
  const into = mergeTarget(ctx, branch, args.option('into'))
  if (!into.ok) return into
  const list = worktrees(ctx)
  if (!list.ok) return list
  const target = list.trees.find((t) => t.branch === into.head)
  if (!target) return fail(`Kein Worktree hat ${into.head} ausgecheckt (npm run worktree:add -- ${into.head})`)
  const source = list.trees.find((t) => t.branch === branch)
  const dirty = [target, source].find((t) => t && isDirty(ctx, t.path))
  if (dirty) return fail(`${dirty.path} hat offene Änderungen`)
  const merged = ctx.git(['merge', '--no-ff', '--no-edit', branch], { cwd: target.path })
  if (!merged.ok)
    return fail(`Zusammenführen in ${target.path} gestoppt; Konflikte dort lösen:\n${merged.out}\n${merged.err}`)
  ctx.log(`${branch} in ${into.head} zusammengeführt (${target.path})`)
  if (args.flag('keep')) return done()
  if (source) return removeTree(ctx, source.path, branch, true, into.head)
  return { ok: ctx.git(['branch', '-D', branch]).ok, message: `Branch ${branch} gelöscht` }
}

/**
 * Wogegen ein Worktree gezählt wird: Teil-Branch gegen den PR-Kopf, sonst gegen seinen Upstream.
 * @param {Tree} tree @param {ReturnType<typeof prOf>} pr @param {{ number: number, headRefName: string }[]} prs
 */
function upstreamOf(tree, pr, prs) {
  if (!tree.branch) return undefined
  return pr?.role === 'part' ? prs.find((p) => p.number === pr.number)?.headRefName : `${tree.branch}@{upstream}`
}

/** Commits vor und hinter dem Upstream; ohne Upstream nichts. @param {Context} ctx @param {string} path @param {string | undefined} upstream */
function counts(ctx, path, upstream) {
  const result = upstream
    ? ctx.git(['rev-list', '--left-right', '--count', `${upstream}...HEAD`], { cwd: path })
    : undefined
  if (!result?.ok) return {}
  const [behind, ahead] = result.out.split(/\s+/).map(Number)
  return ahead === undefined ? {} : { ahead, behind: behind ?? 0 }
}

/** Eine Zeile von `list`: PR, Branch, Stand. @param {Context} ctx @param {Tree} tree @param {{ number: number, headRefName: string }[]} prs */
function listRow(ctx, tree, prs) {
  const pr = prOf(tree.branch, prs)
  return {
    path: tree.path,
    ...(tree.branch ? { branch: tree.branch } : {}),
    ...(pr ? { pr } : {}),
    dirty: ctx.fs.exists(tree.path) && isDirty(ctx, tree.path),
    ...counts(ctx, tree.path, upstreamOf(tree, pr, prs))
  }
}

/** @param {Context} ctx @param {ReturnType<typeof parseArgs>} args */
function list(ctx, args) {
  const filter = args.option('pr')
  const prs = openPrs(ctx)
  const all = worktrees(ctx)
  if (!all.ok) return all
  const rows = all.trees.map((tree) => listRow(ctx, tree, prs))
  const shown = filter ? rows.filter((row) => row.pr?.number === Number(filter)) : rows
  for (const line of listLines(shown, join(all.main, '.claude', 'worktrees'))) ctx.log(line)
  return done()
}

/** @param {Context} ctx @param {ReturnType<typeof parseArgs>} args */
function remove(ctx, args) {
  const [target] = args.positional
  if (!target) return fail(USAGE_REMOVE)
  const all = worktrees(ctx)
  if (!all.ok) return all
  const tree = all.trees.find((t) => t.branch === target || resolve(t.path) === resolve(ctx.cwd, target))
  if (!tree) return fail(`Kein Worktree für ${target}`)
  if (tree.main) return fail('Den Hauptcheckout entfernt dieses Skript nicht')
  return removeTree(ctx, tree.path, tree.branch, args.flag('delete-branch'), args.option('base') ?? 'HEAD')
}

/**
 * Ob der Index des Worktrees in den letzten `hours` Stunden geändert wurde.
 * @param {Context} ctx @param {string} path @param {number} hours
 */
function touchedWithin(ctx, path, hours) {
  const index = ctx.git(['rev-parse', '--git-path', 'index'], { cwd: path })
  const mtime = index.ok ? ctx.fs.mtimeMs(resolve(path, index.out)) : undefined
  return mtime !== undefined && ctx.now() - mtime < hours * 3600 * 1000
}

/** @param {Context} ctx @param {{ path: string, branch?: string, reason: 'merged' | 'prunable' }[]} candidates */
function applyTidy(ctx, candidates) {
  let failed = 0
  for (const c of candidates.filter((c) => c.reason === 'merged')) {
    const result = removeTree(ctx, c.path, c.branch, false, 'HEAD')
    if (!result.ok) failed++
    ctx.log(result.message)
  }
  ctx.git(['worktree', 'prune'])
  return failed ? fail(`${failed} Worktrees nicht entfernt`) : done()
}

/** @param {{ path: string, branch?: string, reason: 'merged' | 'prunable' }} c */
const candidateLine = (c) =>
  `${c.reason === 'merged' ? 'gemergt ' : 'verwaist'} ${c.path}${c.branch ? ` (${c.branch})` : ''}`

/** @param {Context} ctx @param {ReturnType<typeof parseArgs>} args */
function tidy(ctx, args) {
  const base = args.option('base') ?? 'origin/main'
  const all = worktrees(ctx)
  if (!all.ok) return all
  const facts = (path) => ({
    dirty: isDirty(ctx, path),
    merged: ctx.git(['merge-base', '--is-ancestor', 'HEAD', base], { cwd: path }).ok,
    recent: touchedWithin(ctx, path, 12)
  })
  const root = join(all.main, '.claude', 'worktrees')
  const candidates = tidyCandidates(all.trees, { root, current: ctx.cwd, facts })
  if (!candidates.length) return done(`Nichts aufzuräumen (Basis ${base}).`)
  for (const c of candidates) ctx.log(candidateLine(c))
  if (!args.flag('apply'))
    return done(`${candidates.length} Kandidaten. Entfernen mit: npm run worktree:tidy -- --apply`)
  return applyTidy(ctx, candidates)
}

const commands = { add, list, merge, remove, tidy }

/**
 * Führt einen Befehl aus. @param {Context} ctx @param {string | undefined} command @param {string[]} rest
 * @returns {{ ok: boolean, message?: string }}
 */
export function runWorktree(ctx, command, rest) {
  if (!command || !Object.hasOwn(commands, command)) return fail(USAGE)
  return commands[/** @type {keyof typeof commands} */ (command)](ctx, parseArgs(rest))
}
