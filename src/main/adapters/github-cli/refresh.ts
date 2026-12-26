/**
 * Der leichte Abgleich für eine offene Liste (remote-control/19): nur offene Pull Requests, dazu die Texte ihrer Tickets
 * aus dem jeweiligen Commit. Der volle Abgleich bleibt `list` in `pr-remote.ts`.
 */
import * as v from 'valibot'
import { githubOf } from '../../../shared/pr-platform'
import type { PullRequest } from '../../../shared/pull-requests'
import type { SyncProblem } from '../../../shared/pull-request-view'
import type { CommitFile, PullRefresh } from '../../ports/pull-request-git'
import type { GitHubCall } from './command'
import { api, item, list, readPull, unreachable } from './pr-remote'

/** So viele verschwundene liest ein Abgleich nach; der Rest folgt beim nächsten. */
const MAX_GONE = 10
/** So viele Dateien je Abfrage: Die Antwort bleibt unter der Grenze von `command.ts`. */
const TEXTS = 20

const left = v.object({ remaining: v.number() })
const limits = v.object({ resources: v.object({ core: left, graphql: left }) })

/** Die Frage nach dem Kontingent zählt selbst nicht dagegen. */
async function problemOf(gh: GitHubCall): Promise<SyncProblem> {
  const read = v.safeParse(limits, await api(gh, 'rate_limit'))
  if (!read.success) return unreachable(gh)
  const { core, graphql } = read.output.resources
  return core.remaining && graphql.remaining ? 'unavailable' : 'limited'
}

const isOpen = (pr: PullRequest): boolean => !pr.closed && !pr.merged

export async function refreshPulls(
  gh: GitHubCall,
  repository: string,
  known: readonly PullRequest[]
): Promise<PullRefresh> {
  const read = await list(gh, repository, 'open')
  if ('reason' in read) return { reason: await problemOf(gh) }
  const { items, login } = read.value
  const before = new Map(known.map((pr) => [pr.id, pr]))
  for (const { id, platform } of items) {
    const old = before.get(id)?.platform
    // Fehlte nur die Abfrage der Prüfungen, gilt für denselben Commit der letzte Stand.
    if (platform && !platform.signals && old?.signals && old.head === platform.head) platform.signals = old.signals
    before.delete(id)
  }
  const gone = await Promise.all(
    [...before.values()]
      .filter(isOpen)
      .flatMap((pr) => githubOf(pr) ?? [])
      .slice(0, MAX_GONE)
      .map(({ number }) => readPull(gh, repository, number))
  )
  for (const pull of gone) {
    if (!pull) continue
    const now = item(repository, pull)
    before.set(now.id, now)
  }
  return { value: { items: [...items, ...before.values()], login } }
}

const blobs = v.object({
  data: v.object({
    repository: v.record(v.string(), v.nullable(v.object({ text: v.nullish(v.string()) })))
  })
})

async function readTexts(
  gh: GitHubCall,
  repository: string,
  files: readonly CommitFile[]
): Promise<(string | undefined)[] | undefined> {
  const [owner, name] = repository.split('/')
  const names = files.map((_, index) => 'f' + index)
  const query = `query($owner:String!,$name:String!,${names.map((file) => `$${file}:String!`).join()}){
    repository(owner:$owner,name:$name){${names.map((file) => `${file}:object(expression:$${file}){... on Blob{text}}`).join(' ')}}
  }`
  const values = files.flatMap(({ commit, path }, index) => ['-f', `f${index}=${commit}:${path}`])
  const answer = v.safeParse(
    blobs,
    await api(gh, 'graphql', '-f', 'query=' + query, '-f', 'owner=' + owner, '-f', 'name=' + name, ...values)
  )
  return answer.success ? names.map((file) => answer.output.data.repository[file]?.text ?? undefined) : undefined
}

/** Der Reihe nach, damit ein großes Backlog GitHub nicht mit gleichzeitigen Abfragen trifft. */
export async function commitTexts(
  gh: GitHubCall,
  repository: string,
  files: readonly CommitFile[]
): Promise<(string | undefined)[] | undefined> {
  const texts: (string | undefined)[] = []
  for (let from = 0; from < files.length; from += TEXTS) {
    const part = await readTexts(gh, repository, files.slice(from, from + TEXTS))
    if (!part) return undefined
    texts.push(...part)
  }
  return texts
}
