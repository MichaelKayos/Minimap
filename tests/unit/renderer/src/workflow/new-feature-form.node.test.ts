import { describe, expect, it } from 'vitest'
import {
  canCreateFeature,
  createFeatureRequest,
  featureStartRequest,
  featureFailure,
  featureSubject,
  offersComplete,
  resultPath,
  shownSlug,
  slugProblemOf,
  typedAnything,
  type FeatureFields
} from '@src/renderer/src/workflow/new-feature-form'

const fields = (more: Partial<FeatureFields> = {}): FeatureFields => ({
  title: '',
  slug: '',
  slugEdited: false,
  description: '',
  ...more
})

describe('Ordnername und Pfadvorschau', () => {
  it('folgt dem Namen, bis der Ordnername von Hand geändert ist', () => {
    expect(shownSlug(fields({ title: 'Beta Ändern' }))).toBe('beta-aendern')
    expect(shownSlug(fields({ title: 'Beta Ändern', slug: 'mein-ordner', slugEdited: true }))).toBe('mein-ordner')
  })

  it('zeigt „…“, solange es keinen Ordnernamen gibt', () => {
    expect(resultPath('.scratch', '')).toBe('.scratch/…/spec.md · issues/')
    expect(resultPath('docs/features', 'beta-aendern')).toBe('docs/features/beta-aendern/spec.md · issues/')
  })
})

describe('slugProblemOf', () => {
  it('lässt leer, gültig und mit Bindestrichen gelten', () => {
    expect(slugProblemOf('')).toBeUndefined()
    expect(slugProblemOf('beta')).toBeUndefined()
    expect(slugProblemOf('beta-2-x')).toBeUndefined()
    expect(slugProblemOf('ideen')).toBe('invalid')
    expect(slugProblemOf('ideen-suche')).toBeUndefined()
  })

  it('weist Großbuchstaben, Sonderzeichen und Bindestriche an den Rändern ab', () => {
    for (const bad of ['Beta', 'a b', 'a_b', '-a', 'a-', 'a--b', 'ä']) expect(slugProblemOf(bad)).toBe('invalid')
  })

  it('weist reservierte Namen ab', () => {
    expect(slugProblemOf('con')).toBe('reserved')
  })
})

describe('typedAnything', () => {
  it('ist ohne Eingabe nein, auch bei Leerzeichen', () => {
    expect(typedAnything(fields())).toBe(false)
    expect(typedAnything(fields({ title: '  ', description: ' \n ' }))).toBe(false)
  })

  it('ist ja bei Name, Beschreibung oder von Hand geändertem Ordnernamen', () => {
    expect(typedAnything(fields({ title: 'A' }))).toBe(true)
    expect(typedAnything(fields({ description: 'A' }))).toBe(true)
    expect(typedAnything(fields({ slugEdited: true }))).toBe(true)
  })
})

describe('canCreateFeature', () => {
  it('braucht einen Namen und einen gültigen Ordnernamen', () => {
    expect(canCreateFeature(fields({ title: 'Beta' }), false)).toBe(true)
    expect(canCreateFeature(fields(), false)).toBe(false)
    expect(canCreateFeature(fields({ title: '???' }), false)).toBe(false)
    expect(canCreateFeature(fields({ title: 'Beta', slug: 'Ungültig', slugEdited: true }), false)).toBe(false)
  })

  it('ist beim Schreiben gesperrt', () => {
    expect(canCreateFeature(fields({ title: 'Beta' }), true)).toBe(false)
  })
})

describe('featureSubject und Anfrage', () => {
  it('beschreibt das Feature mit Pfad und dem Ticket „Erstes Konzept“', () => {
    expect(featureSubject('.scratch', fields({ title: ' Beta ', description: ' Etwas ' }), 'Erstes Konzept')).toEqual({
      kind: 'feature',
      feature: {
        title: 'Beta',
        path: '.scratch/beta',
        description: 'Etwas',
        ticket: '.scratch/beta/issues/01-erstes-konzept.md'
      }
    })
  })

  it('baut die Anfrage mit gekürzten Texten und dem Ordnernamen', () => {
    expect(createFeatureRequest(fields({ title: ' Beta Ändern ', description: ' x ' }), true, false)).toEqual({
      slug: 'beta-aendern',
      title: 'Beta Ändern',
      description: 'x',
      complete: true,
      startSession: false
    })
  })

  it('schickt ein gewähltes Epic mit, ohne Wahl („Kein Epic“) kein epic', () => {
    expect(createFeatureRequest(fields({ title: 'Neu' }), false, false, 'welt')).toEqual({
      slug: 'neu',
      title: 'Neu',
      description: '',
      complete: false,
      startSession: false,
      epic: 'welt'
    })
    expect(createFeatureRequest(fields({ title: 'Neu' }), false, false, '')).not.toHaveProperty('epic')
  })
})

describe('Ergebnisse', () => {
  it('ordnet jedes Ergebnis einer Meldung zu', () => {
    expect(featureFailure({ kind: 'exists', path: 'x' })).toEqual({ kind: 'exists' })
    expect(featureFailure({ kind: 'invalid', reason: 'reserved' })).toEqual({ kind: 'reserved' })
    expect(featureFailure({ kind: 'invalid', reason: 'root' })).toEqual({ kind: 'invalidRoot' })
    expect(featureFailure({ kind: 'invalid', reason: 'name' })).toEqual({ kind: 'invalidName' })
    expect(featureFailure({ kind: 'invalid', reason: 'sunset' })).toEqual({ kind: 'invalidName' })
    expect(featureFailure({ kind: 'failed', reason: 'denied', entry: 'a/issues', created: ['a'] })).toEqual({
      kind: 'partial',
      message: 'a/issues: Dafür fehlen die Rechte.',
      created: ['a']
    })
  })

  it('bietet „Fehlendes ergänzen“ nur nach einem Teilzustand an', () => {
    expect(offersComplete({ kind: 'failed', reason: 'failed', entry: 'a', created: ['a'] })).toBe(true)
    expect(offersComplete({ kind: 'failed', reason: 'failed', entry: 'a', created: [] })).toBe(false)
    expect(offersComplete({ kind: 'exists', path: 'x' })).toBe(false)
  })
})

describe('featureStartRequest (infrastructure/27)', () => {
  it('gibt Titel und Beschreibung ohne Rand, Ort, Ticket, Haken und Vorlage an die Session', () => {
    const fields = { title: ' Suche ', description: ' Finden \n' }
    const created = { kind: 'created' as const, path: '.scratch/suche', ticket: '01-start.md' }
    expect(featureStartRequest(fields, created, true, 'standard')).toEqual({
      title: 'Suche',
      path: '.scratch/suche',
      description: 'Finden',
      ticket: '01-start.md',
      startSession: true,
      choice: 'standard'
    })
  })
})
