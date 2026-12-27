import { describe, expect, it } from 'vitest'
import {
  ACCESS_PURPOSES,
  checkAccess,
  type AccessPurpose,
  type AccessState,
  type AgentRecipient,
  type Grant,
  type SectionRight
} from '@src/shared/work-contexts/access'

const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'codex', agent: 'codex', account: 'konto-a' }
const sessionGrant = (extra: Partial<Grant> = {}): Grant => ({
  id: crypto.randomUUID(),
  scope: 'session',
  use: 'target',
  session: 's1',
  instance: 'codex',
  agent: 'codex',
  account: 'konto-a',
  created: 10,
  ...extra
})
const right = (role: SectionRight['role'], extra: Partial<SectionRight> = {}): SectionRight => ({
  section: 'notes',
  role,
  confirm: false,
  export: true,
  ...extra
})
const state = (sections: SectionRight[], grants: Grant[] = [sessionGrant()]): AccessState => ({ sections, grants })
const ask = (
  purpose: AccessPurpose,
  given: AccessState,
  recipient: Parameters<typeof checkAccess>[0]['recipient'] = agent,
  at = 100
) => checkAccess({ recipient, purpose, at, section: 'notes', state: given })

const READING = ['read', 'list', 'search', 'compare', 'history', 'milestone'] as const

