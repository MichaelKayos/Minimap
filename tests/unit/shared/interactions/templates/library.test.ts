// Ticket 23 (Q41, Q48, sicherheit.md): Die Bereinigungsvorschau nennt, was bleibt und was weggeht, auch eingebetteten
// Code; die Vorlage enthält nur den Inhalt. Jede eigene Vorlage, ob persönlich, Projekt oder Team, geht beim Lesen
// durch dieselbe Prüfung; manipulierte Importe und fremde Herkunft werden abgewiesen.
import { describe, expect, it } from 'vitest'
import { cleanPreview, cleanTemplate, slugOf } from '@src/shared/interactions/templates/clean'
import { STANDARD_TEMPLATES } from '@src/shared/interactions/templates'
import { checkTemplate, latestOf } from '@src/shared/interactions/templates/library'
import type { Interaction } from '@src/shared/interactions/interaction'
import release from '@fixtures/agent-driven-interactions/components/release-check.json'
import { eid, opened, T0 } from '../interactions.testutil'

const answered: Interaction = {
  ...opened(),
  version: 2,
  expiresAt: T0 + 60_000,
  requestKeys: [{ key: 'release-1', tool: 'create_interaction', hash: 'h' }] as never,
  events: [
    { eventId: eid('e1'), sequence: 1, kind: 'answer', version: 2, at: T0, payload: { optionId: 'pilot' } }
  ] as never
}

const grilling: Interaction = {
  ...opened({
    requestKey: 'g-1',
    content: {
      type: 'grilling',
      title: 'Release',
      document: { path: '.scratch/release/spec.md' },
      steps: [
        {
          id: 'who',
          question: 'Wer zuerst?',
          options: [
            { id: 'a', label: 'A' },
            { id: 'b', label: 'B' }
          ]
        }
      ]
    }
  })
}

/** Eine Verwendung einer Komponente mit der Definition, die der Host dazu fand (Ticket 60). */
const component: Interaction = {
  ...opened(),
  content: {
    type: 'component',
    componentId: release.definition.id,
    version: release.definition.version,
    inputs: { subject: 'Release 4.2' },
    definition: structuredClone(release.definition)
  }
}

const custom: Interaction = {
  ...opened({
    requestKey: 'c-1',
    content: { type: 'custom', package: 'seite', question: { id: 'q', options: [{ id: 'a', label: 'A' }] } }
  })
}

describe('Bereinigungsvorschau (Ticket 23, Q41)', () => {
  it('nennt Antworten, frühere Fassungen und Schlüssel als entfernt, Typ und Felder als verbleibend', () => {
    const preview = cleanPreview(answered)
    expect(preview.removed).toEqual([
      { part: 'answers', count: 1 },
      { part: 'drafts' },
      { part: 'session' },
      { part: 'grants' },
      { part: 'links' },
      { part: 'annotations' },
      { part: 'versions', count: 1 },
      { part: 'expiry' },
      { part: 'request_keys', count: 1 }
    ])
    expect(preview.kept).toEqual([
      { part: 'type', type: 'choice' },
      { part: 'field', name: 'question' },
      { part: 'field', name: 'options' }
    ])
    expect(preview.blocked).toBeUndefined()
  })

  it('zeigt Projektpfade im Inhalt einzeln als verbleibend', () => {
    expect(cleanPreview(grilling).kept).toContainEqual({ part: 'path', path: '.scratch/release/spec.md' })
  })

  it('nennt eingebetteten Code einer Custom-Seite und speichert sie nicht', () => {
    expect(cleanPreview(custom).blocked).toBe('embedded_code')
    expect(cleanTemplate(custom, { origin: 'team', name: 'Seite', version: 1 })).toEqual({
      reason: 'unsupported',
      path: '/content/type'
    })
  })

  // Die Definition liegt je Umgebung (Q95): Eine Vorlage daraus trüge sie in andere Umgebungen (M3, I5).
  it('sperrt eine Komponenten-Interaktion mit eigenem Grund und nennt die Definition nicht als Feld', () => {
    const preview = cleanPreview(component)
    expect(preview.blocked).toBe('component_definition')
    expect(preview.kept).not.toContainEqual({ part: 'field', name: 'definition' })
    expect(cleanTemplate(component, { origin: 'team', name: 'Release', version: 1 })).toEqual({
      reason: 'unsupported',
      path: '/content/type'
    })
  })

  it('die Vorlage enthält nur Inhalt, Zweck und Modus, nie Session, Antwort oder Umgebung', () => {
    const template = cleanTemplate(answered, { origin: 'personal', name: 'Wer testet zuerst?', version: 1 })
    expect(template).toMatchObject({ id: 'personal.wer-testet-zuerst', origin: 'personal', goal: 'decision' })
    const text = JSON.stringify(template)
    for (const secret of ['session-a', 'env-1', 'release-1', 'e1', 'expiresAt']) expect(text).not.toContain(secret)
    expect(checkTemplate(template, 'personal')).toMatchObject({ template: { id: 'personal.wer-testet-zuerst' } })
  })

  it('bildet IDs ohne Umlaute und mit Ersatz für leere Namen', () => {
    expect(slugOf('Größe & Übergabe')).toBe('grosse-ubergabe')
    expect(slugOf('!!!')).toBe('template')
  })
})

