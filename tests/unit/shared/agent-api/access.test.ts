import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import table from '@fixtures/agenten-zugriff/cases.json'
import { absolutePath, sessionIdSchema } from '@src/shared/brands'
import {
  ACCESS_REASONS,
  accessFor,
  covers,
  untilOf,
  type AccessDuration,
  type AccessReason,
  type AccessRecord,
  type GrantLevel
} from '@src/shared/agent-api/access'
import { agentIdSchema, clientIdSchema, holderFromKey, type Caller } from '@src/shared/agent-api/caller'

type Case = (typeof table.cases)[number]

/** Der Aufrufer des Falls mit seinen Marken, geprüft über die Schemas. */
function callerOf(raw: Case['caller']): Caller {
  const environment = absolutePath(raw.environment)
  if (raw.kind === 'minimap-agent') {
    const agentId = v.parse(agentIdSchema, (raw as { agentId: string }).agentId)
    const sessionId = 'sessionId' in raw ? v.parse(sessionIdSchema, raw.sessionId) : undefined
    return { kind: 'minimap-agent', agentId, environment, ...(sessionId ? { sessionId } : {}) }
  }
  const external = raw as { client: string; connection: 'cli' | 'mcp-stdio' | 'mcp-http' }
  return {
    kind: 'external',
    client: v.parse(clientIdSchema, external.client),
    connection: external.connection,
    environment
  }
}

function recordsOf(raw: Case['records']): AccessRecord[] {
  return raw.map((record) => {
    const holder = holderFromKey(record.holder)
    if (!holder) throw new Error(`kein Halter: ${record.holder}`)
    return { ...record, holder, environment: absolutePath(record.environment) } as AccessRecord
  })
}

describe('Zugriff je Aufrufer (fixtures/agenten-zugriff)', () => {
  it.each(table.cases)('$note', (entry) => {
    const verdict = accessFor({
      caller: callerOf(entry.caller),
      required: entry.required as GrantLevel,
      records: recordsOf(entry.records),
      environment: absolutePath(entry.environment),
      now: entry.now,
      pageIncluded: entry.pageIncluded,
      ...('userActive' in entry ? { userActive: entry.userActive } : {}),
      platform: 'posix'
    })
    expect(verdict).toEqual(entry.expect)
  })

  it('die Tabelle nennt jeden Grund mindestens einmal', () => {
    const found = table.cases.map((entry) => ('reason' in entry.expect ? entry.expect.reason : 'ok'))
    const reasons = new Set(found as (AccessReason | 'ok')[])
    for (const reason of ACCESS_REASONS) expect(reasons, reason).toContain(reason)
  })
})

describe('Stufen und Fristen', () => {
  it('jede Stufe schließt die niedrigeren ein', () => {
    expect(covers('control', 'see')).toBe(true)
    expect(covers('see', 'view')).toBe(true)
    expect(covers('view', 'see')).toBe(false)
    expect(covers('off', 'view')).toBe(false)
  })

  it('15 Minuten, 1 Stunde, bis zum Ende der App', () => {
    const durations: AccessDuration[] = ['15m', '1h', 'app']
    expect(durations.map((duration) => untilOf(duration, 1_000))).toEqual([
      1_000 + 15 * 60_000,
      1_000 + 60 * 60_000,
      'app'
    ])
  })
})

describe('Windows: dieselbe Umgebung ohne Rücksicht auf Groß und klein', () => {
  it('ein Fenster unter C:\\Repo gehört zur Umgebung c:\\repo', () => {
    const caller: Caller = {
      kind: 'minimap-agent',
      agentId: v.parse(agentIdSchema, 'minimap'),
      environment: absolutePath('C:\\Repo')
    }
    const verdict = accessFor({
      caller,
      required: 'view',
      records: [],
      environment: absolutePath('c:\\repo'),
      now: 0,
      pageIncluded: true,
      platform: 'win32'
    })
    expect(verdict).toEqual({ ok: true, level: 'view' })
  })
})
