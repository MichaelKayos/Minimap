/**
 * Abschnitt *Im Projekt* (mcp-server/08, Q13, Q23, Q29): Zustand je Eintrag als Wort, „Einrichten …“ und
 * „Entfernen …“ öffnen erst den Diff, geschrieben wird nur nach Bestätigung. Abbrechen schreibt nichts; ein
 * abweichender Eintrag wird nur mit „Ersetzen“ ersetzt; nach `file-changed` bleibt der Diff mit dem neuen Stand offen.
 */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import McpProject from '@src/renderer/src/components/mcp-server/McpProject.vue'
import SettingsMcpServer from '@src/renderer/src/components/mcp-server/SettingsMcpServer.vue'
import type {
  ProjectEntries,
  ProjectFileStatus,
  ProjectSetupCommand,
  ProjectSetupResult
} from '@src/shared/mcp/project-setup'
import { lineDiff } from '@src/shared/util/line-diff'

const BEFORE = '{\n  "mcpServers": {}\n}\n'
const AFTER = '{\n  "mcpServers": {\n    "minimap-extensions": {},\n    "minimap-inbox": {}\n  }\n}\n'

function ready(entries: ProjectEntries, exists = true): Extract<ProjectFileStatus, { state: 'ready' }> {
  const configured = Object.values(entries).every((state) => state === 'configured')
  const missing = Object.values(entries).every((state) => state === 'missing')
  return {
    file: '.mcp.json',
    state: 'ready',
    exists,
    version: exists ? 'v1' : 'v0',
    entries,
    setUp: configured ? null : lineDiff(exists ? BEFORE : '', AFTER),
    remove: missing ? null : lineDiff(AFTER, BEFORE)
  }
}

function section(file: ProjectFileStatus, result: ProjectSetupResult = { ok: true }) {
  const apply = vi.fn(async (_command: ProjectSetupCommand) => result)
  const mounted = mountWithApp(McpProject, { attach: true, props: { folder: 'nordlicht', file, apply } })
  return { ...mounted, apply }
}

const states = (wrapper: ReturnType<typeof section>['wrapper']) =>
  wrapper.findAll('.entries li').map((row) => `${row.get('code').text()} ${row.get('.state').text()}`)
const buttons = (wrapper: ReturnType<typeof section>['wrapper']) =>
  wrapper.findAll('.file-head button').map((button) => button.text())

