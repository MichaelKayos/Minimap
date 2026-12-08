import { describe, expect, it } from 'vitest'
import { messagesFor } from '../../../../../../src/shared/i18n'
import type { NextStart } from '../../../../../../src/shared/workflow/board'
import { feature, session } from '../../../../builders'
import {
  archiveNeedsConfirmation,
  cardState,
  criteriaProgress,
  criterionChecked,
  detailsKey,
  featureTitle,
  footerHint,
  nextSession,
  pendingText,
  referenceToAdd,
  sessionTicket,
  statusComment,
  ticketAccess
} from '../../../../../../src/renderer/src/components/workflow/ticket-view'
import { ticket } from '../../../../../../src/renderer/src/components/workflow/workflow-fixture'

const text = messagesFor('de').workflow
const start = (fields: Partial<NextStart> = {}): NextStart => ({ phase: 'build', canStart: true, preferOpen: false, ...fields })

describe('ticketAccess', () => {
  it('ein offenes Ticket lässt sich bearbeiten', () => {
    expect(ticketAccess(ticket('02'), false)).toEqual({ archived: false, readOnly: false, reopenable: false, reason: undefined })
  })

  it('geschlossen: nur lesen, „Wieder öffnen“', () => {
    expect(ticketAccess(ticket('01', { status: 'resolved' }), false)).toEqual({ archived: false, readOnly: true, reopenable: true, reason: 'closed' })
  })

  it('archiviert geht vor eingestellt, eingestellt vor geschlossen; beides ohne „Wieder öffnen“', () => {
    expect(ticketAccess(ticket('04', { status: 'archived' }), true)).toMatchObject({ archived: true, readOnly: true, reopenable: false, reason: 'archived' })
    expect(ticketAccess(ticket('01', { status: 'resolved' }), true)).toMatchObject({ readOnly: true, reopenable: false, reason: 'sunset' })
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
    expect(criteriaProgress([{ label: 'a', checked: true }, { label: 'b', checked: false }, { label: 'c', checked: false }])).toEqual({ checked: 1, percent: 33 })
    expect(criteriaProgress([{ label: 'a', checked: true }])).toEqual({ checked: 1, percent: 100 })
  })

  it('liest den Haken an Stelle und Text; ein verschobenes Kriterium zählt nicht', () => {
    const one = ticket('02', { criteria: [{ label: 'a', checked: true }, { label: 'b', checked: false }] })
    expect(criterionChecked(one, 0, 'a')).toBe(true)
    expect(criterionChecked(one, 1, 'b')).toBe(false)
    expect(criterionChecked(one, 1, 'a')).toBe(false)
    expect(criterionChecked(undefined, 0, 'a')).toBe(false)
  })
})

describe('nextSession', () => {
  it('findet die genannte Session, sonst nichts', () => {
    const running = session({ id: 's1', status: 'running' })
    expect(nextSession(start({ session: { id: 's1', status: 'running' } }), [running])).toBe(running)
    expect(nextSession(start({ session: { id: 's2', status: 'running' } }), [running])).toBeUndefined()
    expect(nextSession(start(), [running])).toBeUndefined()
    expect(nextSession(undefined, undefined)).toBeUndefined()
  })
})

describe('footerHint', () => {
  const done = ticket('02', { criteria: [{ label: 'a', checked: true }] })
  const facts = { reopenable: false, resolvedFromWord: '', next: start(), openFirst: undefined, tickets: [done], target: undefined }

  it('geschlossen: „Wieder öffnen“ mit dem Status davor', () => {
    expect(footerHint(done, { ...facts, reopenable: true, resolvedFromWord: 'bereit' }, text)).toBe(text.reopen.hint('bereit'))
  })

  it('ohne nächsten Schritt nichts', () => {
    expect(footerHint(done, { ...facts, next: undefined }, text)).toBe('')
  })

  it('eine Session, die dich braucht: Öffnen', () => {
    const waiting = session({ id: 's1', status: 'needs-you' })
    expect(footerHint(done, { ...facts, openFirst: waiting }, text)).toBe(text.ticketDetails.openHint['needs-you'])
  })

  it('kein Start: der Grund, sonst nichts', () => {
    expect(footerHint(done, { ...facts, next: start({ canStart: false, reason: 'sunset' }) }, text)).toBe(text.startRefusal.sunset)
    expect(footerHint(done, { ...facts, next: start({ canStart: false }) }, text)).toBe('')
  })

  it('alle Kriterien geprüft: Schließen, sonst wohin der Start schiebt', () => {
    expect(footerHint(done, facts, text)).toBe(text.ticketDetails.closeHint)
    const open = ticket('02', { criteria: [{ label: 'a', checked: false }] })
    expect(footerHint(open, { ...facts, tickets: [open], target: 'Nachprüfen' }, text)).toBe(text.ticketDetails.startHint('Nachprüfen'))
    expect(footerHint(open, { ...facts, tickets: [open] }, text)).toBe(text.ticketDetails.startHint(undefined))
  })
})

