import { documentWords } from '@tests/support/studio-document'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { designReferencePath, handoffText, type HandoffContent } from '@src/shared/studio/handoff'
import { readHandoffBody } from '@src/shared/studio/handoff-result'
import { appliesGuidance } from '@src/shared/studio/handoff-review'
import { handoffRecordSchema } from '@src/shared/studio/handoff-schema'

const words = () => documentWords()
const designFile = '.minimap/studio/design-systems/ds-01m9ka00000000000a/DESIGN.md'

const base: HandoffContent = {
  id: 'ho-01m9j8wh4r6m9wcn36',
  prototype: { id: 'pr-01m9fh5nt0garhjtdh', name: 'Rechnungen', source: { kind: 'file', path: 'a/clickdummy.html' } },
  createdAt: '2026-12-18T10:00:00.000Z',
  instruction: 'Überarbeite die Rechnungen.',
  items: [
    {
      no: '01',
      note: {
        id: 'an-01m9j631vryj1tbam6',
        revision: 1,
        route: '/',
        viewport: { width: 1440, height: 900 },
        comment: 'Abstand größer.'
      }
    }
  ]
}

const apply: HandoffContent = { ...base, instruction: '', items: [], apply: true, designFile }

describe('Verweiszeile auf die DESIGN.md (design-systems/09, D12)', () => {
  it('steht in jedem Auftrag eines verknüpften Prototyps, vor der Anweisung, ohne Kopie', () => {
    const text = handoffText({ ...base, designFile }, words())
    expect(text).toContain(`Designsystem: \`${designFile}\`, verbindlich`)
    expect(text.indexOf('Designsystem:')).toBeLessThan(text.indexOf('## Anweisung'))
    expect(text).toContain('## Rückmeldungen')
  })

  it('verlangt daneben nur die `--ds-*`-Variablen (D16), auch an einer Dev-URL', () => {
    const text = handoffText({ ...base, designFile }, words())
    const head = text.slice(text.indexOf('Designsystem:'), text.indexOf('## Anweisung'))
    expect(head).toContain(words().designRule)
    expect(words().designRule).toContain('--ds-*')
    const url = { ...base.prototype, source: { kind: 'url', origin: 'http://localhost:5173', route: '/' } } as const
    expect(handoffText({ ...base, prototype: url, designFile }, words())).toContain(words().designRule)
  })

  it('fehlt ohne Verknüpfung', () => {
    const text = handoffText(base, words())
    expect(text).not.toContain('Designsystem:')
    expect(text).not.toContain(words().designRule)
  })

  it('kommt in der Sprache der Oberfläche', () => {
    const en = documentWords('en')
    const text = handoffText({ ...base, designFile }, en)
    expect(text).toContain(`Design system: \`${designFile}\`, binding`)
    expect(text).toContain(en.designRule)
    expect(en.designRule).toContain('--ds-*')
  })
})

describe('Text eines „Übernehmen“-Auftrags (D17, D21)', () => {
  it('hat `items: []` und keine Rückmeldungen', () => {
    const text = handoffText(apply, words())
    expect(text.split('---')[1]).toContain('items: []')
    expect(text).not.toContain('## Rückmeldungen')
  })

  it('nennt Datei und Regeln: Leitlinien und Komponenten, nur `--ds-*`-Variablen', () => {
    const text = handoffText(apply, words())
    const instruction = text.slice(text.indexOf('## Anweisung'), text.indexOf('## Ergebnis'))
    expect(instruction).toContain(designFile)
    expect(instruction).toContain('--ds-*')
    expect(instruction).toContain('Leitlinien und Komponenten')
  })

  it('nennt die Regel nur in der Anweisung, nicht ein zweites Mal neben der Verweiszeile', () => {
    expect(handoffText(apply, words())).not.toContain(words().designRule)
  })

  it('bittet unter „Ergebnis“ um einen kurzen Bericht statt um Zeilen je Rückmeldung', () => {
    const text = handoffText(apply, words())
    expect(text).toContain(words().applyHint)
    expect(text).not.toContain(words().resultHint)
  })
})

describe('Pfad der DESIGN.md je Session (D33)', () => {
  it('relativ zum Arbeitsordner im Ordner des Fensters', () => {
    expect(designReferencePath(designFile, '')).toBe(designFile)
    expect(designReferencePath(designFile, 'app/web')).toBe(`../../${designFile}`)
  })

  it('aus einem Worktree in den Ordner des Fensters, nie absolut', () => {
    expect(designReferencePath(designFile, 'app', '../../..')).toBe(`../../../${designFile}`)
    expect(designReferencePath(designFile, '', '../main')).toBe(`../main/${designFile}`)
  })
})

describe('Ergebnis eines „Übernehmen“-Auftrags', () => {
  const all = [documentWords('de'), documentWords('en')]
  const body = (result: string) => `\n# Auftrag: Rechnungen\n\n## Ergebnis\n\n${result}\n`

  it('nur der Hinweis der App ist noch kein Ergebnis', () => {
    expect(readHandoffBody(body(words().applyHint), all).result).toBeUndefined()
  })

  it('Text des Agenten ist ein Ergebnis, auch ohne Rückmeldung', () => {
    expect(readHandoffBody(body('Farben und Knöpfe angepasst.'), all).result).toEqual({ notes: [] })
  })
})

describe('Wann der Hash gesetzt wird (D17, D28)', () => {
  const sent = { state: 'sent' as const, apply: { designSystem: 'ds-01m9ka00000000000a', guidanceHash: 'h1' } }

  it('mit Ergebnis oder nach einem erfolgreichen Lauf', () => {
    expect(appliesGuidance(sent, { notes: [] })).toBe(true)
    expect(appliesGuidance({ ...sent, outcome: 'done' }, undefined)).toBe(true)
  })

  it('nicht vorher, nicht nach unterbrochenem Lauf ohne Text, nicht zweimal, nie ohne „Übernehmen“', () => {
    expect(appliesGuidance(sent, undefined)).toBe(false)
    expect(appliesGuidance({ ...sent, outcome: 'running' }, undefined)).toBe(false)
    expect(appliesGuidance({ ...sent, outcome: 'interrupted' }, undefined)).toBe(false)
    expect(appliesGuidance({ ...sent, state: 'waiting' }, { notes: [] })).toBe(false)
    expect(appliesGuidance({ ...sent, apply: { ...sent.apply, applied: true } }, { notes: [] })).toBe(false)
    expect(appliesGuidance({ state: 'sent', outcome: 'done' }, { notes: [] })).toBe(false)
  })
})

describe('Eintrag im Zustelljournal', () => {
  const record = {
    id: 'ho-01m9j8wh4r6m9wcn36',
    prototype: 'pr-01m9fh5nt0garhjtdh',
    session: 'a1b2c3d4-0000-4000-8000-000000000001',
    notes: [],
    state: 'sent',
    path: '.minimap/studio/handoffs/ho-01m9j8wh4r6m9wcn36.md',
    where: 'window',
    updatedAt: '2026-12-18T10:00:00.000Z'
  }

  it('ohne Rückmeldungen nur als „Übernehmen“-Auftrag', () => {
    const applied = { ...record, apply: { designSystem: 'ds-01m9ka00000000000a', guidanceHash: 'h1' } }
    expect(v.safeParse(handoffRecordSchema, applied).success).toBe(true)
    expect(v.safeParse(handoffRecordSchema, record).success).toBe(false)
  })
})
