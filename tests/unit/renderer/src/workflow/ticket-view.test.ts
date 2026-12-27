import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import type { NextStart } from '@src/shared/workflow/board'
import { feature, session } from '../../../builders'
import {
  archiveNeedsConfirmation,
  cardState,
  criteriaProgress,
  criterionChecked,
  detailsKey,
  featureTitle,
  nextSession,
  ticketFileTarget,
  pendingText,
  referenceToAdd,
  restoredCriterion,
  sessionTicket,
  statusComment,
  ticketAccess
} from '@src/renderer/src/workflow/ticket-view'
import { ticket } from '../components/workflow/workflow-fixture'
import { sid, sids } from '@tests/fakes/session-id'

const text = messagesFor('de').workflow
const start = (fields: Partial<NextStart> = {}): NextStart => ({
  phase: 'build',
  canStart: true,
  preferOpen: false,
  ...fields
})

describe('ticketAccess', () => {
  it('ein offenes Ticket lässt sich bearbeiten', () => {
    expect(ticketAccess(ticket('02'), false)).toEqual({
      archived: false,
      readOnly: false,
      reopenable: false,
      reason: undefined
    })
  })

  it('geschlossen: nur lesen, „Wieder öffnen“', () => {
    expect(ticketAccess(ticket('01', { status: 'resolved' }), false)).toEqual({
      archived: false,
      readOnly: true,
      reopenable: true,
      reason: 'closed'
    })
  })

  it('archiviert geht vor eingestellt, eingestellt vor geschlossen; beides ohne „Wieder öffnen“', () => {
    expect(ticketAccess(ticket('04', { status: 'archived' }), true)).toMatchObject({
      archived: true,
      readOnly: true,
      reopenable: false,
      reason: 'archived'
    })
    expect(ticketAccess(ticket('01', { status: 'resolved' }), true)).toMatchObject({
      readOnly: true,
      reopenable: false,
      reason: 'sunset'
    })
    expect(ticketAccess(ticket('02'), true)).toMatchObject({ readOnly: true, reason: 'sunset' })
  })
})

describe('archiveNeedsConfirmation', () => {
  it('fragt nur bei offenen Tickets', () => {
    expect(archiveNeedsConfirmation(ticket('02'))).toBe(true)
    expect(archiveNeedsConfirmation(ticket('02', { status: 'needs-info' }))).toBe(true)
    expect(archiveNeedsConfirmation(ticket('01', { status: 'resolved' }))).toBe(false)
    expect(archiveNeedsConfirmation(ticket('05', { status: 'wontfix' }))).toBe(false)
  })
})

describe('statusComment', () => {
  it('nimmt das Wort vorn weg, auch in Backticks und mit Strich oder Doppelpunkt', () => {
    expect(statusComment('ready-for-agent — mit Kommentar')).toBe('mit Kommentar')
    expect(statusComment('`needs-info`: Rückfrage offen')).toBe('Rückfrage offen')
    expect(statusComment('**resolved** - erledigt')).toBe('erledigt')
    expect(statusComment('ready-for-agent')).toBe('')
    expect(statusComment('')).toBe('')
  })
})

describe('criteriaProgress und criterionChecked', () => {
  it('zählt und rundet den Anteil', () => {
    expect(criteriaProgress([])).toEqual({ checked: 0, percent: 0 })
    expect(
      criteriaProgress([
        { label: 'a', checked: true },
        { label: 'b', checked: false },
        { label: 'c', checked: false }
      ])
    ).toEqual({ checked: 1, percent: 33 })
    expect(criteriaProgress([{ label: 'a', checked: true }])).toEqual({ checked: 1, percent: 100 })
  })

  it('liest den Haken an Stelle und Text; ein verschobenes Kriterium zählt nicht', () => {
    const one = ticket('02', {
      criteria: [
        { label: 'a', checked: true },
        { label: 'b', checked: false }
      ]
    })
    expect(criterionChecked(one, 0, 'a')).toBe(true)
    expect(criterionChecked(one, 1, 'b')).toBe(false)
    expect(criterionChecked(one, 1, 'a')).toBe(false)
    expect(criterionChecked(undefined, 0, 'a')).toBe(false)
  })

  it('findet das wieder angefügte Kriterium als letztes mit seinem Text, sonst -1', () => {
    const one = ticket('02', {
      criteria: [
        { label: 'a', checked: false },
        { label: 'b', checked: false },
        { label: 'a', checked: false }
      ]
    })
    expect(restoredCriterion([one], one.path, 'a')).toBe(2)
    expect(restoredCriterion([one], one.path, 'c')).toBe(-1)
    expect(restoredCriterion([one], 'anderes.md', 'a')).toBe(-1)
  })
})

