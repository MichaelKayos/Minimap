import { describe, expect, it } from 'vitest'
import {
  areaCounts,
  attentionTotal,
  badgeText,
  ribbonBadges,
  sessionsNeedingYou,
  type CountSources
} from '@src/renderer/src/frame/ribbon-counts'
import { session } from '@tests/unit/builders'

const none: CountSources = {
  sessions: [],
  features: 0,
  runs: 0,
  panes: 0,
  prototypes: 0,
  openNotes: 0
}

describe('Zählregel: was dich braucht (app-rahmen/69, Entscheidung 3)', () => {
  it('zählt nicht archivierte Sessions mit Status „braucht dich“, jede ID einmal', () => {
    const sessions = [
      session({ id: 'a', status: 'needs-you' }),
      session({ id: 'a', status: 'needs-you' }),
      session({ id: 'b', status: 'needs-you', archived: true }),
      session({ id: 'c', status: 'running' })
    ]
    expect(sessionsNeedingYou(sessions)).toBe(1)
    expect(sessionsNeedingYou(undefined)).toBe(0)
  })

  it('die Summe in der Titelzeile ist Sessions plus Inbox und gleich der Summe der Zahlen im Ribbon', () => {
    const sources = {
      ...none,
      sessions: [session({ id: 'a', status: 'needs-you' }), session({ id: 'b', status: 'needs-you' })],
      // Die Inbox zählt als Kern-Erweiterung über ihren Bereich (erweiterungen/08).
      plugins: { inbox: { needs: 3 } }
    }
    expect(attentionTotal(sources)).toBe(5)
    const badges = ribbonBadges(sources)
    expect(badges).toEqual({ workspace: 2, inbox: 3 })
    expect(Object.values(badges).reduce((sum, n) => sum + n, 0)).toBe(attentionTotal(sources))
  })

  it('nach einer Antwort in der Inbox und dem Archivieren einer Session sinken Ribbon und Summe gemeinsam', () => {
    const before = { ...none, sessions: [session({ id: 'a', status: 'needs-you' })], plugins: { inbox: { needs: 1 } } }
    const after = {
      ...before,
      sessions: [session({ id: 'a', status: 'needs-you', archived: true })],
      plugins: { inbox: { needs: 0 } }
    }
    expect(attentionTotal(before)).toBe(2)
    expect(attentionTotal(after)).toBe(0)
    expect(ribbonBadges(after)).toEqual({})
  })

  it('nur die Sessions (auf Workspace) und die Inbox tragen eine Zahl, Feature Backlog und Workflows nie', () => {
    const sources = { ...none, features: 4, runs: 2, sessions: [session({ status: 'needs-you' })] }
    expect(ribbonBadges(sources)).toEqual({ workspace: 1 })
    expect(areaCounts(sources).features?.tone).toBeUndefined()
  })

  it('0 zeigt nichts, ab 10 „9+“', () => {
    expect(ribbonBadges(none)).toEqual({})
    expect(badgeText(1)).toBe('1')
    expect(badgeText(9)).toBe('9')
    expect(badgeText(10)).toBe('9+')
    expect(badgeText(42)).toBe('9+')
  })
})

describe('Zählregel: Wort je Bereich im ausgeklappten Ribbon (app-rahmen/69)', () => {
  it('Workspace trägt die Sessions: braucht dich in Amber, sonst läuft in Blau, sonst die Zahl der Felder', () => {
    expect(areaCounts({ ...none, sessions: [session({ status: 'needs-you' })], panes: 1 }).workspace).toEqual({
      text: '1 braucht dich',
      tone: 'needs-you',
      spoken: true
    })
    const running = [session({ id: 'a', status: 'running' }), session({ id: 'b', status: 'running' })]
    expect(areaCounts({ ...none, sessions: running, panes: 3 }).workspace).toEqual({
      text: '2 laufen',
      tone: 'running',
      spoken: true
    })
    expect(areaCounts({ ...none, sessions: [session({ status: 'free' })], panes: 3 }).workspace).toEqual({
      text: '3',
      spoken: false
    })
  })

  it('Feature Backlog neutral „n Features“, ohne Amber', () => {
    expect(areaCounts({ ...none, features: 1 }).features).toEqual({ text: '1 Feature', spoken: true })
    expect(areaCounts({ ...none, features: 3 }).features).toEqual({ text: '3 Features', spoken: true })
  })

  it('Inbox: braucht dich in Amber, sonst neutral „n neu“, sonst nichts', () => {
    expect(areaCounts({ ...none, plugins: { inbox: { needs: 2, word: '5 neu' } } }).inbox).toEqual({
      text: '2 brauchen dich',
      tone: 'needs-you',
      spoken: true
    })
    expect(areaCounts({ ...none, plugins: { inbox: { word: '5 neu' } } }).inbox).toEqual({
      text: '5 neu',
      spoken: true
    })
    expect(areaCounts({ ...none, plugins: { inbox: {} } }).inbox).toBeUndefined()
  })

  it('Workflows: läuft in Blau, sonst nichts', () => {
    expect(areaCounts({ ...none, runs: 1 }).workflows).toEqual({ text: '1 läuft', tone: 'running', spoken: true })
    expect(areaCounts(none).workflows).toBeUndefined()
  })

  it('Workspace ohne laufende Sessions und Worktrees als Zahl, Studio „n offen“ oder die Zahl der Prototypen', () => {
    // Die Worktrees zählen als Kern-Erweiterung über ihren Bereich, als bloße Zahl (erweiterungen/08).
    const counts = areaCounts({ ...none, panes: 3, prototypes: 4, plugins: { worktrees: { count: 2 } } })
    expect(counts.workspace).toEqual({ text: '3', spoken: false })
    expect(counts.worktrees).toEqual({ text: '2', spoken: false })
    expect(counts.studio).toEqual({ text: '4', spoken: false })
    expect(areaCounts({ ...none, prototypes: 4, openNotes: 2 }).studio).toEqual({ text: '2 offen', spoken: true })
  })

  it('ohne geladene Daten und bei 0 steht kein Zähler, Dateien haben nie einen', () => {
    expect(areaCounts({ ...none, sessions: undefined })).toEqual({})
    expect(areaCounts({ ...none, sessions: [session({ status: 'free' })] }).workspace).toBeUndefined()
    expect(areaCounts(none)).toEqual({})
    expect(areaCounts({ ...none, panes: 3 }).explorer).toBeUndefined()
  })
})
