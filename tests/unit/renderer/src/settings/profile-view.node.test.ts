/**
 * Reine Logik des Blocks „Profile“ im Teil „Aufruf“ (cli-aufrufe/31, aus dem Clickdummy 30): Zeilen je Eintrag, die
 * Zeile mit Shell fest als Zwilling oder einstellbar für sich (Q42), Bedienelement, Modi zur Wahl aus der Abbildung (Q41), Text eines Werts, Zustand als
 * Wort je Zeile und Profil, feste Profile zugeklappt.
 */
import { describe, expect, it } from 'vitest'
import { CLI_CALL_PATHS } from '@src/shared/cli-calls/catalog'
import { CLI_PROVIDERS } from '@src/shared/cli-calls/providers'
import { previewProfiles } from '@src/shared/cli-calls/profile-preview'
import { OLLAMA_TABLE } from '@src/shared/cli-calls/profile-overrides'
import { de } from '@src/shared/i18n/de'
import { cliCallMessages } from '@src/shared/i18n/cli-calls'
import {
  entryLines,
  modeName,
  modesOf,
  profileEditor,
  profileSummary,
  rowState,
  startsOpen,
  valueText
} from '@src/renderer/src/settings/profile-view'

const profileOf = (path: string, id: string, overrides = {}) =>
  previewProfiles(path, overrides).find((item) => item.profile === id)!

describe('Zeilen je Eintrag', () => {
  it('stellt die einstellbare Zeile mit Shell als eigene Zeile unter die ohne, in der Folge der Abbildung (Q42)', () => {
    const lines = entryLines(profileOf('claude.chat', 'approval'))
    expect(lines.map((line) => [line.row.entry, line.row.shell])).toEqual([
      ['tools', false],
      ['disallowed-tools', false],
      ['disallowed-tools', true],
      ['permission-mode', false],
      ['permissions-ask', false],
      ['permissions-ask', true],
      ['permissions-deny', false],
      ['permissions-deny', true]
    ])
    // Q47: `tools` ist fest, die Zeile mit Shell steht als Zwilling an der ohne.
    expect(lines[0]!.shell?.value).toEqual({ value: 'Read,Glob,Grep,AskUserQuestion,Edit,Write,Bash' })
    expect(lines[2]!.twin?.entry).toBe('disallowed-tools')
    expect(lines.slice(1).every((line) => line.shell === undefined)).toBe(true)
  })

  it('stellt bei Codex die Freigaben von Thread und Turn mit Shell als Zwilling dazu (Q43)', () => {
    const lines = entryLines(profileOf('codex.chat', 'read-only'))
    expect(lines.map((line) => [line.row.entry, line.row.shell])).toEqual([
      ['thread-sandbox', false],
      ['thread-approval-policy', false],
      ['turn-approval-policy', false],
      ['turn-sandbox-policy', false]
    ])
    expect(lines[1]!.shell?.value).toEqual({ value: '"untrusted"' })
    expect(lines[2]!.shell?.value).toEqual({ value: '"untrusted"' })
  })
})

describe('Bedienelement', () => {
  it('Schalter bleibt Schalter, Modus ist eine Wahl, Nutzerregeln ein Text, sonst ein Feld', () => {
    const editors = (path: string, id: string) =>
      Object.fromEntries(entryLines(profileOf(path, id)).map(({ row }) => [row.entry, profileEditor(row)]))
    expect(editors('claude.chat', 'full')).toMatchObject({
      tools: 'text',
      'permission-mode': 'mode',
      'allow-dangerously-skip-permissions': 'switch'
    })
    expect(editors('claude.turn', 'full')).toEqual({ 'permission-mode': 'mode', permissions: 'rules' })
    expect(editors('antigravity.terminal', 'workspace')).toEqual({ mode: 'mode' })
  })

  it('die Zeile mit Shell ohne Vorgabe nimmt die Form ihres Zwillings: Feld statt Schalter (Q42)', () => {
    const line = entryLines(profileOf('claude.chat', 'approval')).find(
      ({ row }) => row.entry === 'disallowed-tools' && row.shell
    )!
    expect(line.row.default).toBe('absent')
    expect(profileEditor(line.row, line.twin)).toBe('text')
  })
})