describe('Zentrale Zugriffsprüfung (M15, Ticket 51)', () => {
  it('Privat sperrt jede Weitergabe, für jeden Zweck, auch den Export des Nutzers', () => {
    for (const purpose of ACCESS_PURPOSES)
      expect(ask(purpose, state([right('private')]))).toEqual({ reason: 'denied', cause: 'private' })
    expect(ask('export', state([right('private')]), { kind: 'user' })).toEqual({ reason: 'denied', cause: 'private' })
  })

  it('ein Abschnitt ohne gespeicherte Rechte gilt als privat', () => {
    expect(ask('read', state([]))).toEqual({ reason: 'denied', cause: 'private' })
  })

  it('Nur lesen erlaubt alle lesenden Zwecke und sperrt Vorschläge und Änderungen', () => {
    for (const purpose of READING) expect(ask(purpose, state([right('read')]))).toEqual({ effect: 'disclose' })
    expect(ask('suggest', state([right('read')]))).toEqual({ reason: 'denied', cause: 'read-only' })
    expect(ask('write', state([right('read')]))).toEqual({ reason: 'denied', cause: 'read-only' })
  })

  it('Vorschlagen hinterlegt nur einen offenen Beitrag und ändert keinen Inhalt', () => {
    expect(ask('suggest', state([right('suggest')]))).toEqual({ effect: 'propose' })
    expect(ask('write', state([right('suggest')]))).toEqual({ reason: 'denied', cause: 'suggest-only' })
  })

  it('Bearbeiten lässt eine bestehende Bestätigungspflicht intakt', () => {
    expect(ask('write', state([right('edit')]))).toEqual({ effect: 'apply' })
    expect(ask('write', state([right('edit', { confirm: true })]))).toEqual({ effect: 'confirm' })
    expect(ask('suggest', state([right('edit', { confirm: true })]))).toEqual({ effect: 'propose' })
  })

  it('Export und Agentenzugriff sind getrennt geregelt', () => {
    const internal = state([right('read', { export: false })])
    expect(ask('read', internal)).toEqual({ effect: 'disclose' })
    expect(ask('export', internal, { kind: 'user' })).toEqual({ reason: 'denied', cause: 'not-exported' })
    expect(ask('export', state([right('read')]), { kind: 'user' })).toEqual({ effect: 'disclose' })
  })

  it('der Nutzer im Fenster liest und ändert auch private Abschnitte', () => {
    const own = state([right('private')], [])
    expect(ask('read', own, { kind: 'user' })).toEqual({ effect: 'disclose' })
    expect(ask('write', own, { kind: 'user' })).toEqual({ effect: 'apply' })
  })

  it('Wiederöffnen nur bei gleicher Session, Instanz, Agent und Konto', () => {
    const edit = [right('edit')]
    expect(ask('write', state(edit))).toEqual({ effect: 'apply' })
    for (const changed of [{ instance: 'codex-2' }, { agent: 'claude' }, { account: 'konto-b' }])
      expect(ask('read', state(edit), { ...agent, ...changed })).toEqual({
        reason: 'denied',
        cause: 'identity-changed'
      })
    expect(ask('read', state(edit), { ...agent, session: 's2' })).toEqual({ reason: 'denied', cause: 'no-grant' })
  })

  it('Dauerrechte erlauben ausschließlich Lesen für den bestätigten Agenten und dasselbe Konto', () => {
    const durable = sessionGrant({ scope: 'durable', session: undefined, instance: undefined })
    const given = state([right('edit')], [durable])
    const other = { ...agent, session: 's9', instance: 'codex' }
    for (const purpose of READING) expect(ask(purpose, given, other)).toEqual({ effect: 'disclose' })
    expect(ask('suggest', given, other)).toEqual({ reason: 'denied', cause: 'durable-read-only' })
    expect(ask('write', given, other)).toEqual({ reason: 'denied', cause: 'durable-read-only' })
    expect(ask('read', given, { ...other, agent: 'claude' })).toEqual({ reason: 'denied', cause: 'no-grant' })
    // Ein Kontowechsel innerhalb einer freigegebenen Session verlangt neue Bestätigung, auch mit passendem Dauerrecht.
    const switched = state([right('edit')], [sessionGrant(), { ...durable, account: 'konto-b' }])
    expect(ask('read', switched, { ...agent, account: 'konto-b' })).toEqual({
      reason: 'denied',
      cause: 'identity-changed'
    })
    expect(ask('read', given, { ...other, account: 'konto-b' })).toEqual({ reason: 'denied', cause: 'no-grant' })
  })

  it('ein Widerruf wirkt vor der nächsten Aktion, für jeden Zweck', () => {
    const grant = sessionGrant()
    const before = state([right('edit')], [grant])
    expect(ask('read', before)).toEqual({ effect: 'disclose' })
    const after = state([right('edit')], [{ ...grant, revoked: 50 }])
    for (const purpose of ACCESS_PURPOSES) expect(ask(purpose, after)).toEqual({ reason: 'denied', cause: 'revoked' })
    // Auch ein Widerruf mit späterem Zeitstempel als die Frage gilt: endgültig ist endgültig.
    expect(ask('read', state([right('edit')], [{ ...grant, revoked: 500 }]))).toEqual({
      reason: 'denied',
      cause: 'revoked'
    })
  })

  it('eine später erteilte Freigabe gilt nicht für einen früheren Zeitpunkt', () => {
    expect(ask('read', state([right('read')]), agent, 5)).toEqual({ reason: 'denied', cause: 'no-grant' })
  })

  it('eine zusätzliche Quelle wird mit denselben Abschnittsrechten geprüft und bleibt schreibgeschützt', () => {
    const source = state([right('edit')], [sessionGrant({ use: 'source' })])
    expect(ask('read', source)).toEqual({ effect: 'disclose' })
    expect(ask('suggest', source)).toEqual({ reason: 'denied', cause: 'source-read-only' })
    expect(ask('write', source)).toEqual({ reason: 'denied', cause: 'source-read-only' })
    expect(ask('read', state([right('private')], [sessionGrant({ use: 'source' })]))).toEqual({
      reason: 'denied',
      cause: 'private'
    })
  })

  it('externe Terminals, Unteragenten und unbekannte Sessions bleiben gesperrt', () => {
    for (const cause of ['external-terminal', 'sub-agent', 'unknown-session'] as const)
      for (const purpose of ACCESS_PURPOSES)
        expect(ask(purpose, state([right('edit')]), { kind: 'unclear', cause })).toEqual({
          reason: 'denied',
          cause: 'unclear-identity'
        })
  })

  it('der Titel gehört keinem Abschnitt: Agenten lesen ihn mit Freigabe, ändern ihn aber nicht', () => {
    const whole = (purpose: AccessPurpose) =>
      checkAccess({ recipient: agent, purpose, at: 100, state: state([right('edit')]) })
    expect(whole('list')).toEqual({ effect: 'disclose' })
    expect(whole('write')).toEqual({ reason: 'denied', cause: 'title-reserved' })
  })
})
