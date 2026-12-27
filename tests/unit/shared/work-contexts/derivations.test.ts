import { describe, expect, it } from 'vitest'
import type { AccessState, AgentRecipient, SectionRight } from '@src/shared/work-contexts/access'
import { textDigest } from '@src/shared/work-contexts/base-context'
import {
  derivationInputs,
  derivationStatus,
  derivationText,
  sectionsDigest,
  useDerivation,
  type Derivation,
  type DerivationFacts
} from '@src/shared/work-contexts/derivations'
import type { SourceSection } from '@src/shared/work-contexts/sources'
import { de } from '@src/shared/i18n/de'

const contextId = '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01'
const docId = '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a09'
const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'codex', agent: 'codex', account: 'a1' }
const user = { kind: 'user' } as const
const right = (section: string, role: SectionRight['role'], exported = true): SectionRight => ({
  section,
  role,
  confirm: false,
  export: exported
})
const grant = {
  id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a03',
  scope: 'session' as const,
  use: 'target' as const,
  session: 's1',
  instance: 'codex',
  agent: 'codex',
  account: 'a1',
  created: 1
}
const state = (sections: SectionRight[], revoked?: number): AccessState => ({
  sections,
  grants: [{ ...grant, ...(revoked === undefined ? {} : { revoked }) }]
})
const sections: SourceSection[] = [
  { section: 'goal', kind: 'goal', entries: ['Export sicher machen'] },
  { section: 'notes', kind: 'custom', name: 'Notizen', entries: ['Privat: Kundendaten'] },
  { section: 'decisions', kind: 'decisions', entries: ['SQLite bleibt'] }
]
const open = state([right('goal', 'read'), right('notes', 'private', false), right('decisions', 'read', false)])

describe('Quellen vor der Ableitung filtern (D36, ADR 0029)', () => {
  it('übergibt einem Agenten nur die Abschnitte, die er heute lesen darf', () => {
    const inputs = derivationInputs(sections, open, { recipient: agent, purpose: 'read', at: 5 })
    expect(inputs.admitted.map((item) => item.section)).toEqual(['goal', 'decisions'])
    expect(inputs.withheld).toEqual(['notes'])
  })

  it('filtert nach Zweck: der Export achtet auf den Exportschalter auch für den Nutzer', () => {
    const inputs = derivationInputs(sections, open, { recipient: user, purpose: 'export', at: 5 })
    expect(inputs.admitted.map((item) => item.section)).toEqual(['goal'])
  })

  it('lässt ohne gültige Freigabe und bei ungeklärter Identität nichts durch', () => {
    expect(
      derivationInputs(sections, state([right('goal', 'read')], 3), { recipient: agent, purpose: 'read', at: 5 })
    ).toMatchObject({ admitted: [] })
    const unclear = { kind: 'unclear', cause: 'sub-agent' } as const
    expect(derivationInputs(sections, open, { recipient: unclear, purpose: 'read', at: 5 }).admitted).toEqual([])
  })

  it('gibt dem Nutzer zum Lesen alle Abschnitte, auch private', () => {
    expect(derivationInputs(sections, open, { recipient: user, purpose: 'read', at: 5 }).admitted).toHaveLength(3)
  })
})

describe('Lokaler Überblick ohne Anbieter', () => {
  const words = { kinds: de.workContextStructure.kinds, more: de.workContextDerivations.more }
  it('baut den Text deterministisch aus den gewählten Abschnitten', () => {
    const text = derivationText('Export', 3, sections.slice(0, 1), words)
    expect(text).toBe(derivationText('Export', 3, sections.slice(0, 1), words))
    expect(text).toContain('# Export · V3')
    expect(text).toContain('- Export sicher machen')
    expect(text).not.toContain('Kundendaten')
  })

  it('kürzt im Überblick lange Abschnitte und nennt den Rest', () => {
    const many: SourceSection[] = [{ section: 'notes', kind: 'custom', entries: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }]
    const text = derivationText('X', 1, many, words, 5)
    expect(text).toContain('- e')
    expect(text).not.toContain('- f')
    expect(text).toContain(de.workContextDerivations.more(2))
    expect(derivationText('X', 1, many, words)).toContain('- g')
  })
})

