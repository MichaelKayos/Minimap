import { describe, expect, it } from 'vitest'
import { de } from '../../shared/i18n/de'
import type { SetupPlan, SetupPlanItem, SetupResult, SetupStatus } from '../../shared/setup/model'
import {
  canSubmit,
  configuredNotice,
  dismissedStatus,
  failureOf,
  groupItems,
  isFinished,
  isRootLocked,
  planProblem,
  requestFailed,
  runInput,
  shouldOffer,
  shouldStartSession,
  shownPath,
  showHint,
  submitLabel
} from './setup-state'

const item = (path: string, action: SetupPlanItem['action'], kind: SetupPlanItem['kind'] = 'content'): SetupPlanItem => ({ path, kind, action })
const ready = (rootLocked = false, items: SetupPlanItem[] = []): SetupPlan => ({ kind: 'ready', root: '.scratch', rootLocked, agentFile: 'AGENTS.md', items })
const done: SetupResult = { kind: 'done', created: ['AGENTS.md'], initPrompt: '' }
const status = (over: Partial<SetupStatus> = {}): SetupStatus => ({ configured: false, hintDismissed: false, offered: false, ...over })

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

  it('setzt „wird angelegt“ nach oben und „schon da“ darunter, mit Ordnern und Schrägstrich', () => {
    const items = [item('AGENTS.md', 'create'), item('CLAUDE.md', 'section'), item('GLOSSARY.md', 'skip'), item('docs/adr/README.md', 'done'), item('tickets', 'create', 'folder')]
    const { changing, unchanged } = groupItems(items)
    expect(changing.map(({ path }) => path)).toEqual(['AGENTS.md', 'CLAUDE.md', 'tickets'])
    expect(unchanged.map(({ path }) => path)).toEqual(['GLOSSARY.md', 'docs/adr/README.md'])
    expect(changing.map(shownPath)).toEqual(['AGENTS.md', 'CLAUDE.md', 'tickets/'])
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
    expect(runInput(true, 'tickets')).toEqual({})
    expect(runInput(false, 'tickets')).toEqual({ root: 'tickets' })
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
    expect(requestFailed(new Error('Verbindung weg'))).toEqual({ kind: 'failed', path: '', reason: 'error', message: 'Verbindung weg', created: [] })
    expect(requestFailed('Text')).toMatchObject({ message: 'Text' })
    expect(failureOf(requestFailed('x'))).toBeDefined()
    expect(failureOf(done)).toBeUndefined()
  })

  it('nennt im Fehlertext den Pfad und den Grund; die Liste des Angelegten und „Ein neuer Versuch“ stehen im Katalog', () => {
    expect(de.setup.dialog.failed('docs/agents/issue-tracker.md', 'error', 'ENOTDIR')).toBe('Die Einrichtung ist bei docs/agents/issue-tracker.md gescheitert: ENOTDIR')
    expect(de.setup.dialog.failed('', 'error')).toBe('Die Einrichtung ist gescheitert: unbekannter Fehler')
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