describe('Prüfung eigener Vorlagen (Ticket 23, Q48)', () => {
  const valid = cleanTemplate(answered, { origin: 'team', name: 'Pilot', version: 1 })

  it('besteht mit einem Bericht in der Form der Veröffentlichungsprüfung', () => {
    const checked = checkTemplate(valid, 'team')
    expect('template' in checked && checked.report.checks.map(({ check, status }) => [check, status])).toEqual([
      ['paths', 'skipped'],
      ['resources', 'skipped'],
      ['answer', 'skipped'],
      ['model', 'skipped'],
      ['render', 'skipped']
    ])
  })

  it('weist einen manipulierten Import ab: Form, Inhalt, fremde Herkunft, Custom-Seite, falsches Feld', () => {
    const template = valid as unknown as Record<string, unknown>
    expect(checkTemplate({ ...template, extra: 1 }, 'team')).toMatchObject({ reason: 'invalid_input' })
    expect(checkTemplate({ ...template, id: 'decision' }, 'team')).toMatchObject({ reason: 'invalid_input' })
    expect(checkTemplate(template, 'personal')).toEqual({ reason: 'invalid_input', path: '/origin' })
    expect(checkTemplate({ ...template, id: 'personal.pilot' }, 'team')).toEqual({
      reason: 'invalid_input',
      path: '/id'
    })
    expect(
      checkTemplate({ ...template, content: { type: 'choice', question: 'Ohne Optionen' } }, 'team')
    ).toMatchObject({ reason: 'invalid_input' })
    expect(checkTemplate({ ...template, content: custom.content }, 'team')).toEqual({
      reason: 'unsupported',
      path: '/content/type'
    })
    expect(checkTemplate({ ...template, content: component.content, fields: ['inputs'] }, 'team')).toEqual({
      reason: 'unsupported',
      path: '/content/type'
    })
    expect(checkTemplate({ ...template, fields: ['type'] }, 'team')).toEqual({
      reason: 'invalid_input',
      path: '/fields/0'
    })
    expect(checkTemplate({ ...template, goal: 'quiz' }, 'team')).toMatchObject({ reason: 'unsupported' })
  })

  it('prüft Fachregeln des Kurztyps: ein Quiz mit einer Lösung außerhalb der Optionen besteht nicht', () => {
    const quiz = STANDARD_TEMPLATES.find(({ id }) => id === 'quiz')!
    const own = { ...quiz, id: 'team.quiz', origin: 'team' }
    expect(checkTemplate(own, 'team')).toMatchObject({ template: { id: 'team.quiz' } })
    const content = quiz.content as unknown as { items: { correct: string[] }[] }
    const broken = { ...content, items: content.items.map((item) => ({ ...item, correct: ['gibt-es-nicht'] })) }
    expect(checkTemplate({ ...own, content: broken }, 'team')).toHaveProperty('reason')
  })

  it('nennt je ID nur die neueste Fassung', () => {
    const one = cleanTemplate(answered, { origin: 'personal', name: 'Pilot', version: 1 })
    const two = cleanTemplate(answered, { origin: 'personal', name: 'Pilot', version: 2 })
    if ('reason' in one || 'reason' in two) throw new Error('ungültig')
    expect(latestOf([one, two]).map(({ version }) => version)).toEqual([2])
  })
})