describe('nextSession', () => {
  it('findet die genannte Session, sonst nichts', () => {
    const running = session({ id: 's1', status: 'running' })
    expect(nextSession(start({ session: { id: sid('s1'), status: 'running' } }), [running])).toBe(running)
    expect(nextSession(start({ session: { id: sid('s2'), status: 'running' } }), [running])).toBeUndefined()
    expect(nextSession(start(), [running])).toBeUndefined()
    expect(nextSession(undefined, undefined)).toBeUndefined()
  })
})

describe('detailsKey', () => {
  const press = (key: string, fields: Partial<KeyboardEvent> = {}) => ({
    key,
    defaultPrevented: false,
    shiftKey: false,
    altKey: false,
    ...fields
  })
  const free = { modifier: true, covered: false, canPrimary: true }

  it('Esc schließt, auch ohne Modifikator', () => {
    expect(detailsKey(press('Escape'), { ...free, modifier: false })).toBe('close')
  })

  it('Strg/Cmd+Enter startet, wenn der Hauptknopf etwas tut', () => {
    expect(detailsKey(press('Enter'), free)).toBe('primary')
    expect(detailsKey(press('Enter'), { ...free, canPrimary: false })).toBeUndefined()
    expect(detailsKey(press('Enter'), { ...free, modifier: false })).toBeUndefined()
  })

  it('Strg/Cmd+1 und 2 tun nichts mehr: es gibt nur noch eine Ansicht', () => {
    expect(detailsKey(press('1'), free)).toBeUndefined()
    expect(detailsKey(press('2'), free)).toBeUndefined()
  })

  it('nichts unter einem Dialog oder der Dateisuche, nichts schon Behandeltes', () => {
    expect(detailsKey(press('Escape'), { ...free, covered: true })).toBeUndefined()
    expect(detailsKey(press('Escape', { defaultPrevented: true }), free)).toBeUndefined()
  })
})

describe('pendingText', () => {
  it('Konflikt und Schreibfehler in Worten', () => {
    expect(pendingText(undefined, text)).toBe('')
    const change = { path: 'x', change: { kind: 'resolve' as const }, description: 'Ticket schließen' }
    expect(pendingText({ ...change, reason: 'changed' }, text)).toBe(text.pending.conflict('Ticket schließen'))
    expect(pendingText({ ...change, reason: 'failed', message: 'EACCES' }, text)).toBe(
      text.pending.failed('Ticket schließen', text.ticket.writeFailed('EACCES'))
    )
    expect(pendingText({ ...change, reason: 'failed', message: 'EACCES' }, text)).toContain('Speichern gescheitert')
  })
})

describe('cardState', () => {
  const running = session({ id: 's1', status: 'running', location: 'grid' as never })
  const base = { next: start(), session: undefined, blocked: false }

  it('erledigt geht vor allem und bietet nichts an', () => {
    const closed = cardState(ticket('01', { status: 'resolved' }), {
      ...base,
      session: running,
      next: start({ preferOpen: true })
    })
    expect(closed).toMatchObject({ word: 'closed', preferOpen: false, showSession: false })
    expect(cardState(ticket('04', { status: 'archived' }), base).word).toBe('archived')
  })

  it('eine Session, die dich braucht, steht vor Blockern; eine andere dahinter', () => {
    expect(
      cardState(ticket('02'), { ...base, session: running, next: start({ preferOpen: true }), blocked: true })
    ).toMatchObject({ word: 'session', preferOpen: true, showSession: true, canStart: false })
    expect(cardState(ticket('02'), { ...base, session: running, blocked: true })).toMatchObject({
      word: 'blocked',
      showSession: true,
      canStart: true
    })
    expect(cardState(ticket('02'), { ...base, session: running }).word).toBe('session')
  })

  it('sonst das Statuswort, ohne Status „kein Status“', () => {
    expect(cardState(ticket('02'), base).word).toBe('status')
    expect(cardState(ticket('02', { status: '' }), base).word).toBe('none')
  })

  it('Akzent nur für den Bau eines bereiten Tickets', () => {
    expect(cardState(ticket('02'), base).accent).toBe(true)
    expect(cardState(ticket('02', { status: 'needs-triage' }), base).accent).toBe(false)
    expect(cardState(ticket('02'), { ...base, next: start({ phase: 'triage' }) }).accent).toBe(false)
    expect(cardState(ticket('02'), { ...base, next: undefined })).toMatchObject({ accent: false, canStart: false })
  })
})

