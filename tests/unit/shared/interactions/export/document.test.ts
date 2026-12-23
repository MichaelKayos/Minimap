// Ticket 24 (Q35, Q40): Der Exportstand nimmt nur benannte Felder einer gemerkten Fassung mit. Weder Besitzer,
// requestKeys, Freigabewünsche noch Code einer Custom-Seite gehen hinaus; private Quizteile nur nach Auswahl.
import quiz from '@fixtures/agent-driven-interactions/quick/quiz.json'
import { describe, expect, it } from 'vitest'
import type { CheckpointView } from '@src/shared/interactions/checkpoint'
import {
  exportDocumentOf,
  exportFileName,
  exportJson,
  exportOfferOf,
  NOTHING_PRIVATE,
  type ExportSelection
} from '@src/shared/interactions/export/document'
import { readEvent, type InteractionEvent } from '@src/shared/interactions/events'
import type { Interaction } from '@src/shared/interactions/interaction'
import type { StoredVersion } from '@src/shared/interactions/versions'
import { sid } from '@tests/fakes/session-id'
import { choiceArgs, opened, T0 } from '../interactions.testutil'

const ALL: ExportSelection = { answers: true, quizKey: true, quizAttempts: true }

const storedOf = (interaction: Interaction): StoredVersion => ({
  version: interaction.version,
  content: interaction.content,
  ...(interaction.title !== undefined && { title: interaction.title }),
  ...(interaction.schema && { schema: interaction.schema }),
  savedAt: T0
})

function eventOf(raw: Record<string, unknown>): InteractionEvent {
  const read = readEvent({ contract: 1, interactionId: 'i7', version: 1, eventId: 'e1', ...raw })
  if ('reason' in read) throw new Error(`Ungültiges Ereignis: ${read.reason} ${read.path ?? ''}`)
  return read
}

/** Eine Interaktion mit Geheimnissen in jedem Feld, das nie in den Export darf. */
function withSecrets(interaction: Interaction): Interaction {
  return {
    ...interaction,
    owner: {
      environmentId: 'C:/SECRET-ENV',
      workdir: 'C:/SECRET-WORKDIR',
      principal: 'claude:SECRET-RUN',
      sessionId: sid('SECRET-SESSION')
    },
    requestKeys: [{ slot: 'SECRET-SLOT', fingerprint: 'SECRET-FINGERPRINT' }],
    acknowledged: 0,
    handedOverAt: 0
  }
}

const quizInteraction = () => opened(quiz.example, 'i28')

const finishedView: CheckpointView = {
  branches: { active: {}, inactive: {} },
  attempt: {
    attemptId: 'running',
    quizVersion: 1,
    keyFingerprint: 'SECRET-FINGERPRINT',
    order: ['count'],
    hints: [],
    answers: { count: 'RUNNING-ANSWER' }
  },
  quiz: {
    attempts: [
      {
        attemptId: 'try-1',
        quizVersion: 1,
        keyFingerprint: 'SECRET-FINGERPRINT',
        order: ['count'],
        hints: ['count'],
        answers: { count: 'PRIVATE-ANSWER' },
        mode: 'test',
        seed: 'SECRET-SEED',
        score: {
          state: 'final',
          score: 0,
          possible: 100,
          verdict: 'no_threshold',
          tasks: [{ taskId: 'count', status: 'wrong', score: 0, possible: 100 }]
        }
      }
    ]
  }
}

