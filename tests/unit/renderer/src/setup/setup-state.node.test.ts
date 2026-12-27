import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import type { SetupPlan, SetupPlanItem, SetupResult, SetupStatus } from '@src/shared/setup/model'
import {
  canChooseLanguage,
  canSubmit,
  configuredNotice,
  dismissedStatus,
  failureOf,
  closeOnly,
  createdNote,
  isFinished,
  isRootLocked,
  planArrival,
  planInput,
  planProblem,
  requestFailed,
  rootNote,
  rootToPlan,
  runInput,
  setupFailureText,
  setupSessionStarts,
  shouldOffer,
  shouldStartSession,
  shownPath,
  showHint,
  submitLabel
} from '@src/renderer/src/setup/setup-state'

const item = (
  path: string,
  action: SetupPlanItem['action'],
  kind: SetupPlanItem['kind'] = 'content'
): SetupPlanItem => ({ path, kind, action })
const ready = (rootLocked = false, items: SetupPlanItem[] = []): SetupPlan => ({
  kind: 'ready',
  root: '.scratch',
  rootLocked,
  agentFile: 'AGENTS.md',
  items
})
const done: SetupResult = { kind: 'done', created: ['AGENTS.md'], initPrompt: '' }
const status = (over: Partial<SetupStatus> = {}): SetupStatus => ({
  configured: false,
  hintDismissed: false,
  offered: false,
  ...over
})

describe('Dialog: Plan und Ordner (6793)', () => {
  it('meldet einen Ticket-Ordner außerhalb als Problem und sperrt „Einrichten“', () => {
    const outside: SetupPlan = { kind: 'invalid', problem: 'outside' }
    expect(planProblem(outside)).toBe('outside')
    expect(de.setup.dialog.rootProblem('outside')).toBe('Der Pfad führt aus dem Ordner hinaus.')
    expect(canSubmit({ plan: outside, checking: false, busy: false, result: undefined })).toBe(false)
    expect(planProblem(ready())).toBeUndefined()
  })

  it('erlaubt „Einrichten“ nur mit tauglichem, geprüftem Plan ohne laufenden oder fertigen Lauf', () => {
    const base = { plan: ready(), checking: false, busy: false, result: undefined }
    expect(canSubmit(base)).toBe(true)
    expect(canSubmit({ ...base, plan: undefined })).toBe(false)
    expect(canSubmit({ ...base, plan: { kind: 'configured', newer: false } })).toBe(false)
    expect(canSubmit({ ...base, checking: true })).toBe(false)
    expect(canSubmit({ ...base, busy: true })).toBe(false)
    expect(canSubmit({ ...base, result: done })).toBe(false)
    // Nach einem Fehler geht ein neuer Versuch.
    expect(canSubmit({ ...base, result: requestFailed(new Error('x')) })).toBe(true)
  })

  it('zeigt Ordner mit Schrägstrich und sagt je Aktion, was geschieht', () => {
    expect([item('AGENTS.md', 'create'), item('tickets', 'create', 'folder')].map(shownPath)).toEqual([
      'AGENTS.md',
      'tickets/'
    ])
    expect(de.setup.dialog.action('create')).toBe('wird angelegt')
    expect(de.setup.dialog.action('section')).toBe('bekommt den Minimap-Abschnitt')
    expect(de.setup.dialog.action('skip')).toBe('ist da, bleibt unverändert')
    expect(de.setup.dialog.action('done')).toBe('schon angelegt (früherer Versuch)')
    expect(de.setup.dialog.unchanged(2)).toBe('2 Einträge schon da, ohne Änderung')
  })

  it('schickt den Ticket-Ordner nur mit, wenn er nicht festliegt', () => {
    expect(isRootLocked(ready(true))).toBe(true)
    expect(isRootLocked(ready(false))).toBe(false)
    expect(isRootLocked({ kind: 'invalid', problem: 'invalid' })).toBe(false)
    expect(runInput(true, 'tickets', 'de')).toEqual({ language: 'de' })
    expect(runInput(false, 'tickets', 'en')).toEqual({ root: 'tickets', language: 'en' })
  })
})

