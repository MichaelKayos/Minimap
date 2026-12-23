/**
 * Die benannten Client-Tokens fremder Clients (agenten-zugriff/15, Q3): anlegen mit Name und Umgebung, auflisten,
 * widerrufen. Gespeichert wird nur der Hash (Port `ClientTokenFile`, 0600); den Klartext gibt `create` genau einmal
 * zurück. Erkannt wird ein Token synchron aus der Liste im Speicher, die `load` beim Start einmal liest; bis dahin
 * erkennt sie keines.
 *
 * Anlegen geht nur aus der Oberfläche oder mit Bestätigung dort, nie still aus der CLI: Wer `create` ruft, ist eine
 * Route der Oberfläche, nie ein Aufruf der Agenten-API. Ein Widerruf nimmt das Token sofort aus dem Speicher,
 * schreibt die Liste und beendet dann jeden Zugriff des Clients (`endAllOf` des Registers).
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import * as v from 'valibot'
import { clientIdSchema, type AccessHolder, type ClientId } from '../../shared/agent-api/caller'
import {
  CLIENT_TOKEN_PATTERN,
  clientTokenNameSchema,
  clientTokenOf,
  shortToken
} from '../../shared/agent-api/caller-tokens'
import type { AbsolutePath } from '../../shared/brands'
import type { ClientTokenFile, StoredClientToken } from '../ports/client-tokens'

/** Ein Client-Token, wie die Oberfläche es zeigt: ohne Hash, ohne Token, nur gekürzt. */
export type ClientTokenEntry = Omit<StoredClientToken, 'hash'>

/** Warum Anlegen oder Widerrufen nicht ging; eine geschlossene Menge. */
type ClientTokenReason = 'invalid-name' | 'not-loaded' | 'unknown-client' | 'write-failed'

interface ClientTokenParts {
  file: ClientTokenFile
  /** Beendet alles eines Halters in jeder Umgebung (`AccessRegister.endAllOf`). */
  endAllOf: (holder: AccessHolder) => void
  now: () => number
  /** 32 Zufallsbytes base64url für das Token; im Test fest. */
  random?: () => string
  /** Die Kennung eines neuen Clients; zufällig, nie aus dem Namen. */
  newClientId?: () => string
}

const hashOf = (token: string): string => createHash('sha256').update(token, 'utf8').digest('hex')

const withoutHash = ({ hash: _hash, ...entry }: StoredClientToken): ClientTokenEntry => entry

export function createClientTokens(parts: ClientTokenParts) {
  const random = parts.random ?? (() => randomBytes(32).toString('base64url'))
  const newClientId = parts.newClientId ?? (() => randomBytes(12).toString('base64url'))
  let entries: StoredClientToken[] | undefined
  /**
   * Schreibt der Reihe nach, und jedes Schreiben nimmt die Liste, wie sie in dem Moment im Speicher steht, mit dem
   * Neuen dazu: Ein Widerruf, der während eines Anlegens kommt, geht so nicht verloren, und zwei Anlegen auch nicht.
   */
  let writing: Promise<unknown> = Promise.resolve()

  function persist(added?: StoredClientToken): Promise<{ ok: true } | { reason: 'write-failed' }> {
    const written = writing.then(async () => {
      const result = await parts.file.write([...(entries ?? []), ...(added ? [added] : [])])
      if (added && !('reason' in result)) entries = [...(entries ?? []), added]
      return result
    })
    writing = written
    return written
  }

  return {
    /** Liest die Liste einmal; eine unlesbare Datei lässt die Tokens ungültig, bis sie lesbar ist. */
    async load(): Promise<{ ok: true } | { reason: 'unreadable' }> {
      const read = await parts.file.read()
      if ('reason' in read) return read
      entries = [...read]
      return { ok: true }
    },

    /** Legt ein Token an; der Klartext kommt nur hier, einmal. */
    async create(
      name: string,
      environment: AbsolutePath
    ): Promise<{ token: string; entry: ClientTokenEntry } | { reason: ClientTokenReason }> {
      if (!entries) return { reason: 'not-loaded' }
      const checkedName = v.safeParse(clientTokenNameSchema, name)
      const clientId = v.safeParse(clientIdSchema, newClientId())
      if (!checkedName.success) return { reason: 'invalid-name' }
      if (!clientId.success) return { reason: 'write-failed' }
      const token = clientTokenOf(random())
      const stored: StoredClientToken = {
        clientId: clientId.output,
        name: checkedName.output,
        environment,
        hash: hashOf(token),
        hint: shortToken(token),
        createdAt: parts.now()
      }
      const written = await persist(stored)
      if ('reason' in written) return written
      return { token, entry: withoutHash(stored) }
    },

    /** Alle Tokens für die Oberfläche, ohne Hash. */
    list(): ClientTokenEntry[] {
      return (entries ?? []).map(withoutHash)
    },

    /**
     * Widerruft ein Token: ab sofort ungültig, im Speicher sofort, jeder Zugriff des Clients endet. Scheitert das
     * Schreiben (`write-failed`), bleibt es in diesem Lauf widerrufen; das nächste Schreiben nimmt es mit.
     */
    async revoke(clientId: ClientId): Promise<{ ok: true } | { reason: ClientTokenReason }> {
      if (!entries) return { reason: 'not-loaded' }
      if (!entries.some((entry) => entry.clientId === clientId)) return { reason: 'unknown-client' }
      entries = entries.filter((entry) => entry.clientId !== clientId)
      const written = await persist()
      parts.endAllOf({ kind: 'client', clientId })
      return written
    },

    /** Der Eintrag zu einem gültigen Token; ein widerrufenes, fremdes oder falsch geformtes ergibt nichts. */
    recognize(token: string): ClientTokenEntry | undefined {
      if (!entries || !CLIENT_TOKEN_PATTERN.test(token)) return undefined
      const hash = Buffer.from(hashOf(token), 'hex')
      const found = entries.find((entry) => sameHash(entry.hash, hash))
      return found && withoutHash(found)
    }
  }
}

export type ClientTokens = ReturnType<typeof createClientTokens>

/** Vergleicht Hashes in fester Zeit, damit die Dauer des Vergleichs nichts über den gespeicherten Hash verrät. */
function sameHash(stored: string, hash: Buffer): boolean {
  const other = Buffer.from(stored, 'hex')
  return other.length === hash.length && timingSafeEqual(other, hash)
}
