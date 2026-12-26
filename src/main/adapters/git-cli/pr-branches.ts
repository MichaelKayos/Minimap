/**
 * Was die Branches eines Repositorys über seine Pull Requests sagen (remote-control/32 bis 34, ADR 0061): Datensätze und
 * Tickets aus Commits, ohne auszuchecken. Nur `fetchOrigin` geht ins Netz und ändert etwas, nämlich `refs/remotes/origin`.
 */
import type { BranchTip, CommitFile, GitBranches } from '../../ports/pull-request-git'
import { oid, type GitCall } from './publish-status'

const FOLDER = '.minimap/pull-requests'
const HEADS = 'refs/heads/'
const ORIGIN = 'refs/remotes/origin/'
/** Mehr offene Branches liest niemand durch; die jüngsten zuerst. */
const MAX_BRANCHES = 100
/** So viele Git-Prozesse zugleich. */
const AT_ONCE = 6
// Eigene Einstellungen des Nutzers (`grep.lineNumber`, `grep.fullName`) ändern sonst die Ausgabe.
const GREP = ['grep', '-a', '-z', '--no-color', '--no-line-number', '--no-column', '--no-full-name', '--no-textconv']

interface Ref {
  commit: string
  at: number
}
/** Ein Datensatz in einem Commit: welchen Branch und welchen Kopf-Commit er nennt. */
interface Named {
  path: string
  branch?: string
  head?: string
}
type Details = Pick<BranchTip, 'records' | 'onMain' | 'ahead' | 'behind'>

async function inTurn<T, R>(items: readonly T[], work: (item: T) => Promise<R>): Promise<R[]> {
  const done: R[] = []
  for (let i = 0; i < items.length; i += AT_ONCE)
    done.push(...(await Promise.all(items.slice(i, i + AT_ONCE).map(work))))
  return done
}

/** Zeilen von `git grep -z` an einem Commit: `<commit>:<pfad>\0<zeile>`. */
function lines(commit: string, output: string): { path: string; text: string }[] {
  return output.split('\n').flatMap((line) => {
    const end = line.indexOf('\0')
    return end > 0 && line.startsWith(commit + ':')
      ? [{ path: line.slice(commit.length + 1, end), text: line.slice(end + 1) }]
      : []
  })
}

/** Die Texte dieser Dateien am Commit in einem Aufruf; was dort fehlt, fehlt. */
async function textsAt(run: GitCall, env: string, commit: string, paths: readonly string[]) {
  const found = new Map<string, string>()
  if (!paths.length) return found
  const output = await run(env, [...GREP, '-e', '', commit, '--', ...paths])
  for (const { path, text } of lines(commit, output ?? '')) found.set(path, (found.get(path) ?? '') + text + '\n')
  return found
}

