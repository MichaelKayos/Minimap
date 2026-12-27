/**
 * Die Markierungen eines Rechners auf GitHub (workflows/85, ADR 0052): je beanspruchtem Pull Request die Referenz
 * `refs/minimap/claims/pr-<Nummer>` auf ein Tag-Objekt mit Fassung, Kennung und Name des Rechners und Zeitpunkt. GitHub legt
 * eine Referenz nur einmal an, darum gewinnt genau ein Rechner. Gelesen wird über REST, GraphQL zeigt sie nicht.
 *
 * Eine Markierung, deren Inhalt nicht zu lesen ist, gilt als vorhanden und fremd, nie als frei.
 */
import * as v from 'valibot'
import { cleanMachineLabel } from '../../../shared/costs/team-snapshot'
import { commitHash } from '../../../shared/git/checkout-ids'
import type { ClaimReason } from '../../../shared/pull-request-claim'
import type { ClaimContent, ClaimRemote, ClaimReply, RemoteClaim } from '../../ports/pull-request-claims'
import type { GitHubRequest, RequestReply } from './request'

const FORMAT = 1
const NAMESPACE = 'minimap/claims/pr-'
const PAGE = 100
/** So viele Tags liest ein Durchgang zugleich; jeder ist ein eigener Prozess. */
const AT_ONCE = 4

const refSchema = v.object({ ref: v.string(), object: v.object({ sha: commitHash, type: v.string() }) })
type Ref = v.InferOutput<typeof refSchema>
const created = v.object({ sha: commitHash })
const pull = v.object({
  number: v.number(),
  closed_at: v.nullable(v.pipe(v.string(), v.isoTimestamp())),
  head: v.object({ sha: commitHash })
})
const content = v.object({
  version: v.literal(FORMAT),
  machineId: v.pipe(v.string(), v.nonEmpty(), v.maxLength(100)),
  machine: v.pipe(
    v.string(),
    v.check((name) => cleanMachineLabel(name) === name)
  ),
  at: v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(8.64e15))
})
const tag = v.object({ message: v.pipe(v.string(), v.parseJson(), content) })

/** Die Nummer genau aus dem Namen: Eine Suche nach `pr-3` nennt auch `pr-33`. */
function numberOf({ ref }: Ref): number | undefined {
  const digits = /^refs\/minimap\/claims\/pr-([1-9]\d{0,14})$/.exec(ref)?.[1]
  return digits ? Number(digits) : undefined
}

type Failed = Extract<RequestReply, { reason: string }>
/** „Gibt es nicht“ sagt GitHub beim Lesen auch ohne Zugriff; für den Anspruch heißt es: nicht erreichbar. */
function failed({ reason }: Failed): { reason: ClaimReason } {
  return { reason: reason === 'missing' || reason === 'exists' ? 'unavailable' : reason }
}

