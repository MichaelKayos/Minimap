// Ticket 52: Belege eines C4-Modells gegen eine freigegebene lokale Kopie mit bekannter Revision. Belegte Elemente,
// Annahmen und ungeprüfte Pfade stehen getrennt; fehlende und veraltete Belege sind verschiedene Befunde.
import fixture from '@fixtures/agent-driven-interactions/c4/evidence.json'
import { describe, expect, it } from 'vitest'
import { c4Evidence, evidenceGroups, readEvidenceCopy, type EvidenceCopy } from '@src/shared/interactions/c4/evidence'
import { exampleModel } from './c4.testutil'

const copyOf = (name: keyof typeof fixture.copies): EvidenceCopy => {
  const read = readEvidenceCopy(fixture.copies[name])
  if ('reason' in read) throw new Error(`Kopie ${name} ungültig`)
  return read.copy
}

describe('Belege gegen eine freigegebene Kopie', () => {
  it.each(Object.keys(fixture.copies) as (keyof typeof fixture.copies)[])(
    'Kopie %s: belegt, Annahme, ungeprüft, fehlend und veraltet wie vorgegeben',
    (name) => {
      const evidence = c4Evidence(exampleModel(), copyOf(name))
      expect(evidenceGroups(evidence)).toEqual(fixture.expected[name])
    }
  )

  it('nennt beide Revisionen und je Element Pfad und Zeile seines Belegs', () => {
    const evidence = c4Evidence(exampleModel(), copyOf('later'))
    expect(evidence).toMatchObject({
      modelRevision: '144876501fae93eecd6e66617303f6fe1cf01ada',
      copyRevision: 'b7c0d1e2f3a4'
    })
    expect(evidence.elements.find((one) => one.id === 'answers')).toEqual({
      id: 'answers',
      state: 'stale',
      path: 'src/main/sessions/native-answers.ts',
      line: 33
    })
    expect(evidence.elements.find((one) => one.id === 'user')).toEqual({ id: 'user', state: 'assumption' })
  })

  it('ohne freigegebene Kopie ist jeder Beleg ungeprüft, nie belegt', () => {
    const evidence = c4Evidence(exampleModel(), undefined)
    expect(evidence.copyRevision).toBeUndefined()
    const groups = evidenceGroups(evidence)
    expect(groups.evidenced).toEqual([])
    expect(groups.unchecked).toEqual(['chat', 'main', 'route', 'answers', 'adapter', 'entry', 'verify', 'send'])
  })

  it('eine Freigabe gilt nur für den Pfad selbst oder einen Ordner mit Schrägstrich', () => {
    const copy: EvidenceCopy = {
      revision: '144876501fae93eecd6e66617303f6fe1cf01ada',
      scope: ['src/main/ipc', 'src/main/sessions/native-answers.ts'],
      files: [
        { path: 'src/main/ipc/routes/native.ts', lines: 300 },
        { path: 'src/main/sessions/native-answers.ts', lines: 90 }
      ]
    }
    const groups = evidenceGroups(c4Evidence(exampleModel(), copy))
    expect(groups.unchecked).toContain('main')
    expect(groups.evidenced).toEqual(['answers', 'entry', 'send'])
  })

  it('liest eine Kopie nur mit Valibot und weist fremde Felder und Pfade außerhalb des Projekts ab', () => {
    expect(readEvidenceCopy({ ...fixture.copies.current, extra: 1 })).toMatchObject({ reason: 'invalid_input' })
    expect(readEvidenceCopy({ ...fixture.copies.current, scope: ['../x'] })).toMatchObject({ reason: 'invalid_input' })
    expect(readEvidenceCopy({ ...fixture.copies.current, scope: ['/etc/'] })).toMatchObject({ reason: 'invalid_input' })
    expect(readEvidenceCopy('kein Objekt')).toMatchObject({ reason: 'invalid_input' })
  })
})
