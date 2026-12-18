import { describe, expect, it } from 'vitest'
import { messages } from '@src/shared/i18n/current'
import {
  assignedNotes,
  deliveryStep,
  handoffPath,
  handoffText,
  instructionOf,
  type HandoffContent
} from '@src/shared/studio/handoff'

const words = () => messages().studio.handoff.document

const content: HandoffContent = {
  id: 'ho-01m9j8wh4r6m9wcn36',
  prototype: {
    id: 'pr-01m9fh5nt0garhjtdh',
    name: 'Kundenliste',
    source: { kind: 'file', path: '.scratch/kunden/prototype/kundenliste/clickdummy.html' }
  },
  createdAt: '2026-12-11T10:02:55.000Z',
  instruction: '  Überarbeite die Kundenliste.  ',
  items: [
    {
      no: '01',
      note: {
        id: 'an-01m9j631vryj1tbam6',
        revision: 2,
        route: '/kunden',
        viewport: { width: 1440, height: 900 },
        targets: [{ role: 'button', name: '+ Neu' }],
        comment: '„+ Neu“ lässt offen, was angelegt wird.'
      }
    },
    {
      no: '02',
      note: {
        id: 'an-01m9j6fccr5vx1ywcy',
        revision: 1,
        route: '/kunden',
        viewport: { width: 390, height: 844 },
        area: { x: 0, y: 120, width: 390, height: 96 },
        comment: 'Filter umbrechen.'
      }
    }
  ]
}

/** Die Frontmatter als Zeilen, ohne die Striche. */
const frontOf = (text: string): string[] => text.split('---')[1]!.trim().split('\n')

/**
 * Was nie in einer eingecheckten Auftragsdatei stehen darf (S5, N14, Spike 07
 * §6): UUIDs (Session-IDs), Schlüssel für Session, Lauf, Konto und Profil,
 * E-Mail, absolute Pfade, Query und Zustellwörter.
 */