describe('Exportstand: nur benannte Felder (Ticket 24)', () => {
  it('nimmt Titel, Zweck, Status, Fassung, Inhalt und Nutzschema der gemerkten Fassung mit', () => {
    const interaction = opened()
    const document = exportDocumentOf({
      interaction,
      stored: storedOf(interaction),
      view: undefined,
      selection: NOTHING_PRIVATE,
      exportedAt: T0 + 1
    })
    expect(document).toMatchObject({
      format: 'minimap-interaction-export',
      formatVersion: 1,
      interactionId: 'i7',
      purpose: 'decision',
      state: 'pending',
      version: 1,
      current: true,
      savedAt: T0,
      exportedAt: T0 + 1,
      contentType: 'choice',
      content: choiceArgs.content,
      schema: choiceArgs.schema,
      limits: ['static_view']
    })
    expect(document).not.toHaveProperty('answers')
  })

  it('lässt Besitzer, Session, Pfade, requestKeys und Zustellstand weg', () => {
    const interaction = withSecrets(opened())
    const text = exportJson(
      exportDocumentOf({ interaction, stored: storedOf(interaction), view: undefined, selection: ALL, exportedAt: T0 })
    )
    expect(text).not.toMatch(/SECRET/)
    expect(text).not.toMatch(/owner|requestKeys|acknowledged|handedOverAt|sessionId|environmentId/)
  })

  it('nimmt Antworten nur mit Auswahl mit, und nur die der gewählten Fassung', () => {
    const answer = eventOf({ sequence: 1, kind: 'answer', payload: { optionId: 'pilot' } })
    const later = eventOf({ sequence: 2, kind: 'custom_answer', version: 2, payload: { text: 'Später' } })
    const interaction = { ...opened(), events: [answer, later] }
    const source = { interaction, stored: storedOf(interaction), view: undefined, exportedAt: T0 }
    expect(exportDocumentOf({ ...source, selection: NOTHING_PRIVATE })).not.toHaveProperty('answers')
    const chosen = exportDocumentOf({ ...source, selection: { ...NOTHING_PRIVATE, answers: true } })
    expect(chosen.answers).toEqual([{ kind: 'answer', sequence: 1, payload: { optionId: 'pilot' } }])
    expect(chosen.selection).toEqual({ answers: true, quizKey: false, quizAttempts: false })
  })

  it('zeigt eine korrigierte Antwort in ihrer Korrektur', () => {
    const answer = eventOf({ sequence: 1, kind: 'answer', payload: { optionId: 'pilot' } })
    const correction = eventOf({
      sequence: 2,
      eventId: 'e2',
      kind: 'correction',
      supersedes: 'e1',
      payload: { answer: { optionId: 'all' } }
    })
    const interaction = { ...opened(), events: [answer, correction] }
    const document = exportDocumentOf({
      interaction,
      stored: storedOf(interaction),
      view: undefined,
      selection: { ...NOTHING_PRIVATE, answers: true },
      exportedAt: T0
    })
    expect(document.answers).toEqual([{ kind: 'answer', sequence: 1, payload: { optionId: 'all' }, correctedBy: 2 }])
  })
})

describe('Exportstand eines Quiz (Ticket 24, Regeln aus 29)', () => {
  it('zeigt ohne Auswahl die Aufgaben wie der Rahmen, ohne Lösung, Erklärung und Versuche', () => {
    const interaction = quizInteraction()
    const document = exportDocumentOf({
      interaction,
      stored: storedOf(interaction),
      view: finishedView,
      selection: NOTHING_PRIVATE,
      exportedAt: T0
    })
    const text = exportJson(document)
    expect(document.content).toMatchObject({ type: 'quiz', title: 'Agentenwissen', tasks: [{ id: 'count' }] })
    expect(text).not.toMatch(/correct|explanation|PRIVATE-ANSWER|RUNNING-ANSWER|SECRET/)
    expect(document).not.toHaveProperty('quizAttempts')
  })

  it('nimmt den Lösungsschlüssel nur mit quizKey und Versuche nur mit quizAttempts mit', () => {
    const interaction = quizInteraction()
    const source = { interaction, stored: storedOf(interaction), view: finishedView, exportedAt: T0 }
    const keyed = exportDocumentOf({ ...source, selection: { ...NOTHING_PRIVATE, quizKey: true } })
    expect(keyed.content).toMatchObject({ items: [{ correct: ['none'] }] })
    expect(keyed).not.toHaveProperty('quizAttempts')
    const attempts = exportDocumentOf({ ...source, selection: { ...NOTHING_PRIVATE, quizAttempts: true } })
    expect(attempts.quizAttempts).toEqual([
      {
        attemptId: 'try-1',
        mode: 'test',
        answers: { count: 'PRIVATE-ANSWER' },
        // Ohne quizKey keine Bewertung je Aufgabe: Sie verriete zu jeder Antwort, ob sie die Lösung ist (B10).
        score: { state: 'final', score: 0, possible: 100, verdict: 'no_threshold' }
      }
    ])
    // Nur abgegebene Versuche, ohne Samen, Schlüsselabdruck und Hinweise; die Lösung bleibt draußen.
    expect(exportJson(attempts)).not.toMatch(/RUNNING-ANSWER|SECRET|correct|wrong/)
  })

  it('nimmt die Bewertung je Aufgabe nur mit Versuchen und Lösungsschlüssel zusammen mit (B10)', () => {
    const interaction = quizInteraction()
    const both = exportDocumentOf({
      interaction,
      stored: storedOf(interaction),
      view: finishedView,
      selection: { ...NOTHING_PRIVATE, quizKey: true, quizAttempts: true },
      exportedAt: T0
    })
    expect(both.quizAttempts?.[0]?.score).toMatchObject({
      tasks: [{ taskId: 'count', status: 'wrong', score: 0, possible: 100 }]
    })
  })

  it('bietet Schlüssel und Versuche nur an, wo es sie gibt', () => {
    const interaction = quizInteraction()
    expect(exportOfferOf(interaction, storedOf(interaction), finishedView)).toEqual({
      answers: false,
      quizKey: true,
      quizAttempts: true
    })
    expect(exportOfferOf(interaction, storedOf(interaction), undefined)).toMatchObject({ quizAttempts: false })
    const choice = opened()
    expect(exportOfferOf(choice, storedOf(choice), finishedView)).toEqual({
      answers: false,
      quizKey: false,
      quizAttempts: false
    })
  })
})