const basis = (keys: string[], revision = 3) => ({
  contextId,
  revision,
  sections: keys,
  digest: sectionsDigest(sections.filter((item) => keys.includes(item.section)))
})
const doc = (patch: Partial<Derivation> = {}): Derivation => ({
  id: docId,
  contextId,
  kind: 'overview',
  text: 'Überblick',
  origin: {
    sources: [basis(['goal', 'decisions'])],
    creator: { kind: 'minimap' },
    recipient: agent,
    purpose: 'read',
    at: 4
  },
  created: 4,
  ...patch
})
const facts = (access: AccessState, digest = basis(['goal', 'decisions']).digest): DerivationFacts => ({
  at: 10,
  home: access,
  source: (source) => (source.contextId === contextId ? { revision: 4, digest, access } : undefined)
})

describe('Herkunft je Dokument prüfen (D36)', () => {
  it('gilt mit unveränderten Quellen und heutigen Rechten als aktuell', () => {
    expect(derivationStatus(doc(), facts(open))).toEqual({ state: 'current', stale: false })
  })

  it('kennzeichnet geänderte Quellabschnitte als veraltet, ohne zu sperren', () => {
    expect(derivationStatus(doc(), facts(open, '0123456789abcdef'))).toEqual({ state: 'stale', stale: true })
  })

  it('nennt ohne Herkunft, mit ungeklärtem Empfänger oder Ersteller unklar', () => {
    expect(derivationStatus(doc({ origin: undefined }), facts(open)).state).toBe('unclear')
    const origin = doc().origin
    if (!origin) throw new Error('Herkunft fehlt')
    const unclear = { ...origin, recipient: { kind: 'unclear', cause: 'external-terminal' } as const }
    expect(derivationStatus(doc({ origin: unclear }), facts(open)).state).toBe('unclear')
  })

  it('sperrt bei fehlender Quelle', () => {
    const gone: DerivationFacts = { ...facts(open), source: () => undefined }
    expect(derivationStatus(doc(), gone)).toEqual({ state: 'locked', stale: false, cause: 'source-missing' })
  })
})

describe('Rechteentzug sperrt die Ableitung (D25, D36, D37)', () => {
  it('sperrt, sobald eine verwendete Quelle privat wird', () => {
    const now = state([right('goal', 'read'), right('decisions', 'private')])
    expect(derivationStatus(doc(), facts(now))).toMatchObject({ state: 'locked', cause: 'private' })
  })

  it('sperrt nach Widerruf der Freigabe des Empfängers', () => {
    const now = state([right('goal', 'read'), right('decisions', 'read')], 8)
    expect(derivationStatus(doc(), facts(now))).toMatchObject({ state: 'locked', cause: 'revoked' })
  })

  it('vererbt die Einschränkungen: ein Überblick des Nutzers geht nicht an einen Agenten ohne Leserecht', () => {
    const mine = doc({
      origin: { sources: [basis(['notes'])], creator: { kind: 'minimap' }, recipient: user, purpose: 'read', at: 4 }
    })
    const own = facts(open, basis(['notes']).digest)
    expect(derivationStatus(mine, own).state).toBe('current')
    expect(useDerivation(mine, own, { recipient: user, purpose: 'read' })).toMatchObject({ kind: 'usable' })
    expect(useDerivation(mine, own, { recipient: agent, purpose: 'read' })).toEqual({
      kind: 'locked',
      cause: 'private'
    })
    expect(useDerivation(mine, own, { recipient: user, purpose: 'export' })).toEqual({
      kind: 'locked',
      cause: 'private'
    })
  })

  it('gibt bei unklarer Herkunft nichts automatisch weiter, zeigt sie aber dem Nutzer', () => {
    const unclear = doc({ origin: undefined })
    expect(useDerivation(unclear, facts(open), { recipient: agent, purpose: 'read' })).toEqual({ kind: 'unclear' })
    expect(useDerivation(unclear, facts(open), { recipient: user, purpose: 'export' })).toEqual({ kind: 'unclear' })
    expect(useDerivation(unclear, facts(open), { recipient: user, purpose: 'read' })).toMatchObject({ kind: 'usable' })
  })

  it('liefert veraltete Texte mit Kennzeichen', () => {
    expect(useDerivation(doc(), facts(open, '0123456789abcdef'), { recipient: agent, purpose: 'read' })).toEqual({
      kind: 'usable',
      text: 'Überblick',
      stale: true
    })
  })
})