describe('Im Projekt: Zustände (mcp-server/08)', () => {
  it('nicht eingerichtet, ohne Datei: „Datei fehlt“ und nur „Einrichten …“', () => {
    const { wrapper } = section(ready({ extensions: 'missing', inbox: 'missing' }, false))
    expect(states(wrapper)).toEqual(['minimap-extensions nicht eingerichtet', 'minimap-inbox nicht eingerichtet'])
    expect(wrapper.get('.note').text()).toBe('Datei fehlt')
    expect(buttons(wrapper)).toEqual(['Einrichten …'])
  })

  it('eingerichtet: nur „Entfernen …“', () => {
    const { wrapper } = section(ready({ extensions: 'configured', inbox: 'configured' }))
    expect(states(wrapper)).toEqual(['minimap-extensions eingerichtet', 'minimap-inbox eingerichtet'])
    expect(buttons(wrapper)).toEqual(['Entfernen …'])
  })

  it('abweichend: das Wort hervorgehoben, beide Knöpfe', () => {
    const { wrapper } = section(ready({ extensions: 'modified', inbox: 'configured' }))
    expect(states(wrapper)).toEqual(['minimap-extensions abweichend', 'minimap-inbox eingerichtet'])
    expect(wrapper.get('[data-entry-state="modified"] .state').classes()).toContain('modified')
    expect(buttons(wrapper)).toEqual(['Einrichten …', 'Entfernen …'])
  })

  it('ungültige Datei: nur das Wort, keine Knöpfe, keine Einträge', () => {
    const { wrapper } = section({ file: '.mcp.json', state: 'invalid' })
    expect(wrapper.get('.note').text()).toBe('Datei ungültig')
    expect(buttons(wrapper)).toEqual([])
    expect(wrapper.find('.entries').exists()).toBe(false)
  })

  it('Codex: eine ruhige Zeile nennt, dass Codex die Datei nur in vertrauten Projekten liest (10)', () => {
    const codex = section({ ...ready({ extensions: 'missing', inbox: 'missing' }, false), file: '.codex/config.toml' })
    expect(codex.wrapper.get('.file code').text()).toBe('.codex/config.toml')
    expect(codex.wrapper.get('.trust').text()).toBe('Codex liest die Datei nur in vertrauten Projekten.')
    expect(section({ file: '.codex/config.toml', state: 'invalid' }).wrapper.find('.trust').exists()).toBe(true)
    expect(
      section(ready({ extensions: 'missing', inbox: 'missing' }))
        .wrapper.find('.trust')
        .exists()
    ).toBe(false)
  })

  it('Gemini CLI: eine ruhige Zeile nennt, dass Gemini CLI die Datei nur in vertrauten Ordnern liest (11)', () => {
    const gemini = section({
      ...ready({ extensions: 'configured', inbox: 'configured' }),
      file: '.gemini/settings.json'
    })
    expect(gemini.wrapper.get('.trust').text()).toBe('Gemini CLI liest die Datei nur in vertrauten Ordnern.')
  })

  it('ohne offenen Ordner zeigt der Abschnitt nur „Kein Ordner offen“', () => {
    const { wrapper } = mountWithApp(SettingsMcpServer, {
      props: {
        endpoint: { state: 'off' },
        withApp: false,
        port: 47615,
        token: undefined,
        windows: false,
        servers: [],
        folder: undefined,
        project: { reason: 'folder-not-open' },
        applyProject: async () => ({ ok: true as const })
      }
    })
    const project = wrapper.get('[data-section="project"]')
    expect(project.get('h3').text()).toBe('Im Projekt')
    expect(project.get('.settings-empty').text()).toBe('Kein Ordner offen')
    expect(project.find('.project-file').exists()).toBe(false)
  })
})

describe('Im Projekt unter Windows (Entscheidung 2026-12-18)', () => {
  const file = ready({ extensions: 'missing', inbox: 'missing' })
  const group = (windows: boolean, open = true) => {
    const folder = open ? 'nordlicht' : undefined
    return mountWithApp(SettingsMcpServer, {
      props: {
        endpoint: { state: 'off' },
        withApp: false,
        port: 47615,
        token: undefined,
        windows,
        servers: [],
        folder,
        project: folder ? { files: [file, { ...file, file: '.codex/config.toml' }] } : { reason: 'folder-not-open' },
        applyProject: async () => ({ ok: true as const })
      }
    }).wrapper
  }

  it('eine ruhige Zeile für den ganzen Abschnitt: der Agent braucht PWD, mit dem Befehl für PowerShell', () => {
    const project = group(true).get('[data-section="project"]')
    const lines = project.findAll('.windows-pwd')
    expect(lines).toHaveLength(1)
    expect(lines[0]!.text()).toBe(
      'Unter Windows braucht der Agent die Variable PWD. Git Bash setzt sie; in PowerShell vor dem Start: $env:PWD = (Get-Location)'
    )
    expect(lines[0]!.get('code').text()).toBe('$env:PWD = (Get-Location)')
    // Unter den Dateien, nicht zwischen ihnen.
    expect(project.element.lastElementChild?.classList.contains('windows-pwd')).toBe(true)
  })

  it('nicht auf anderen Systemen und nicht ohne offenen Ordner', () => {
    expect(group(false).find('.windows-pwd').exists()).toBe(false)
    expect(group(true, false).find('.windows-pwd').exists()).toBe(false)
  })
})

