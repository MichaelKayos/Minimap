import { describe, expect, it } from 'vitest'
import {
  applyProviderOverrides,
  blocksDirect,
  showsLinkField,
  ticketDefaults,
  ticketSubtitle,
  type DialogPreset,
  type SessionLink
} from '@src/renderer/src/sessions/dialog-preset'
import { NEW_WORKTREE, NO_WORKTREE } from '@src/renderer/src/sessions/worktree-choice'

const withTicket: DialogPreset = {
  name: '',
  prompt: '',
  ticket: {
    path: 'a/03.md',
    label: '#03',
    moveTo: { id: 'doing', title: 'In Arbeit' },
    defaultMove: true,
    alreadyLinked: false,
    phase: { action: 'Umsetzen', explain: '' }
  }
}
const featureLink = { feature: 'f' } as SessionLink

describe('Ticket und Verknüpfung im Dialog „Neue Session“ (infrastructure/27)', () => {
  it('mit Ticket: Phase unter dem Titel, Zielspalte vorgewählt, kein Feld zum Verknüpfen, nicht direkt', () => {
    const { ticket, moveTicket, link } = ticketDefaults({ ...withTicket, link: featureLink })
    expect(ticketSubtitle(ticket)).toContain('#03')
    expect(moveTicket).toBe(true)
    expect(link).toBeUndefined()
    expect(showsLinkField(ticket, [{ sunset: false }])).toBe(false)
    expect(blocksDirect(ticket, NO_WORKTREE, undefined)).toBe(true)
  })

  it('ohne Ticket: verknüpfen nur mit einem offenen Feature, direkt nur ohne Worktree und Verknüpfung', () => {
    const { ticket, moveTicket } = ticketDefaults(undefined)
    expect(ticketSubtitle(ticket)).toBeUndefined()
    expect(moveTicket).toBe(false)
    expect(showsLinkField(ticket, [{ sunset: false }])).toBe(true)
    expect(showsLinkField(ticket, [{ sunset: true }])).toBe(false)
    expect(blocksDirect(ticket, NO_WORKTREE, undefined)).toBe(false)
    expect(blocksDirect(ticket, NEW_WORKTREE, undefined)).toBe(true)
    expect(blocksDirect(ticket, NO_WORKTREE, featureLink)).toBe(true)
  })

  it('aus dem Board eines Features steht die Verknüpfung schon da', () => {
    expect(ticketDefaults({ name: '', prompt: '', link: featureLink }).link).toBe(featureLink)
  })

  it('aus „Neue Session in diesem Epic“ mit Optionen steht das Epic schon da und bleibt bis zum Start (kosten/13)', () => {
    const epicLink: SessionLink = { epic: 'farm' }
    expect(ticketDefaults({ name: '', prompt: '', link: epicLink }).link).toBe(epicLink)
  })
})

describe('Vorgaben des Anbieters über der gemerkten Wahl (cli-aufrufe/31)', () => {
  it('behält ein Profil, das auch agy anbietet, und lässt eines fallen, das es nicht anbietet', () => {
    expect(applyProviderOverrides({ folder: '', profile: 'workspace' }, { providerId: 'gemini' })).toEqual({
      folder: '',
      providerId: 'gemini',
      profile: 'workspace'
    })
    expect(applyProviderOverrides({ folder: '', profile: 'approval' }, { providerId: 'gemini' })).toEqual({
      folder: '',
      providerId: 'gemini'
    })
    expect(applyProviderOverrides({ folder: '', profile: 'approval' }, { providerId: 'claude' })).toMatchObject({
      profile: 'approval'
    })
  })
})
