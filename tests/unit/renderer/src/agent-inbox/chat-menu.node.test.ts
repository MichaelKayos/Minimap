import { describe, expect, it } from 'vitest'
import { chatMenu } from '@src/renderer/src/agent-inbox/chat-menu'
import { m } from '@src/renderer/src/composables/use-i18n'

const open = { open: true, incoming: true, muted: false, paused: false, busy: false }

describe('chatMenu: das Menü am Chat (infrastructure/27)', () => {
  it('ein offener Chat: Ungelesen, Stumm, Umbenennen, Pausieren, Ordner, Archivieren', () => {
    expect(chatMenu(open).map(({ action }) => action)).toEqual([
      'unread',
      'toggleMute',
      'rename',
      'togglePaused',
      'reveal',
      'archive'
    ])
  })

  it('ein archivierter Chat: nur Wiederöffnen, Ordner und Löschen', () => {
    expect(chatMenu({ ...open, open: false }).map(({ action }) => action)).toEqual(['reopen', 'reveal', 'remove'])
  })

  it('die Wörter folgen dem Stand: stumm, pausiert', () => {
    const labels = m().inbox
    const quiet = chatMenu({ ...open, muted: true, paused: true })
    expect(quiet.find(({ action }) => action === 'toggleMute')?.label).toBe(labels.questions.unmute)
    expect(quiet.find(({ action }) => action === 'togglePaused')?.label).toBe(labels.delivery.chain.resume)
    const loud = chatMenu(open)
    expect(loud.find(({ action }) => action === 'toggleMute')?.label).toBe(labels.questions.mute)
    expect(loud.find(({ action }) => action === 'togglePaused')?.label).toBe(labels.delivery.chain.pause)
  })

  it('Ungelesen ist ohne eingehende Nachricht gesperrt, Pausieren während einer Änderung', () => {
    const entries = chatMenu({ ...open, incoming: false, busy: true })
    expect(entries.find(({ action }) => action === 'unread')?.disabled).toBe(true)
    expect(entries.find(({ action }) => action === 'togglePaused')?.disabled).toBe(true)
    expect(chatMenu(open).filter(({ disabled }) => disabled)).toEqual([])
  })
})