describe('Bewusst redigierter Text (D37)', () => {
  const redacted = doc({ kind: 'redacted', text: 'Geprüft', parent: docId })
  const released = { ...redacted, release: { at: 9, digest: textDigest('Geprüft') } }
  const privateNow = state([right('goal', 'read'), right('decisions', 'private')])

  it('erbt ohne eigene Freigabe die Sperre seiner Quellen', () => {
    expect(derivationStatus(redacted, facts(privateNow))).toMatchObject({ state: 'locked', cause: 'private' })
  })

  it('hat freigegeben einen eigenen Geltungsbereich und bleibt nutzbar', () => {
    expect(derivationStatus(released, facts(privateNow))).toEqual({ state: 'released', stale: false })
    expect(useDerivation(released, facts(privateNow), { recipient: agent, purpose: 'read' })).toMatchObject({
      kind: 'usable',
      text: 'Geprüft'
    })
  })

  it('verliert die Freigabe, sobald sich der Text ändert', () => {
    const edited = { ...released, text: 'Geprüft und ergänzt' }
    expect(derivationStatus(edited, facts(privateNow)).state).toBe('locked')
  })

  it('braucht auch freigegeben eine gültige Freigabe des Agenten am Stand', () => {
    expect(useDerivation(released, facts(state([], 8)), { recipient: agent, purpose: 'read' })).toEqual({
      kind: 'locked',
      cause: 'revoked'
    })
  })

  it('sperrt freigegeben bei unklarer Herkunft, bis der Nutzer sie bestätigt (S-38, 64.2)', () => {
    const unclear = { ...released, origin: undefined }
    expect(derivationStatus(unclear, facts(privateNow))).toEqual({ state: 'unconfirmed', stale: false })
    // Keine automatische Weitergabe; nur der Nutzer liest den Text, um ihn zu prüfen.
    expect(useDerivation(unclear, facts(open), { recipient: agent, purpose: 'read' })).toEqual({ kind: 'unclear' })
    expect(useDerivation(unclear, facts(open), { recipient: user, purpose: 'export' })).toEqual({ kind: 'unclear' })
    expect(useDerivation(unclear, facts(open), { recipient: user, purpose: 'read' })).toMatchObject({ kind: 'usable' })
    const confirmed = { ...unclear, release: { ...released.release, origin: 'confirmed' as const } }
    expect(derivationStatus(confirmed, facts(privateNow))).toEqual({ state: 'released', stale: false })
    expect(useDerivation(confirmed, facts(open), { recipient: agent, purpose: 'read' })).toMatchObject({
      kind: 'usable'
    })
  })

  it('bindet die Bestätigung der Herkunft an genau diesen Text', () => {
    const confirmed = { ...released, origin: undefined, release: { ...released.release, origin: 'confirmed' as const } }
    expect(derivationStatus({ ...confirmed, text: 'Geändert' }, facts(open)).state).toBe('unclear')
  })

  it('gilt freigegeben mit lesbarer Herkunft auch bei gelöschter Quelle', () => {
    const gone: DerivationFacts = { ...facts(open), source: () => undefined }
    expect(derivationStatus(released, gone)).toEqual({ state: 'released', stale: false })
  })
})

describe('Zweck Export (D17)', () => {
  it('sperrt die Weitergabe in den Export für einen lesbaren, nicht exportierbaren Abschnitt', () => {
    const mine = doc({
      origin: { sources: [basis(['decisions'])], creator: { kind: 'minimap' }, recipient: user, purpose: 'read', at: 4 }
    })
    const own = facts(open, basis(['decisions']).digest)
    expect(useDerivation(mine, own, { recipient: user, purpose: 'export' })).toEqual({
      kind: 'locked',
      cause: 'not-exported'
    })
    expect(useDerivation(mine, own, { recipient: agent, purpose: 'read' })).toMatchObject({ kind: 'usable' })
  })
})
