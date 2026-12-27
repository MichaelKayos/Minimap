import { createHash } from 'node:crypto'
import { safeParse, is } from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import { isSafeRefName } from '../../../shared/git/ref-name'
import { gitStatus, branchName, type GitPublishStatus } from '../../../shared/sessions/native-git'

export type GitCall = (cwd: string, args: string[]) => Promise<string | undefined>
export const oid = /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/
const owner = '[a-zA-Z0-9][a-zA-Z0-9-]*'
const github = new RegExp(
  '^(?:https://github\\.com/|git@github\\.com:|ssh://git@github\\.com/)(' + owner + '/[a-zA-Z0-9_.-]+?)(?:\\.git)?$'
)

export function githubRepository(url: string | undefined) {
  if (!url) return null
  const name = github.exec(url)?.[1]
  if (!name || name.endsWith('/.') || name.endsWith('/..')) return null
  return name
}
async function endpoint(run: GitCall, cwd: string) {
  const [read, write] = await Promise.all([
    run(cwd, ['remote', 'get-url', '--all', 'origin']),
    run(cwd, ['remote', 'get-url', '--push', '--all', 'origin'])
  ])
  const fetch = read?.replace(/\r?\n$/, '')
  const push = write?.replace(/\r?\n$/, '')
  return push && fetch === push && githubRepository(push) ? push : null
}

// Die Rohfassung enthält beide Objekt-IDs, Dateimodi und den gesamten Pfad.
const rawOptions = [
  '--raw',
  '-z',
  '--no-abbrev',
  '--no-renames',
  '--no-ext-diff',
  '--no-textconv',
  '--ignore-submodules=none'
]
export function rootDelta(hash: string) {
  return ['diff-tree', '--root', '-r', '--no-commit-id', ...rawOptions, hash, '--']
}
export function stagedArgs(head: string, tree?: string) {
  return ['diff', ...rawOptions, ...(tree ? [head, tree] : ['--cached', head]), '--']
}
export function stagedDiff(run: GitCall, cwd: string, head: string, tree?: string) {
  return run(cwd, stagedArgs(head, tree))
}
function stagedPaths(raw: string) {
  if (!raw) return []
  const fields = raw.split('\0')
  if (fields.pop() !== '') return
  const files: string[] = []
  for (let i = 0; i < fields.length; i += 2) {
    const [meta, path] = [fields[i], fields[i + 1]]
    if (!meta || !path || !/^:\d{6} \d{6} [a-f0-9]+ [a-f0-9]+ [ADMT]$/.test(meta)) return
    files.push(path)
  }
  return files
}
function refs(text: string) {
  const branches = new Map<string, { hash: string; remote: boolean }>()
  for (const line of text.split(/\r?\n/)) {
    const [ref, hash] = line.split(' ')
    const name = ref?.replace(/^refs\/(heads|remotes\/origin)\//, '')
    if (!ref || !hash || !oid.test(hash) || !is(branchName, name) || name === 'HEAD') continue
    const remote = ref.startsWith('refs/remotes/')
    if (remote || !branches.has(name)) branches.set(name, { hash, remote })
  }
  return branches
}
function parseStat(row: string) {
  const match = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(row)
  if (!match) return
  return {
    entry: match[3],
    added: match[1] === '-' ? null : Number(match[1]),
    removed: match[2] === '-' ? null : Number(match[2])
  }
}
async function compare(run: GitCall, cwd: string, head: string, base: string) {
  const ancestor = (await run(cwd, ['merge-base', base, head]))?.trim()
  if (!ancestor || !oid.test(ancestor)) return null
  const stats = await run(cwd, [
    'diff',
    '--numstat',
    '-z',
    '--no-renames',
    '--no-ext-diff',
    '--no-textconv',
    ancestor,
    head,
    '--'
  ])
  if (stats === undefined) return null
  const rows = stats.split('\0').filter(Boolean)
  const files = rows
    .slice(0, 200)
    .map(parseStat)
    .filter((item) => item !== undefined)
  return { ancestor, files, partial: files.length !== rows.length }
}
export async function identity(run: GitCall, cwd: string) {
  const prefix = await run(cwd, ['rev-parse', '--show-prefix'])
  if (prefix === undefined || prefix.replace(/\r?\n$/, '') !== '') return
  const [symbolic, object] = await Promise.all([
    run(cwd, ['symbolic-ref', '-q', 'HEAD']),
    run(cwd, ['rev-parse', '--verify', 'HEAD'])
  ])
  if (!symbolic?.startsWith('refs/heads/')) return
  const branch = symbolic.replace(/\r?\n$/, '').slice('refs/heads/'.length)
  const head = object?.trim()
  if (!isSafeRefName(branch) || branch.includes('\ufffd') || !head || !oid.test(head)) return
  return { head, branch }
}
function defaultBase(bases: string[], defaultBranch: string | undefined) {
  return [defaultBranch, 'main', 'master'].find((name) => name && bases.includes(name)) ?? bases[0] ?? null
}
async function comparison(run: GitCall, cwd: string, branch: string, head: string, selected: string | null) {
  const choices = refs(
    (await run(cwd, ['for-each-ref', '--format=%(refname) %(objectname)', 'refs/heads/', 'refs/remotes/origin/'])) ?? ''
  )
  const bases = Array.from(choices.keys()).filter((name) => name !== branch)
  const name = (await run(cwd, ['symbolic-ref', '-q', 'refs/remotes/origin/HEAD']))
    ?.trim()
    .replace(/^refs\/remotes\/origin\//, '')
  const base = selected ?? defaultBase(bases, name)
  const ref = base ? choices.get(base) : undefined
  if (selected && !ref) return
  return {
    bases,
    base,
    remoteBase: !!ref?.remote,
    baseHash: ref?.hash,
    comparison: ref ? await compare(run, cwd, head, ref.hash) : null
  }
}
export interface PublishView {
  status: GitPublishStatus
  baseHash: string | undefined
  raw: string
  destination: string | null
}
export async function inspect(
  run: GitCall,
  cwd: AbsolutePath,
  selected: string | null
): Promise<PublishView | undefined> {
  const state = await identity(run, cwd)
  if (!state || !is(branchName, state.branch)) return
  const { head, branch } = state
  const [raw, data, destination, latest] = await Promise.all([
    stagedDiff(run, cwd, head),
    comparison(run, cwd, branch, head, selected),
    endpoint(run, cwd),
    run(cwd, ['log', '-1', '--format=%s', head, '--'])
  ])
  if (raw === undefined) return
  const staged = stagedPaths(raw)
  if (!staged) return
  if (!data) return
  const { baseHash, ...details } = data
  const subject = latest?.trim().slice(0, 200) ?? ''
  const version = createHash('sha256')
    .update(JSON.stringify([cwd, branch, head, raw, destination, details.base, baseHash]))
    .digest('hex')
  const parsed = safeParse(gitStatus, {
    ...state,
    cwd,
    staged,
    repository: githubRepository(destination ?? undefined),
    subject,
    ...details,
    version
  })
  if (parsed.success) return { status: parsed.output, raw, destination, baseHash }
}