describe('Exportstand einer Custom-Seite (Ticket 24)', () => {
  const custom = {
    type: 'custom',
    html: '<script>SECRET-SCRIPT()</script>',
    package: 'SECRET-PACKAGE',
    entry: 'index.html',
    question: {
      id: 'pick',
      text: 'Welche Variante?',
      options: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' }
      ]
    },
    files: [{ path: 'SECRET-FILE.md', purpose: 'Lesen' }],
    network: [{ purpose: 'Kurs', method: 'GET', url: 'https://SECRET-URL.example' }],
    answer: 'frame'
  }

  it('lässt Code, Paket, Freigabewünsche und App-Antwort weg und kennzeichnet aktiven Inhalt', () => {
    const interaction = withSecrets({ ...opened(), level: 'custom', content: custom })
    const document = exportDocumentOf({
      interaction,
      stored: { version: 1, content: custom, savedAt: T0 },
      view: undefined,
      selection: ALL,
      exportedAt: T0
    })
    expect(document.active).toBe('embedded_code')
    expect(document.limits).toEqual(['static_view', 'no_network', 'no_files', 'no_script'])
    expect(document.content).toEqual({ type: 'custom', question: custom.question })
    expect(exportJson(document)).not.toMatch(/SECRET/)
  })
})

describe('Exportstand eines unbekannten Typs (Ticket 24)', () => {
  it('nimmt nur Typ und Frage mit und kennzeichnet ihn als aktiven Inhalt', () => {
    const content = {
      type: 'fremd',
      question: { id: 'q', text: 'Welche?' },
      script: 'SECRET-SCRIPT()',
      token: 'SECRET-TOKEN'
    }
    const document = exportDocumentOf({
      interaction: opened(),
      stored: { version: 1, content, savedAt: T0 },
      view: undefined,
      selection: ALL,
      exportedAt: T0
    })
    expect(document.content).toEqual({ type: 'fremd', question: { id: 'q', text: 'Welche?' } })
    expect(document.active).toBe('embedded_code')
    expect(exportJson(document)).not.toMatch(/SECRET/)
  })
})

describe('Name der Exportdatei', () => {
  it('nimmt Titel ohne Zeichen außer Buchstaben und Ziffern, Fassung und Endung', () => {
    expect(exportFileName({ title: 'Prüfung: Ä/B?', interactionId: opened().id, version: 3 }, 'pdf')).toBe(
      'Prufung-A-B-v3.pdf'
    )
    expect(exportFileName({ interactionId: opened().id, version: 1 }, 'json')).toBe('i7-v1.json')
  })
})