describe('Modi zur Wahl (Q41)', () => {
  it('liest die Modi aus dem Feld der Abbildung des Wegs', () => {
    expect(modesOf('claude.chat', 'default')).toEqual([
      'plan',
      'default',
      'acceptEdits',
      'auto',
      'dontAsk',
      'bypassPermissions'
    ])
    expect(modesOf('claude.terminal', 'manual')).toContain('manual')
    expect(modesOf('claude.terminal', 'manual')).not.toContain('default')
    expect(modesOf('antigravity.terminal', 'auto')).toEqual(['plan', 'accept-edits', 'auto'])
  })

  it('stellt einen gespeicherten Modus, den der Weg nicht nennt, vorn dazu', () => {
    expect(modesOf('antigravity.turn', 'yolo')).toEqual(['yolo', 'plan', 'accept-edits', 'auto'])
    expect(modesOf('claude.sessions', 'plan')).toEqual(['plan'])
  })
})

describe('Werte und Zustände', () => {
  it('zeigt Text und Listen als Text; Schalter und Nutzerregeln haben eigene Wörter', () => {
    expect(valueText({ value: 'plan' })).toBe('plan')
    expect(valueText({ value: ['none', 'required'] })).toBe('none, required')
    expect(valueText('present')).toBeUndefined()
    expect(valueText({ source: 'user-rules' })).toBeUndefined()
  })

  it('nennt je Zeile Vorgabe, geändert, entfernt oder fest', () => {
    const overrides = {
      profiles: { workspace: { 'disallowed-tools': 'absent', 'permission-mode': { value: 'auto' } } }
    }
    const states = Object.fromEntries(
      profileOf('claude.chat', 'workspace', overrides).rows.map((row) => [row.entry, rowState(row)])
    )
    expect(states).toMatchObject({
      'disallowed-tools': 'removed',
      'permission-mode': 'changed',
      'permissions-ask': 'default',
      tools: 'fixed'
    })
    expect(rowState(profileOf('claude.chat', 'read-only').rows[0]!)).toBe('fixed')
  })

  it('zählt je Profil die geänderten Einträge, ein Zwilling zählt nicht doppelt', () => {
    const overrides = {
      profiles: {
        approval: { 'disallowed-tools': { value: 'Bash,Edit' }, 'permissions-ask': { value: '[]' } },
        'approval+shell': { 'disallowed-tools': { value: 'Edit' } }
      }
    }
    expect(profileSummary(profileOf('claude.chat', 'approval', overrides))).toEqual({ state: 'changed', count: 2 })
    expect(profileSummary(profileOf('claude.chat', 'approval'))).toEqual({ state: 'default', count: 0 })
    expect(profileSummary(profileOf('claude.chat', 'read-only'))).toEqual({ state: 'fixed', count: 0 })
  })

  it('feste Profile beginnen zugeklappt, einstellbare offen (Q41)', () => {
    expect(startsOpen(profileOf('claude.chat', 'workspace'))).toBe(true)
    expect(startsOpen(profileOf('claude.chat', 'read-only'))).toBe(false)
    expect(startsOpen(profileOf('claude.background', 'full'))).toBe(false)
    expect(startsOpen(profileOf('codex.chat', 'workspace'))).toBe(false)
    expect(previewProfiles(OLLAMA_TABLE, {}).map(startsOpen)).toEqual([false, false])
  })
})

describe('modeName: Name eines Modus in der Wahl (Q41)', () => {
  const words = { ...de.sessionDialogs.newSession, modes: cliCallMessages.de.cliCalls.view.modes }

  it('nennt die Modi von Claude und von agy mit ihren Namen, eigene Wörter und sonst das Wort selbst', () => {
    expect(modeName(words, 'claude.terminal', 'bypassPermissions')).toBe('Alles erlauben')
    expect(modeName(words, 'antigravity.terminal', 'accept-edits')).toBe('Änderungen annehmen')
    expect(modeName(words, 'claude.background', 'default')).toBe('Nachfragen')
    expect(modeName(words, 'claude.terminal', 'accept-edits')).toBe('accept-edits')
    expect(modeName(words, 'claude.terminal', 'constructor')).toBe('constructor')
  })

  it('nimmt je Anbieter der Tabelle nur dessen Namen (cli-aufrufe/62)', () => {
    const named = Object.keys(CLI_PROVIDERS).map((provider) => {
      const path = CLI_CALL_PATHS.find((item) => item.provider === provider)!.id
      return [provider, modeName(words, path, 'bypassPermissions'), modeName(words, path, 'accept-edits')]
    })
    expect(named).toEqual([
      ['claude', 'Alles erlauben', 'accept-edits'],
      ['codex', 'bypassPermissions', 'accept-edits'],
      ['antigravity', 'bypassPermissions', 'Änderungen annehmen'],
      ['minimap', 'bypassPermissions', 'accept-edits']
    ])
  })
})