describe('detailsKey', () => {
  const press = (key: string, fields: Partial<KeyboardEvent> = {}) => ({ key, defaultPrevented: false, shiftKey: false, altKey: false, ...fields })
  const free = { modifier: true, covered: false, canPrimary: true }

  it('Esc schließt, auch ohne Modifikator', () => {
    expect(detailsKey(press('Escape'), { ...free, modifier: false })).toBe('close')
  })

  it('Strg/Cmd+Enter startet, wenn der Hauptknopf etwas tut', () => {
    expect(detailsKey(press('Enter'), free)).toBe('primary')
    expect(detailsKey(press('Enter'), { ...free, canPrimary: false })).toBeUndefined()
    expect(detailsKey(press('Enter'), { ...free, modifier: false })).toBeUndefined()
  })

  it('Strg/Cmd+1 und 2 wechseln die Ansicht, nicht mit Umschalt oder Alt', () => {
    expect(detailsKey(press('1'), free)).toBe('overview')
    expect(detailsKey(press('2'), free)).toBe('markdown')
    expect(detailsKey(press('2', { shiftKey: true }), free)).toBeUndefined()
    expect(detailsKey(press('2', { altKey: true }), free)).toBeUndefined()
    expect(detailsKey(press('3'), free)).toBeUndefined()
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
    expect(pendingText({ ...change, reason: 'failed', message: 'EACCES' }, text)).toBe(text.pending.failed('Ticket schließen', text.ticket.writeFailed('EACCES')))
    expect(pendingText({ ...change, reason: 'failed', message: 'EACCES' }, text)).toContain('Speichern gescheitert')
  })
})

describe('cardState', () => {
  const running = session({ id: 's1', status: 'running', location: 'grid' as never })
  const base = { next: start(), session: undefined, starting: false, blocked: false }

  it('erledigt geht vor allem und bietet nichts an', () => {
    const closed = cardState(ticket('01', { status: 'resolved' }), { ...base, session: running, next: start({ preferOpen: true }) })
    expect(closed).toMatchObject({ word: 'closed', preferOpen: false, showSession: false })
    expect(cardState(ticket('04', { status: 'archived' }), base).word).toBe('archived')
  })

  it('startet gerade: kein zweiter Start', () => {
    expect(cardState(ticket('02'), { ...base, starting: true })).toMatchObject({ word: 'starting', canStart: false })
    // Mit verknüpfter Session gilt der Start als fertig.
    expect(cardState(ticket('02'), { ...base, starting: true, session: running }).word).toBe('session')
  })

  it('eine Session, die dich braucht, steht vor Blockern; eine andere dahinter', () => {
    expect(cardState(ticket('02'), { ...base, session: running, next: start({ preferOpen: true }), blocked: true }))
      .toMatchObject({ word: 'session', preferOpen: true, showSession: true, canStart: false })
    expect(cardState(ticket('02'), { ...base, session: running, blocked: true })).toMatchObject({ word: 'blocked', showSession: true, canStart: true })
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
  const linked = ticket('02', { sessions: ['s1'] })

  it('ohne Session nichts', () => {
    expect(sessionTicket(undefined, [linked], [alpha], [])).toBeUndefined()
  })

  it('verknüpft: das Ticket', () => {
    expect(sessionTicket('s1', [linked], [alpha], [{ sessionId: 's1', path: 'x' }])).toEqual({ kind: 'linked', ticket: linked })
  })

  it('gescheitert: Feature und Nummer, oder der Pfad, wenn das Ticket fehlt', () => {
    const open = ticket('04')
    expect(sessionTicket('s2', [open], [alpha], [{ sessionId: 's2', path: open.path }])).toEqual({ kind: 'failed', label: 'Alpha #04' })
    expect(sessionTicket('s2', [], [alpha], [{ sessionId: 's2', path: 'weg.md' }])).toEqual({ kind: 'failed', label: 'weg.md' })
  })

  it('bietet Verknüpfen nur mit offenem Ticket in laufendem Feature an', () => {
    expect(sessionTicket('s3', [ticket('02')], [alpha], [])).toEqual({ kind: 'offer' })
    expect(sessionTicket('s3', [ticket('02')], [feature({ sunset: true })], [])).toBeUndefined()
    expect(sessionTicket('s3', [ticket('01', { status: 'resolved' })], [alpha], [])).toBeUndefined()
  })

  it('nennt ein unbekanntes Feature bei seiner ID', () => {
    expect(featureTitle([alpha], 'beta')).toBe('beta')
    expect(featureTitle([alpha], 'alpha')).toBe('Alpha')
  })
})
