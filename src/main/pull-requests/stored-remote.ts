/**
 * Die Liste der Plattform, wie sie im Profil steht (ADR 0058): dort heißt das Feld weiter `github`, damit auch eine
 * ältere Fassung von Minimap das Profil liest. Nur hier wird zwischen `github` und `platform` übersetzt. PRs einer anderen
 * Plattform stehen in einer eigenen Liste daneben: In `remote` hielte eine ältere Fassung sie für lose PRs von GitHub.
 */
import * as v from 'valibot'
import { githubOf, prPlatformSchema } from '../../shared/pr-platform'
import { pullRequestSchema, type PullRequest } from '../../shared/pull-requests'

const storedPullRequest = v.object({
  ...v.omit(pullRequestSchema, ['platform']).entries,
  github: v.nullable(v.omit(prPlatformSchema, ['kind']))
})
type StoredPullRequest = v.InferOutput<typeof storedPullRequest>

export const storedRemote = v.pipe(
  v.array(storedPullRequest),
  v.transform((rows) =>
    rows.map(({ github, ...pr }): PullRequest => ({ ...pr, platform: github && { kind: 'github', ...github } }))
  )
)

/** Neben `remote` im Profil; fehlt in älteren Ständen. Eine unlesbare Zeile fehlt, bis der nächste Abgleich sie bringt. */
export const storedOthers = v.pipe(
  v.fallback(v.optional(v.array(v.unknown()), []), []),
  v.transform((rows) =>
    rows.flatMap((row): PullRequest[] => {
      const read = v.safeParse(pullRequestSchema, row)
      return read.success ? [read.output] : []
    })
  )
)

export function remoteToStore(remote: readonly PullRequest[]): { remote: StoredPullRequest[]; others: PullRequest[] } {
  const others: PullRequest[] = []
  const rows = remote.flatMap((pr): StoredPullRequest[] => {
    const github = githubOf(pr)
    if (pr.platform && !github) {
      others.push(pr)
      return []
    }
    const { platform: _platform, ...rest } = pr
    if (!github) return [{ ...rest, github: null }]
    const { kind: _kind, ...fields } = github
    return [{ ...rest, github: fields }]
  })
  return { remote: rows, others }
}