describe('Im Projekt: Diff vor dem Schreiben', () => {
  it('„Einrichten …“ zeigt den Diff; Abbrechen schreibt nichts', async () => {
    const { wrapper, apply } = section(ready({ extensions: 'missing', inbox: 'missing' }))
    await wrapper.get('.file-head button').trigger('click')
    expect(wrapper.get('#mcp-diff-title').text()).toBe('Einträge in „.mcp.json“ einrichten?')
    expect(wrapper.get('.subtitle').text()).toBe('nordlicht/.mcp.json')
    expect(wrapper.findAll('.mcp-diff-dialog tr.added').length).toBeGreaterThan(0)
    expect(wrapper.get('.mcp-diff-dialog table').classes()).toContain('wrap')
    await wrapper.get('.mcp-diff-dialog .actions .button.quiet').trigger('click')
    expect(wrapper.find('.mcp-diff-dialog').exists()).toBe(false)
    expect(apply).not.toHaveBeenCalled()
  })

  it('fehlt die Datei, heißt der Diff „anlegen“; „Einrichten“ schreibt mit dem gezeigten Stand', async () => {
    const { wrapper, apply } = section(ready({ extensions: 'missing', inbox: 'missing' }, false))
    await wrapper.get('.file-head button').trigger('click')
    expect(wrapper.get('#mcp-diff-title').text()).toBe('„.mcp.json“ anlegen?')
    await wrapper.get('.mcp-diff-dialog .button.primary').trigger('click')
    await flushPromises()
    expect(apply).toHaveBeenCalledWith({ file: '.mcp.json', action: 'set-up', version: 'v0', replace: false })
    expect(wrapper.find('.mcp-diff-dialog').exists()).toBe(false)
  })

  it('abweichend: „Ersetzen“ als gefährliche Aktion; erst sie ersetzt (replace)', async () => {
    const { wrapper, apply } = section(ready({ extensions: 'modified', inbox: 'configured' }))
    await wrapper.get('.file-head button').trigger('click')
    expect(wrapper.get('#mcp-diff-title').text()).toBe('Geänderten Eintrag ersetzen?')
    const replace = wrapper.get('.mcp-diff-dialog .button.danger')
    expect(replace.text()).toBe('Ersetzen')
    await replace.trigger('click')
    await flushPromises()
    expect(apply).toHaveBeenCalledWith({ file: '.mcp.json', action: 'set-up', version: 'v1', replace: true })
  })

  it('„Entfernen …“: Diff, „Entfernen“ als gefährliche Aktion', async () => {
    const { wrapper, apply } = section(ready({ extensions: 'configured', inbox: 'configured' }))
    await wrapper.get('.file-head button').trigger('click')
    expect(wrapper.get('#mcp-diff-title').text()).toBe('Einträge aus „.mcp.json“ entfernen?')
    expect(wrapper.findAll('.mcp-diff-dialog tr.removed').length).toBeGreaterThan(0)
    await wrapper.get('.mcp-diff-dialog .button.danger').trigger('click')
    await flushPromises()
    expect(apply).toHaveBeenCalledWith({ file: '.mcp.json', action: 'remove', version: 'v1', replace: false })
  })

  it('geändert nach dem Diff: der Dialog bleibt offen, nennt es und zeigt den neuen Stand', async () => {
    const { wrapper, apply } = section(ready({ extensions: 'missing', inbox: 'missing' }), { reason: 'file-changed' })
    await wrapper.get('.file-head button').trigger('click')
    // Der Store liest den neuen Stand, bevor `apply` zurückkommt.
    apply.mockImplementationOnce(async () => {
      await wrapper.setProps({
        file: { ...ready({ extensions: 'missing', inbox: 'missing' }), version: 'v2', setUp: lineDiff('{}\n', AFTER) }
      })
      return { reason: 'file-changed' }
    })
    await wrapper.get('.mcp-diff-dialog .button.primary').trigger('click')
    await flushPromises()
    expect(wrapper.get('.mcp-diff-dialog .detail').text()).toBe(
      'Die Datei hat sich geändert. Der Diff zeigt den neuen Stand.'
    )
    expect(wrapper.find('.mcp-diff-dialog tr.removed').text()).toContain('{}')
    await wrapper.get('.mcp-diff-dialog .button.primary').trigger('click')
    await flushPromises()
    expect(apply).toHaveBeenLastCalledWith({ file: '.mcp.json', action: 'set-up', version: 'v2', replace: false })
  })
})