describe('referenceToAdd', () => {
  it('nimmt relative Pfade, auch mit ./ und Backslashes', () => {
    expect(referenceToAdd('README.md', [])).toEqual({ add: 'README.md' })
    expect(referenceToAdd('./docs\\fehlt.md', [])).toEqual({ add: 'docs/fehlt.md' })
  })

  it('kennt schon Verknüpftes', () => {
    expect(referenceToAdd('README.md', ['README.md'])).toEqual({ already: 'README.md' })
  })

  it('lehnt Pfade außerhalb ab', () => {
    expect(referenceToAdd('../draussen.md', [])).toEqual({ problem: 'outside' })
    expect(referenceToAdd('/etc/passwd', [])).toEqual({ problem: 'outside' })
    expect(referenceToAdd('C:\\Windows', [])).toEqual({ problem: 'outside' })
    expect(referenceToAdd('', [])).toEqual({ problem: 'outside' })
  })
})

describe('sessionTicket', () => {
  const alpha = feature()
  const linked = ticket('02', { sessions: sids('s1') })

  it('ohne Session nichts', () => {
    expect(sessionTicket(undefined, [linked], [alpha], [])).toBeUndefined()
  })

  it('verknüpft: das Ticket', () => {
    expect(sessionTicket(sid('s1'), [linked], [alpha], [{ sessionId: sid('s1'), path: 'x' }])).toEqual({
      kind: 'linked',
      ticket: linked
    })
  })

  it('gescheitert: Feature und Nummer, oder der Pfad, wenn das Ticket fehlt', () => {
    const open = ticket('04')
    expect(sessionTicket(sid('s2'), [open], [alpha], [{ sessionId: sid('s2'), path: open.path }])).toEqual({
      kind: 'failed',
      label: 'Alpha #04'
    })
    expect(sessionTicket(sid('s2'), [], [alpha], [{ sessionId: sid('s2'), path: 'weg.md' }])).toEqual({
      kind: 'failed',
      label: 'weg.md'
    })
  })

  it('bietet Verknüpfen an, sobald es ein laufendes Feature gibt, auch ohne offenes Ticket (sessions/54)', () => {
    expect(sessionTicket(sid('s3'), [ticket('02')], [alpha], [])).toEqual({ kind: 'offer' })
    expect(sessionTicket(sid('s3'), [ticket('02')], [feature({ sunset: true })], [])).toBeUndefined()
    expect(sessionTicket(sid('s3'), [ticket('01', { status: 'resolved' })], [alpha], [])).toEqual({ kind: 'offer' })
    expect(sessionTicket(sid('s3'), [], [], [])).toBeUndefined()
  })

  it('am Feature selbst: das Feature; ein Ticket geht vor (sessions/54)', () => {
    const owner = feature({ sessions: ['s4'] })
    expect(sessionTicket(sid('s4'), [], [owner], [])).toEqual({ kind: 'feature', feature: owner })
    const both = ticket('05', { sessions: sids('s4') })
    expect(sessionTicket(sid('s4'), [both], [owner], [])).toEqual({ kind: 'linked', ticket: both })
  })

  it('gescheitert am Feature: sein Name, oder der Ordner, wenn es fehlt (sessions/54)', () => {
    const link = { sessionId: sid('s5'), path: alpha.path, feature: true as const }
    expect(sessionTicket(sid('s5'), [], [alpha], [link])).toEqual({ kind: 'failed', label: 'Alpha' })
    expect(sessionTicket(sid('s5'), [], [], [link])).toEqual({ kind: 'failed', label: alpha.path })
  })

  it('nennt ein unbekanntes Feature bei seiner ID', () => {
    expect(featureTitle([alpha], 'beta')).toBe('beta')
    expect(featureTitle([alpha], 'alpha')).toBe('Alpha')
  })
})

describe('ticketFileTarget (worktree-management/23)', () => {
  const path = '.scratch/alpha/issues/02-t.md'

  it('zeigt die Datei im Hauptordner', () => {
    expect(ticketFileTarget({ path })).toEqual({ kind: 'file', path })
  })

  it('zeigt die Fassung aus einem Worktree als Kopie mit dem Worktree', () => {
    expect(ticketFileTarget({ path, worktree: '/repo.worktrees/alpha' })).toEqual({
      kind: 'ticketCopy',
      path,
      worktree: '/repo.worktrees/alpha'
    })
  })
})