function forbiddenIn(text: string): string[] {
  const checks: [string, RegExp][] = [
    ['uuid', /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i],
    ['key', /^\s*-?\s*(session|session_id|run|run_id|account|profile|delivery|state)\s*:/im],
    ['email', /[\w.+-]+@[\w-]+\.[\w.]+/],
    ['absolute', /(^|[\s(`])([a-z]:[\\/]|\/(Users|home|tmp|var|projekt)\b)/im],
    ['query', /\?[\w-]+=/],
    ['delivery', /\b(Wartet|Gesendet|Zurückgehalten|verworfen|waiting|held|discarded)\b/i]
  ]
  return checks.filter(([, pattern]) => pattern.test(text)).map(([name]) => name)
}

describe('Text der Auftragsdatei', () => {
  it('hat nur die fünf Schlüssel der Frontmatter, je Rückmeldung note und revision', () => {
    const text = handoffText(content, words())
    expect(text.startsWith('---\n')).toBe(true)
    expect(frontOf(text)).toEqual([
      'schema_version: 1',
      'id: ho-01m9j8wh4r6m9wcn36',
      'prototype: pr-01m9fh5nt0garhjtdh',
      'created_at: 2026-12-11T10:02:55.000Z',
      'items:',
      '  - note: an-01m9j631vryj1tbam6',
      '    revision: 2',
      '  - note: an-01m9j6fccr5vx1ywcy',
      '    revision: 1'
    ])
  })

  it('friert je Rückmeldung eine Kopie mit der Nummer zum Zeitpunkt des Auftrags ein, dazu Anweisung und Ergebnis', () => {
    const text = handoffText(content, words())
    expect(text).toContain('# Auftrag: Kundenliste')
    expect(text).toContain('Prototyp: Kundenliste (`.scratch/kunden/prototype/kundenliste/clickdummy.html`)')
    expect(text).toContain('## Anweisung\n\nÜberarbeite die Kundenliste.\n')
    expect(text).toContain(
      '### 01 · an-01m9j631vryj1tbam6@2 · button „+ Neu“ · /kunden · 1440 × 900\n\n„+ Neu“ lässt offen'
    )
    expect(text).toContain(
      '### 02 · an-01m9j6fccr5vx1ywcy@1 · Bereich 390 × 96 · /kunden · 390 × 844\n\nFilter umbrechen.'
    )
    expect(text).toMatch(/\n## Ergebnis\n/)
    expect(text.indexOf('## Rückmeldungen')).toBeLessThan(text.indexOf('## Ergebnis'))
  })

  it('bittet den Agenten, die Auftragsdatei mit seiner Arbeit zu committen', () => {
    expect(handoffText(content, words())).toContain('Committe diese Auftragsdatei mit deiner Arbeit.')
  })

  it('enthält keine Session-, Lauf- oder Konto-ID, keinen Pfad des Rechners und keinen Zustellstand (Scan)', () => {
    expect(forbiddenIn(handoffText(content, words()))).toEqual([])
  })

  it('der Scan schlägt bei verbotenen Angaben an (Gegenprobe)', () => {
    const bad = `session: 3f2a9c1e-1b2c-4d5e-8f90-1234567890ab\nrun: x\nC:\\Projekte\\a\nWartet\nhttp://localhost:5173/?token=1`
    expect(forbiddenIn(bad)).toEqual(['uuid', 'key', 'absolute', 'query', 'delivery'])
  })

  it('hält Umbrüche aus Route und Namen aus den Überschriften heraus', () => {
    const tricky = {
      ...content,
      items: [{ no: '01', note: { ...content.items[0]!.note, route: '/a\n## Ergebnis' } }]
    }
    const text = handoffText(tricky, words())
    expect(text.match(/^## Ergebnis$/gm)).toHaveLength(1)
  })
})

describe('Pfad im Verweis', () => {
  it('nennt den Pfad relativ zum Arbeitsordner, in dem die Session gestartet ist', () => {
    expect(handoffPath('ho-01m9j8wh4r6m9wcn36', '')).toBe('.minimap/studio/handoffs/ho-01m9j8wh4r6m9wcn36.md')
    expect(handoffPath('ho-01m9j8wh4r6m9wcn36', 'app/web')).toBe(
      '../../.minimap/studio/handoffs/ho-01m9j8wh4r6m9wcn36.md'
    )
  })
})

describe('Zustellschritt', () => {
  it('tippt nur bei frei in einem Terminal der App', () => {
    expect(deliveryStep({ listed: { status: 'free', location: 'app' }, attached: true, changing: false })).toBe('type')
  })

  it('wartet bei läuft und braucht dich und während die App die Session ändert', () => {
    expect(deliveryStep({ listed: { status: 'running' }, attached: true, changing: false })).toBe('wait')
    expect(deliveryStep({ listed: { status: 'needs-you' }, attached: true, changing: false })).toBe('wait')
    expect(deliveryStep({ listed: { status: 'free' }, attached: true, changing: true })).toBe('wait')
  })

  it('verlangt Fortsetzen, wenn die Session beendet ist oder nicht in der App hängt', () => {
    expect(deliveryStep({ attached: false, changing: false })).toBe('resume')
    expect(deliveryStep({ listed: { status: 'ended' }, attached: true, changing: false })).toBe('resume')
    expect(deliveryStep({ listed: { status: 'free', location: 'terminal' }, attached: false, changing: false })).toBe(
      'resume'
    )
  })
})

describe('Zugewiesen', () => {
  it('leitet sich aus wartenden und gesendeten Aufträgen ab, nicht aus zurückgehaltenen oder verworfenen', () => {
    const assigned = assignedNotes([
      { notes: ['an-a'], state: 'sent' },
      { notes: ['an-b'], state: 'waiting' },
      { notes: ['an-c'], state: 'held' },
      { notes: ['an-d'], state: 'discarded' }
    ])
    expect([...assigned].sort()).toEqual(['an-a', 'an-b'])
  })
})

describe('Anweisung', () => {
  it('nimmt 1–2.000 Zeichen ohne Leerraum an den Enden', () => {
    expect(instructionOf('  x ')).toBe('x')
    expect(instructionOf('   ')).toBeUndefined()
    expect(instructionOf('x'.repeat(2001))).toBeUndefined()
  })
})
