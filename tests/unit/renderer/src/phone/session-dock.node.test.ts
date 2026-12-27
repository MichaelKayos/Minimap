import { describe, expect, it } from 'vitest'
import type { RemoteView } from '@src/shared/remote'
import { canType, dockOf } from '@src/renderer/src/phone/session-dock'

const view = (part: Partial<RemoteView>): RemoteView => ({
  sequence: 1,
  status: 'free',
  turns: [],
  writable: false,
  ...part
})
const request = { requestId: 'q', actionId: 'a', runId: 'r', kind: 'command', subject: 'ls', canApprove: true } as const
const terminal = { lines: [], row: 0, column: 0, interactive: true }

describe('unterer Rand einer Session', () => {
  it('stellt die Entscheidung nur mit dem Recht dazu bereit', () => {
    const waiting = view({ status: 'needs-you', requests: [request] })
    expect(dockOf('native', { ...waiting, control: true })).toBe('decision')
    expect(dockOf('native', { ...waiting, control: false })).toBe('right')
  })

  it('bedient ein Terminal mit dem Recht oder bei freier Eingabe', () => {
    expect(dockOf('terminal', view({ terminal, control: true }))).toBe('terminal')
    expect(dockOf('terminal', view({ terminal, writable: true }))).toBe('terminal')
    expect(dockOf('terminal', view({ terminal, control: false }))).toBe('right')
  })

  it('liest ein fremdes Terminal nur, egal welches Recht das Handy hat', () => {
    expect(dockOf('terminal', view({ status: 'needs-you', control: false }))).toBe('place')
    expect(dockOf('terminal', view({ status: 'running', control: true }))).toBe('place')
  })

  it('liest in einem geschlossenen Projekt nur, auch mit allen Rechten und bei jeder Art', () => {
    const closed: Partial<RemoteView> = { closed: true, control: true, requests: [request], terminal }
    expect(dockOf('native', view({ ...closed, status: 'needs-you' }))).toBe('closed')
    expect(dockOf('native', view({ closed: true, status: 'running' }))).toBe('closed')
    expect(dockOf('terminal', view(closed))).toBe('closed')
  })

  it('schreibt in einen Chat und hält das Feld im Lauf für danach bereit', () => {
    expect(dockOf('native', view({ writable: true }))).toBe('compose')
    expect(dockOf('native', view({ status: 'running' }))).toBe('compose')
    expect(dockOf('native', view({ status: 'free' }))).toBe('place')
  })
})

it('fügt nur eine Zeile ohne Steuerzeichen ein, höchstens 1000 Zeichen', () => {
  expect(canType('git status')).toBe(true)
  expect(canType('')).toBe(false)
  expect(canType('a\nb')).toBe(false)
  expect(canType('a'.repeat(1001))).toBe(false)
})
