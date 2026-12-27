import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import {
  groupOf,
  hasChildren,
  isFolderSection,
  outlineVisible,
  pickLabel,
  sectionFor,
  sectionIds,
  sectionTitle,
  SETTINGS_GROUPS,
  shownGroups
} from '@src/renderer/src/settings/settings-sections'

const de = messagesFor('de').settingsPage
const en = messagesFor('en').settingsPage

describe('Register der Seite Einstellungen (app-rahmen/84, Entscheidungen 3, 13 und 17)', () => {
  it('Gruppen nach Thema in dieser Reihenfolge; Erweiterungen und MCP-Server ohne Unterpunkte nach Workflow', () => {
    expect(Object.keys(SETTINGS_GROUPS)).toEqual([
      'general',
      'documents',
      'environment-file',
      'providers',
      'inbox',
      'interactions',
      'autopilot',
      'workflow',
      'extensions',
      'mcp-server'
    ])
    expect(SETTINGS_GROUPS.providers).toEqual(['providers', 'accounts', 'connections', 'calls', 'ollama'])
    expect(SETTINGS_GROUPS.inbox).toEqual([
      'inbox-messages',
      'inbox-execution',
      'inbox-communication',
      'inbox-connections'
    ])
    expect(SETTINGS_GROUPS.workflow).toEqual(['workflow', 'workflow-templates'])
    expect(hasChildren('extensions')).toBe(false)
    expect(hasChildren('mcp-server')).toBe(false)
    expect(hasChildren('inbox')).toBe(true)
  })

  it('jeder Abschnitt gehört zu genau einer Gruppe', () => {
    expect(sectionIds).toHaveLength(new Set(sectionIds).size)
    expect(groupOf('connections')).toBe('providers')
    expect(groupOf('inbox-communication')).toBe('inbox')
    expect(groupOf('workflow-templates')).toBe('workflow')
    expect(groupOf('mcp-server')).toBe('mcp-server')
  })

  it('der Titel: mit Unterpunkten der Name des Abschnitts, sonst der Name der Gruppe', () => {
    expect(sectionTitle(de, 'providers')).toBe('Vorgaben')
    expect(sectionTitle(de, 'accounts')).toBe('Konten')
    expect(sectionTitle(de, 'connections')).toBe('Verbindungen und Diagnose')
    expect(sectionTitle(de, 'general')).toBe('Allgemein')
    expect(sectionTitle(de, 'mcp-server')).toBe('MCP-Server')
    expect(sectionTitle(en, 'workflow')).toBe('Board')
  })

  it('das Auswahlfeld zeigt „Gruppe › Abschnitt“, ohne Unterpunkte nur die Gruppe', () => {
    expect(pickLabel(de, 'inbox-execution')).toBe('Inbox › Ausführung')
    expect(pickLabel(de, 'documents')).toBe('Dokumente')
    expect(pickLabel(en, 'connections')).toBe('Providers › Connections and diagnosis')
  })

  it('nur dieser Ordner: ENVIRONMENT.md, Inbox, Entscheidungen, Autopilot und Workflow als Ganzes', () => {
    expect(sectionIds.filter(isFolderSection)).toEqual([
      'environment-file',
      'inbox-messages',
      'inbox-execution',
      'inbox-communication',
      'inbox-connections',
      'interactions',
      'autopilot',
      'workflow',
      'workflow-templates'
    ])
  })

  it('alte Gruppen-IDs der Aufrufer öffnen den passenden Abschnitt', () => {
    expect(sectionFor('folder')).toBe('autopilot')
    expect(sectionFor('providers')).toBe('providers')
    expect(sectionFor('mcp-server')).toBe('mcp-server')
    expect(sectionFor('general')).toBe('general')
    expect(sectionFor('documents')).toBe('documents')
    expect(sectionFor('extensions')).toBe('extensions')
    expect(sectionFor('inbox-communication')).toBe('inbox-communication')
  })

  it('die Gruppe Inbox steht nur, solange die Erweiterung Inbox läuft', () => {
    expect(shownGroups(new Set(['inbox']))).toContain('inbox')
    expect(shownGroups(new Set())).toEqual([
      'general',
      'documents',
      'environment-file',
      'providers',
      'autopilot',
      'workflow',
      'extensions',
      'mcp-server'
    ])
  })

  it('die Gliederung ist zu sehen mit ausgeklappter Seitenleiste oder offener Schublade, nie im Fokusmodus', () => {
    const base = { narrow: false, drawerVisible: false, collapsed: false, focusMode: false }
    expect(outlineVisible(base)).toBe(true)
    expect(outlineVisible({ ...base, collapsed: true })).toBe(false)
    expect(outlineVisible({ ...base, narrow: true })).toBe(false)
    expect(outlineVisible({ ...base, narrow: true, drawerVisible: true })).toBe(true)
    expect(outlineVisible({ ...base, focusMode: true })).toBe(false)
  })
})