describe('Dialog: Sprache der Dateien', () => {
  it('schickt zum Planen die Sprache immer und den Ordner nur, wenn einer gewünscht ist', () => {
    expect(planInput(undefined, 'de')).toEqual({ language: 'de' })
    expect(planInput('tickets', 'en')).toEqual({ root: 'tickets', language: 'en' })
  })
  it('schickt den Haken für den Standard-Skill nur mit, wenn er gesetzt ist (setup-onboarding/07)', () => {
    expect(planInput(undefined, 'de', false)).toEqual({ language: 'de' })
    expect(planInput(undefined, 'de', true)).toEqual({ language: 'de', ticketsSkill: true })
    expect(runInput(true, 'tickets', 'de', true)).toEqual({ language: 'de', ticketsSkill: true })
    expect(runInput(false, 'tickets', 'en', false)).toEqual({ root: 'tickets', language: 'en' })
  })
  it('plant bei neuer Sprache keinen Ordner, der feststeht oder noch leer ist', () => {
    expect(rootToPlan(true, 'tickets')).toBeUndefined()
    expect(rootToPlan(false, '')).toBeUndefined()
    expect(rootToPlan(false, 'tickets')).toBe('tickets')
  })
  it('nimmt eine andere Sprache nur an, solange nicht eingerichtet wird', () => {
    expect(canChooseLanguage('en', 'de', false)).toBe(true)
    expect(canChooseLanguage('de', 'de', false)).toBe(false)
    expect(canChooseLanguage('en', 'de', true)).toBe(false)
  })
})

describe('Dialog: Hinweise', () => {
  it('sagt unter dem Feld: Problem vor Festliegen vor Hinweis', () => {
    expect(rootNote(true, true)).toBe('problem')
    expect(rootNote(false, true)).toBe('locked')
    expect(rootNote(false, false)).toBe('hint')
  })
  it('sagt nach einem Fehler, ob schon etwas angelegt ist', () => {
    expect(createdNote(undefined)).toBe('nothingCreated')
    expect(createdNote({ created: [] })).toBe('nothingCreated')
    expect(createdNote({ created: ['AGENTS.md'] })).toBe('createdBefore')
  })
  it('lässt nach dem Einrichten nur „Schließen“', () => {
    expect(closeOnly(true, undefined)).toBe(true)
    expect(closeOnly(false, { kind: 'configured', newer: false })).toBe(true)
    expect(closeOnly(false, undefined)).toBe(false)
  })
})

describe('Dialog: Ergebnis (6793, 6841, 6879)', () => {
  it('nennt einen eingerichteten Ordner „schon eingerichtet“, einen von neuerer Fassung gesondert', () => {
    expect(configuredNotice({ kind: 'configured', newer: false }, undefined)).toBe('configured')
    expect(configuredNotice({ kind: 'configured', newer: true }, undefined)).toBe('newer')
    expect(configuredNotice(ready(), { kind: 'configured', newer: false })).toBe('configured')
    expect(configuredNotice(ready(), { kind: 'configured', newer: true })).toBe('newer')
    expect(configuredNotice(ready(), done)).toBeUndefined()
    expect(configuredNotice(undefined, undefined)).toBeUndefined()
    expect(de.setup.dialog.configured).toContain('schon eingerichtet')
  })

  it('zählt „done“ und „configured“ als fertig, „failed“ nicht', () => {
    expect(isFinished(done)).toBe(true)
    expect(isFinished({ kind: 'configured', newer: false })).toBe(true)
    expect(isFinished(requestFailed('x'))).toBe(false)
    expect(isFinished(undefined)).toBe(false)
    expect(de.setup.dialog.done(1)).toBe('Eingerichtet. Angelegt oder ergänzt: 1 Eintrag.')
    expect(de.setup.dialog.done(3)).toBe('Eingerichtet. Angelegt oder ergänzt: 3 Einträge.')
  })

  it('meldet eine gescheiterte Anfrage als Fehler ohne Pfad und ohne Angelegtes', () => {
    expect(requestFailed(new Error('Verbindung weg'))).toEqual({
      kind: 'failed',
      path: '',
      reason: 'error',
      message: 'Verbindung weg',
      created: []
    })
    expect(requestFailed('Text')).toMatchObject({ message: 'Text' })
    expect(failureOf(requestFailed('x'))).toBeDefined()
    expect(failureOf(done)).toBeUndefined()
  })

  it('nennt im Fehlertext den Pfad und den Grund; die Liste des Angelegten und „Ein neuer Versuch“ stehen im Katalog', () => {
    expect(de.setup.dialog.failed('docs/agents/issue-tracker.md', 'error', 'ENOTDIR')).toBe(
      'Die Einrichtung ist bei docs/agents/issue-tracker.md gescheitert: ENOTDIR'
    )
    expect(de.setup.dialog.failed('', 'error')).toBe('Die Einrichtung ist gescheitert: unbekannter Fehler')
    // So steht eine gescheiterte Anfrage (requestFailed) im Dialog.
    expect(de.setup.dialog.failed('', 'error', 'Verbindung weg')).toBe(
      'Die Einrichtung ist gescheitert: Verbindung weg'
    )
    expect(de.setup.dialog.failed('AGENTS.md', 'exists')).toContain('Die Datei ist inzwischen entstanden.')
    expect(de.setup.dialog.createdBefore).toBe('Bis dahin angelegt:')
    expect(de.setup.dialog.nothingCreated).toBe('Es wurde nichts angelegt.')
    expect(de.setup.dialog.retry).toContain('Ein neuer Versuch setzt fort')
  })

  it('startet die Einrichtungs-Session nur nach „done“ und mit Haken', () => {
    expect(shouldStartSession(done, true)).toBe(true)
    expect(shouldStartSession(done, false)).toBe(false)
    expect(shouldStartSession({ kind: 'configured', newer: false }, true)).toBe(false)
    expect(shouldStartSession(requestFailed('x'), true)).toBe(false)
    expect(shouldStartSession(undefined, true)).toBe(false)
  })

  it('beschriftet den Knopf: läuft, mit Session, ohne Session', () => {
    expect(submitLabel(true, true)).toBe('running')
    expect(submitLabel(false, true)).toBe('submitAndStart')
    expect(submitLabel(false, false)).toBe('submit')
    expect(de.setup.dialog[submitLabel(false, true)]).toBe('Einrichten und Session starten')
  })
})

