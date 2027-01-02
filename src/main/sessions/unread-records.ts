/**
 * Zeilen des Session-Registers, die diese Fassung nicht lesen kann (sessions/102): ein unbekanntes Wort einer neueren
 * Fassung oder ein kaputter Wert. Das Register schreibt sie unverändert zurück und gibt ihre Session nicht neu her:
 * Ob dort noch jemand schreibt, weiß niemand. Solange eine Kennung lesbar ist, steht dafür ein Eintrag im Speicher,
 * der unklar ist und bleibt. Er kommt nie in die Datei.
 */
import * as v from 'valibot'
import { DEFAULT_PROVIDER_ID } from '../../shared/agent-provider'
import { absolutePathSchema, sessionIdFrom, type SessionId } from '../../shared/brands'
import { cwd, identifier, sequence } from '../../shared/sessions/native-values'
import { sessionKind, type SessionRecord } from '../../shared/sessions/session-record'
import { asObject } from '../../shared/util/as-object'

/** Alle Kennungen, unter denen ein Anbieter die Session dieser Zeile nennen kann; die jüngste zuletzt. */
function handlesOf(raw: unknown): SessionId[] {
  const { id, backend } = asObject(raw)
  const { catalogueId, handles } = asObject(backend)
  const listed: readonly unknown[] = Array.isArray(handles) ? handles : []
  const named = [id, catalogueId, ...listed]
  return [...new Set(named.flatMap((one) => sessionIdFrom(one) ?? []))]
}

/** Der unklare Eintrag zu einer unlesbaren Zeile der Umgebung `root`; `undefined`, wenn keine Kennung lesbar ist. */
export function standInOf(root: string, raw: unknown): SessionRecord | undefined {
  const handles = handlesOf(raw)
  const [id] = handles
  if (id === undefined) return undefined
  const row = asObject(raw)
  const environment = v.parse(v.fallback(absolutePathSchema, v.parse(absolutePathSchema, '/')), root)
  const kind = v.parse(v.fallback(sessionKind, 'native'), row['kind'])
  return {
    id,
    kind,
    backend: {
      handles,
      provider: v.parse(v.fallback(identifier, DEFAULT_PROVIDER_ID), asObject(row['backend'])['provider'])
    },
    place: { environment, cwd: v.parse(v.fallback(cwd, environment), asObject(row['place'])['cwd']) },
    origin: {},
    title: typeof row['title'] === 'string' ? row['title'] : '',
    createdAt: v.parse(v.fallback(sequence, 0), row['createdAt']),
    updatedAt: v.parse(v.fallback(sequence, 0), row['updatedAt']),
    seq: v.parse(v.fallback(sequence, 0), row['seq']),
    holder: 'external',
    lifecycle: 'unclear',
    reason: 'connection-lost',
    activity: 'unknown',
    source: kind === 'native' ? 'harness' : 'provider-poll',
    fence: v.parse(v.fallback(sequence, 0), row['fence']),
    writer: null,
    observers: []
  }
}