export function createClaimRemotes(request: GitHubRequest) {
  /** Ein Tag-Objekt ändert sich nie: Jedes liest die App einmal, auch eines mit unlesbarem Inhalt (`undefined`). */
  const contents = new Map<string, ClaimContent | undefined>()

  return (repository: string): ClaimRemote => {
    const root = 'repos/' + repository + '/'

    async function get<T extends v.GenericSchema>(path: string, schema: T): Promise<ClaimReply<v.InferOutput<T>>> {
      const reply = await request({ method: 'GET', path: root + path })
      if ('reason' in reply) return failed(reply)
      const parsed = v.safeParse(schema, reply.value)
      return parsed.success ? { value: parsed.output } : { reason: 'unavailable' }
    }

    /** Alle Referenzen, deren Name so beginnt, über alle Seiten. */
    async function refs(prefix: string): Promise<ClaimReply<Ref[]>> {
      const found = new Map<string, Ref>()
      for (let page = 1; ; page++) {
        const reply = await get(`git/matching-refs/${prefix}?per_page=${PAGE}&page=${page}`, v.array(refSchema))
        if ('reason' in reply) return reply
        const before = found.size
        for (const row of reply.value) found.set(row.ref, row)
        if (reply.value.length !== PAGE || found.size === before) return { value: [...found.values()] }
      }
    }

    async function described(row: Ref, number: number): Promise<ClaimReply<RemoteClaim>> {
      const { sha, type } = row.object
      if (type === 'tag' && !contents.has(sha)) {
        const reply = await request({ method: 'GET', path: root + 'git/tags/' + sha })
        if ('reason' in reply) return reply.reason === 'missing' ? { value: { number, tag: sha } } : failed(reply)
        const parsed = v.safeParse(tag, reply.value)
        if (parsed.success) {
          const { machineId, machine, at } = parsed.output.message
          contents.set(sha, { machineId, machine, at })
        } else contents.set(sha, undefined)
      }
      return { value: { number, tag: sha, content: contents.get(sha) } }
    }

    async function list(): Promise<ClaimReply<RemoteClaim[]>> {
      const rows = await refs(NAMESPACE)
      if ('reason' in rows) return rows
      const wanted = rows.value.flatMap((row) => {
        const number = numberOf(row)
        return number ? [{ row, number }] : []
      })
      const claims: RemoteClaim[] = []
      for (let start = 0; start < wanted.length; start += AT_ONCE) {
        const some = wanted.slice(start, start + AT_ONCE)
        for (const reply of await Promise.all(some.map(({ row, number }) => described(row, number)))) {
          if ('reason' in reply) return reply
          claims.push(reply.value)
        }
      }
      return { value: claims }
    }

    async function read(number: number): Promise<ClaimReply<RemoteClaim | undefined>> {
      const rows = await refs(NAMESPACE + number)
      if ('reason' in rows) return rows
      const row = rows.value.find((entry) => numberOf(entry) === number)
      return row ? described(row, number) : { value: undefined }
    }

    async function create(number: number, { machineId, machine, at }: ClaimContent): ReturnType<ClaimRemote['create']> {
      const target = await get('pulls/' + number, pull)
      if ('reason' in target) return target
      const made = await request({
        method: 'POST',
        path: root + 'git/tags',
        fields: {
          tag: 'minimap-claim-pr-' + number,
          message: JSON.stringify({ version: FORMAT, machineId, machine, at }),
          object: target.value.head.sha,
          type: 'commit',
          // Ohne diese Angabe trägt GitHub Name und E-Mail des angemeldeten Kontos ein.
          'tagger[name]': 'Minimap',
          'tagger[email]': 'claims@minimap.invalid'
        }
      })
      if ('reason' in made) return failed(made)
      const object = v.safeParse(created, made.value)
      if (!object.success) return { reason: 'unavailable' }
      const { sha } = object.output
      const reply = await request({
        method: 'POST',
        path: root + 'git/refs',
        fields: { ref: 'refs/' + NAMESPACE + number, sha }
      })
      if ('reason' in reply) return reply.reason === 'exists' ? { reason: 'exists' } : failed(reply)
      const row = v.safeParse(refSchema, reply.value)
      if (!row.success || numberOf(row.output) !== number || row.output.object.sha !== sha)
        return { reason: 'unavailable' }
      contents.set(sha, { machineId, machine, at })
      return described(row.output, number)
    }

    return {
      repository,
      list,
      read,
      create,
      async remove(number) {
        const reply = await request({ method: 'DELETE', path: root + 'git/refs/' + NAMESPACE + number })
        // Schon weg ist, was gewollt war.
        return 'reason' in reply && reply.reason !== 'missing' ? failed(reply) : { value: true }
      },
      async closedAt(number) {
        const reply = await get('pulls/' + number, pull)
        if ('reason' in reply) return reply
        return { value: reply.value.closed_at === null ? null : Date.parse(reply.value.closed_at) }
      }
    }
  }
}