describe('Hinweis und Angebot (6793, 6841)', () => {
  it('zeigt den Hinweis nur mit Antwort, solange nicht eingerichtet und nicht ausgeblendet', () => {
    expect(showHint(undefined)).toBe(false)
    expect(showHint(status())).toBe(true)
    expect(showHint(status({ configured: true }))).toBe(false)
    expect(showHint(status({ hintDismissed: true }))).toBe(false)
  })

  it('bietet den Dialog genau einmal an: nicht, wenn eingerichtet, ausgeblendet oder schon angeboten', () => {
    expect(shouldOffer(status())).toBe(true)
    expect(shouldOffer(status({ offered: true }))).toBe(false)
    expect(shouldOffer(status({ configured: true }))).toBe(false)
    expect(shouldOffer(status({ hintDismissed: true }))).toBe(false)
  })

  it('blendet den Hinweis beim Ausblenden sofort aus und lässt den Rest des Stands', () => {
    const next = dismissedStatus(status({ offered: true }))
    expect(next).toEqual({ configured: false, hintDismissed: true, offered: true })
    expect(showHint(next)).toBe(false)
  })
})

describe('planArrival: was ein angekommener Plan ändert (infrastructure/27)', () => {
  it('ein tauglicher Plan bringt seine Liste, den Ordner nur ohne Wunsch oder wenn er feststeht', () => {
    const items = [item('AGENTS.md', 'create')]
    expect(planArrival(ready(false, items), undefined)).toEqual({ items, root: '.scratch' })
    expect(planArrival(ready(false, items), 'tickets')).toEqual({ items })
    expect(planArrival(ready(true, items), 'tickets')).toEqual({ items, root: '.scratch' })
  })

  it('ein anderer Plan ändert nichts', () => {
    expect(planArrival({ kind: 'configured' } as SetupPlan, undefined)).toEqual({})
  })
})

describe('Einrichtungs-Session und Fehlertext (infrastructure/27)', () => {
  it('startet die Session nur mit Haken und ohne gesperrten Anbieter', () => {
    expect(setupSessionStarts(true, 'claude', 'ready', undefined)).toBe(true)
    expect(setupSessionStarts(false, 'claude', 'ready', undefined)).toBe(false)
    expect(setupSessionStarts(true, 'gemini', 'signed-out', undefined)).toBe(false)
    expect(setupSessionStarts(true, 'gemini', undefined, undefined)).toBe(true)
    // Ohne eigenen Stand gilt für Claude Code die Sperre des Starts.
    expect(setupSessionStarts(true, 'claude', undefined, 'claudePending')).toBe(false)
    expect(setupSessionStarts(true, 'gemini', undefined, 'claudeUnavailable')).toBe(true)
  })

  it('übersetzt einen Grund des Datei-Ports oder des Skills, sonst nimmt es den Text des Fehlers; ohne Fehler leer', () => {
    const texts = { dialog: de.setup.dialog, file: de.failures.file, skill: de.workflows.skillDialog.reasons }
    const failed = { path: 'AGENTS.md', reason: 'error' as const }
    expect(setupFailureText({ ...failed, fileReason: 'no-space' }, texts)).toBe(
      de.setup.dialog.failed('AGENTS.md', 'error', de.failures.file.noSpace)
    )
    expect(setupFailureText({ ...failed, skill: 'write-failed' }, texts)).toBe(
      de.setup.dialog.failed('AGENTS.md', 'error', de.workflows.skillDialog.reasons['write-failed'])
    )
    expect(setupFailureText({ ...failed, message: 'kaputt' }, texts)).toBe(
      de.setup.dialog.failed('AGENTS.md', 'error', 'kaputt')
    )
    expect(setupFailureText(undefined, texts)).toBe('')
  })
})
