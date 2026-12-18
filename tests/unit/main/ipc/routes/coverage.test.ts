import { describe, expect, it } from 'vitest'
import { contractEntries } from '@src/shared/contract'
import { app } from '@src/shared/contract/app'
import { allRoutes } from './all-routes'

const handled = contractEntries
  .filter((entry) => entry.kind === 'request' || entry.kind === 'message')
  .map((entry) => entry.channel)

describe('Jeder Eintrag des Vertrags hat genau einen Handler (A9)', () => {
  it('jede Anfrage und jede Nachricht ist genau einmal angemeldet, auch app.answerLeave', () => {
    const { registered } = allRoutes()
    expect(handled.length).toBeGreaterThan(50)
    expect(handled).toContain('app.answer-leave')
    const wrong = handled
      .filter((channel) => registered.get(channel) !== 1)
      .map((channel) => `${channel}: ${registered.get(channel) ?? 0}x`)
    expect(wrong).toEqual([])
  })

  it('nichts ist angemeldet, was der Vertrag nicht kennt; Ereignisse haben keinen Handler, auch leaveRequested', () => {
    const { registered } = allRoutes()
    expect(app.leaveRequested.kind).toBe('event')
    expect(handled).not.toContain(app.leaveRequested.channel)
    expect([...registered.keys()].filter((channel) => !handled.includes(channel))).toEqual([])
  })
})