async function recordsAt(run: GitCall, env: string, commit: string): Promise<Named[]> {
  const output = await run(env, [...GREP, '-E', '-e', '^(branch|  head_sha): ', commit, '--', FOLDER])
  const found = new Map<string, Named>()
  for (const { path, text } of lines(commit, output ?? '')) {
    const record = found.get(path) ?? { path }
    const value = text
      .slice(text.indexOf(': ') + 2)
      .trim()
      .replace(/^(["'])(.*)\1$/, '$2')
    if (text.startsWith('branch')) record.branch ??= value
    else record.head ??= value
    found.set(path, record)
  }
  return [...found.values()]
}

async function refs(run: GitCall, env: string, args: readonly string[]): Promise<Map<string, Ref> | undefined> {
  const format = '--format=%(refname)%00%(objectname)%00%(committerdate:unix)%00%(symref)'
  const output = await run(env, ['for-each-ref', ...args, format, HEADS, ORIGIN])
  if (output === undefined) return
  const found = new Map<string, Ref>()
  for (const line of output.split(/\r?\n/)) {
    const [name, commit, at, symref] = line.split('\0')
    if (name && commit && !symref && oid.test(commit)) found.set(name, { commit, at: Number(at) * 1000 })
  }
  return found
}

const isAncestor = async (run: GitCall, env: string, older: string, newer: string): Promise<boolean> =>
  (await run(env, ['merge-base', '--is-ancestor', older, newer])) !== undefined

/** main, wie `origin` es nennt; der eigene, wenn er schon weiter ist oder es keinen anderen gibt. */
async function baseOf(run: GitCall, env: string, all: Map<string, Ref>) {
  const named = (await run(env, ['symbolic-ref', '-q', ORIGIN + 'HEAD']))?.trim().slice(ORIGIN.length)
  const name = [named, 'main', 'master'].find((it) => it && (all.has(ORIGIN + it) || all.has(HEADS + it)))
  if (!name) return
  const [own, theirs] = [all.get(HEADS + name), all.get(ORIGIN + name)]
  const ahead = own && theirs && own.commit !== theirs.commit && (await isAncestor(run, env, theirs.commit, own.commit))
  const base = ahead ? own : (theirs ?? own)
  return base && { name, commit: base.commit }
}

/** Merkt sich je Repository, was an einem Commit stand: Er ändert sich nie. */
export function branchReader(run: GitCall) {
  const read = new Map<string, Map<string, Promise<unknown>>>()

  /** Behält nur, was dieser Durchgang braucht. */
  function memory(env: string) {
    const before = read.get(env)
    const now = new Map<string, Promise<unknown>>()
    read.set(env, now)
    return async <T>(key: string, work: () => Promise<T>): Promise<T> => {
      const known = (now.get(key) ?? before?.get(key)) as Promise<T> | undefined
      const answer = known ?? work()
      now.set(key, answer)
      return answer
    }
  }

  /** Datensätze auf main, deren Branch oder Kopf-Commit in main enthalten ist. */
  async function landedIn(env: string, base: string, records: Named[], names: Set<string>, open: Set<string>) {
    const arrived = await inTurn(records, async ({ branch, head }) => {
      if (!branch || open.has(branch)) return false
      return names.has(branch) || (!!head && oid.test(head) && isAncestor(run, env, head, base))
    })
    return records.filter((_, index) => arrived[index]).map(({ path }) => path)
  }

  async function readTip(env: string, base: string, onBase: Named[], name: string, commit: string): Promise<Details> {
    const own = (await recordsAt(run, env, commit)).filter(({ branch }) => branch === name)
    const main = onBase.filter(({ branch }) => branch === name)
    const paths = (records: Named[]) => records.map(({ path }) => path)
    const [records, baseRecords, counts] = await Promise.all([
      textsAt(run, env, commit, paths(own)),
      textsAt(run, env, base, paths(main)),
      run(env, ['rev-list', '--left-right', '--count', base + '...' + commit])
    ])
    const [behind = 0, ahead = 0] = (counts ?? '').trim().split(/\s+/).map(Number)
    return { records: [...records.values()], onMain: [...baseRecords.values()], ahead, behind }
  }

  return async function branches(env: string): Promise<GitBranches | undefined> {
    const all = await refs(run, env, [])
    const base = all && (await baseOf(run, env, all))
    if (!base) return
    const open = await refs(run, env, ['--no-merged=' + base.commit, '--sort=-committerdate'])
    if (!open) return
    const once = memory(env)
    const plain = (ref: string) => ref.replace(HEADS, '').replace(ORIGIN, '')
    const names = [...new Set([...open.keys()].map(plain))].filter((name) => name !== base.name)
    const tips = await inTurn(names, async (name) => {
      const [own, theirs] = [open.get(HEADS + name), open.get(ORIGIN + name)]
      const pair = own && theirs && own.commit !== theirs.commit ? `${own.commit} ${theirs.commit}` : ''
      const behindOrigin =
        !!pair && (await once('behind ' + pair, () => isAncestor(run, env, own!.commit, theirs!.commit)))
      const tip = (behindOrigin ? theirs : (own ?? theirs))!
      return { name, ...tip, behindOrigin }
    })
    const newest = tips.sort((a, b) => b.at - a.at).slice(0, MAX_BRANCHES)
    const onBase = await once('main ' + base.commit, () => recordsAt(run, env, base.commit))
    const known = new Set([...all.keys()].map(plain))
    const [landed, details] = await Promise.all([
      once(['landed', base.commit, ...known, '', ...names].join(' '), () =>
        landedIn(env, base.commit, onBase, known, new Set(names))
      ),
      inTurn(newest, ({ name, commit }) =>
        once(`tip ${base.commit} ${commit} ${name}`, () => readTip(env, base.commit, onBase, name, commit))
      )
    ])
    return { tips: newest.map((tip, index) => ({ ...tip, ...details[index]! })), landed }
  }
}

/** Die Texte aus Commits, die auf dem Rechner liegen; `undefined` an der Stelle eines Commits, den er nicht hat. */
export async function localTexts(run: GitCall, env: string, files: readonly CommitFile[]) {
  const commits = [...new Set(files.map(({ commit }) => commit))].filter((commit) => oid.test(commit))
  const read = await inTurn(commits, async (commit) => {
    if ((await run(env, ['cat-file', '-e', commit + '^{commit}'])) === undefined) return
    const paths = [...new Set(files.filter((file) => file.commit === commit).map(({ path }) => path))]
    return textsAt(run, env, commit, paths)
  })
  const known = new Map(commits.map((commit, index) => [commit, read[index]]))
  return files.map(({ commit, path }) => {
    const texts = known.get(commit)
    return texts && { text: texts.get(path) }
  })
}

/** Holt alle Branches von `origin`; steht die Leitung still, bricht Git nach 20 Sekunden ab. */
export async function fetchOrigin(run: GitCall, env: string): Promise<{ value: true } | { reason: 'none' | 'failed' }> {
  if ((await run(env, ['remote', 'get-url', 'origin'])) === undefined) return { reason: 'none' }
  const patience = ['-c', 'http.lowSpeedLimit=1', '-c', 'http.lowSpeedTime=20']
  const flags = ['--quiet', '--prune', '--no-prune-tags', '--no-recurse-submodules', '--no-write-fetch-head']
  const done = await run(env, [...patience, 'fetch', ...flags, '--', 'origin'])
  return done === undefined ? { reason: 'failed' } : { value: true }
}
