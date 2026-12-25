/**
 * GitHub für die Ansprüche der Rechner (workflows/85), auf der Ebene der Argumente von `gh`: Referenzen und Tag-Objekte im
 * Speicher. Eine Referenz legt es nur einmal an, wie GitHub, auch wenn mehrere Rechner zugleich fragen. `calls` hält jeden
 * Aufruf, `writes` nur die schreibenden.
 */
import { createClaimRemotes } from '@src/main/adapters/github-cli/claims'
import { createRequest } from '@src/main/adapters/github-cli/request'
import { commitOf, repository } from './watched-pulls'

const ROOT = `repos/${repository}/`
const refused = (stderr: string, code = 1) => Object.assign(new Error('gh'), { code, stderr, stdout: '{}' })

export const GH_FAILURES = {
  offline: refused('error connecting to api.github.com'),
  'signed-out': refused('To get started with GitHub CLI, please run:  gh auth login', 4),
  'rate-limit': refused('gh: API rate limit exceeded for user ID 1. (HTTP 403)'),
  forbidden: refused('gh: Resource not accessible by personal access token (HTTP 403)'),
  unavailable: refused('gh: Server Error (HTTP 500)'),
  hidden: refused('gh: Not Found (HTTP 404)'),
  timeout: Object.assign(new Error('gh'), { code: null, killed: true, stderr: '', stdout: '' })
}

type Failure = keyof typeof GH_FAILURES

interface Call {
  method: string
  path: string
  fields: Record<string, string>
}

/** Liest die Argumente so, wie `createRequest` sie baut; alles andere ist ein Fehler im Test. */
function callOf(args: readonly string[]): Call {
  const [api, , host, , method = '', path = '', ...rest] = args
  if (api !== 'api' || host !== 'github.com') throw new Error('Unerwartet: gh ' + args.join(' '))
  const pairs = rest.filter((_, index) => index % 2)
  if (rest.some((flag, index) => index % 2 === 0 && flag !== '-f')) throw new Error('Unerwartet: ' + rest.join(' '))
  const fields = pairs.map((pair) => [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)] as const)
  return { method, path: path.replace(ROOT, ''), fields: Object.fromEntries(fields) }
}

export function fakeGitHubClaims() {
  const refs = new Map<string, { sha: string; type: string }>()
  const tags = new Map<string, string>()
  const closed = new Map<number, string>()
  const calls: Call[] = []
  let made = 0
  const world = {
    /** Dieser Aufruf scheitert, ohne etwas zu tun. */
    fails: (_call: Call): Failure | undefined => undefined,
    /** Dieser Aufruf wirkt, aber seine Antwort bleibt aus. */
    lost: (_call: Call): Failure | undefined => undefined,
    /** Läuft vor dem Aufruf, etwa um einen anderen Rechner dazwischen zu lassen. */
    before: async (_call: Call): Promise<void> => undefined
  }
  const nextSha = () => (++made).toString(16).padStart(40, '0')

  const unknownCall = (method: string, path: string) => new Error(`Unerwartet: ${method} ${path}`)

  function got(path: string): unknown {
    if (path.startsWith('git/matching-refs/')) {
      const url = new URL('https://github.invalid/' + path)
      const [size, page] = [Number(url.searchParams.get('per_page')), Number(url.searchParams.get('page'))]
      const prefix = 'refs/' + url.pathname.replace('/git/matching-refs/', '')
      const rows = [...refs].filter(([ref]) => ref.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1))
      return rows.slice((page - 1) * size, page * size).map(([ref, object]) => ({ ref, object }))
    }
    const tag = /^git\/tags\/(\w+)$/.exec(path)?.[1]
    if (tag) {
      const message = tags.get(tag)
      if (message === undefined) throw GH_FAILURES.hidden
      return { sha: tag, message }
    }
    const pull = /^pulls\/(\d+)$/.exec(path)?.[1]
    if (pull) {
      const number = Number(pull)
      return { number, closed_at: closed.get(number) ?? null, head: { sha: commitOf('a') } }
    }
    throw unknownCall('GET', path)
  }

  function posted(path: string, fields: Call['fields']): unknown {
    if (path === 'git/tags') {
      const sha = nextSha()
      tags.set(sha, fields['message'] ?? '')
      return { sha }
    }
    if (path === 'git/refs') {
      const { ref = '', sha = '' } = fields
      if (refs.has(ref)) throw refused('gh: Reference already exists (HTTP 422)')
      refs.set(ref, { sha, type: 'tag' })
      return { ref, object: { sha, type: 'tag' } }
    }
    throw unknownCall('POST', path)
  }

  function answer({ method, path, fields }: Call): unknown {
    if (method === 'GET') return got(path)
    if (method === 'POST') return posted(path, fields)
    if (method !== 'DELETE' || !path.startsWith('git/refs/')) throw unknownCall(method, path)
    if (!refs.delete(path.replace('git/', ''))) throw refused('gh: Reference does not exist (HTTP 422)')
    return undefined
  }

  async function run(args: string[]): Promise<string> {
    const call = callOf(args)
    calls.push(call)
    await world.before(call)
    const failure = world.fails(call)
    if (failure) throw GH_FAILURES[failure]
    const reply = answer(call)
    const lost = world.lost(call)
    if (lost) throw GH_FAILURES[lost]
    return reply === undefined ? '' : JSON.stringify(reply)
  }

  const refOf = (number: number) => 'refs/minimap/claims/pr-' + number
  /** Eine Markierung, wie ein anderer Rechner sie setzte. */
  function claim(number: number, content: string | { machineId: string; machine: string; at?: number }, type = 'tag') {
    const sha = nextSha()
    tags.set(sha, typeof content === 'string' ? content : JSON.stringify({ version: 1, at: 0, ...content }))
    refs.set(refOf(number), { sha, type })
    return sha
  }

  return {
    world,
    calls,
    run,
    claim,
    writes: () => calls.filter(({ method }) => method !== 'GET').map(({ method, path }) => `${method} ${path}`),
    /** Wer den Pull Request auf GitHub beansprucht. */
    holder(number: number): string | undefined {
      const sha = refs.get(refOf(number))?.sha
      return sha && (JSON.parse(tags.get(sha) ?? '{}') as { machine?: string }).machine
    },
    drop: (number: number) => refs.delete(refOf(number)),
    close: (number: number, at: number) => void closed.set(number, new Date(at).toISOString()),
    /** Der Zugang eines Rechners, mit eigenem Speicher. */
    remote: () => createClaimRemotes(createRequest(run))(repository)
  }
}
