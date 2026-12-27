import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { readOutput } from '@src/main/adapters/claude-native/output'
import { unattendedModes } from '@src/main/adapters/claude-native/protocol'
import { capabilities, claudeInput } from '@src/main/adapters/claude-native/request'
import { nativeCapabilities, nativeStart, permittedNativeProfiles } from '@src/shared/sessions/native-provider'
import { nativeSessionId, type NativeProfile } from '@src/shared/sessions/native-values'
import { help } from './test-protocol'
import { printArgs } from '@tests/fakes/print-args'

// Ausschnitt aus `claude --help` 2.1.347, mit dem Zeilenumbruch der CLI.
const modeHelp = `${help}
  --allow-dangerously-skip-permissions  Enable bypassing all permission checks
  --permission-mode <mode>              Permission mode to use for the session
                                        (choices: "acceptEdits", "auto",
                                        "bypassPermissions", "manual",
                                        "dontAsk", "plan")`

const session_id = v.parse(nativeSessionId, '6b7cf1a2-5b0e-4d5e-9f3c-0c0c7e1f2a11')
const config = { cwd: '/projekt', model: 'default', effort: null, profile: 'read-only' }
const start = (profile: NativeProfile) =>
  v.parse(nativeStart, {
    sessionId: session_id,
    runId: 'lauf',
    config: { ...config, profile },
    prompt: 'Los',
    references: []
  })
function flag(args: string[], key: string) {
  const index = args.indexOf(key)
  return index === -1 ? undefined : args[index + 1]
}
const init = (tools: string[], permissionMode?: string) => ({
  type: 'system',
  subtype: 'init',
  session_id,
  tools: ['Read', 'Grep', 'Glob', 'AskUserQuestion', ...tools],
  apiKeySource: 'none',
  mcp_servers: [],
  ...(permissionMode && { permissionMode })
})
function bind(profile: NativeProfile, data: object) {
  const initialized = vi.fn()
  const stop = vi.fn()
  const output = readOutput(session_id, vi.fn(), stop, { profile, initialized, control: vi.fn(), activity: vi.fn() })
  output.read(JSON.stringify(data) + '\n')
  return { initialized, stop }
}

describe('Erkennung der Modi aus --help', () => {
  it('belegt Arbeitsordner und Ohne Rückfragen nur mit Modus und Freigabeoption', () => {
    expect(unattendedModes(modeHelp)).toEqual({ workspace: true, bypass: true })
    expect(unattendedModes(modeHelp.replace('--allow-dangerously-skip-permissions', ''))).toEqual({
      workspace: true,
      bypass: false
    })
    expect(unattendedModes(modeHelp.replace('"acceptEdits", ', ''))).toEqual({ workspace: false, bypass: true })
  })

  it('nimmt ohne Auswahlliste keinen Modus an', () => {
    expect(unattendedModes(help)).toEqual({ workspace: false, bypass: false })
    expect(unattendedModes('--permission-mode <mode> bypassPermissions acceptEdits')).toEqual({
      workspace: false,
      bypass: false
    })
  })

  it('bietet die Profile nur mit Freigabeprotokoll und erkanntem Modus an', () => {
    const all = { workspace: true, bypass: true }
    const offered = (approval: boolean, modes = all) =>
      permittedNativeProfiles(v.parse(nativeCapabilities, capabilities(false, '2.1.347', approval, modes)))
    expect(offered(true)).toEqual(['read-only', 'approval', 'workspace', 'full'])
    expect(offered(true, { workspace: true, bypass: false })).toEqual(['read-only', 'approval', 'workspace'])
    expect(offered(false)).toEqual(['read-only'])
    expect(offered(true, { workspace: false, bypass: false })).toEqual(['read-only', 'approval'])
  })
})

describe('Aufruf je Profil', () => {
  it('Arbeitsordner: Dateien ohne Rückfrage, Shell gesperrt, Ordnergrenzen bleiben', () => {
    const args = printArgs(start('workspace'), false)
    expect(flag(args, '--permission-mode')).toBe('acceptEdits')
    expect(flag(args, '--tools')?.split(',')).toEqual(['Read', 'Glob', 'Grep', 'AskUserQuestion', 'Edit', 'Write'])
    expect(flag(args, '--disallowedTools')).toBe('Bash')
    expect(args).not.toContain('--allow-dangerously-skip-permissions')
    expect(args).toContain('--restricted')
    expect(JSON.parse(flag(args, '--settings')!).permissions).toEqual({
      blockReadsOutsideWorkingDirectories: true,
      blockWritesOutsideWorkingDirectories: true,
      ask: [],
      allow: ['Edit', 'Write'],
      deny: ['Bash']
    })
  })

  it('Ohne Rückfragen: alle Werkzeuge, ausdrückliche Freigabe der CLI, ohne --restricted (von der CLI abgelehnt)', () => {
    const args = printArgs(start('full'), false)
    expect(flag(args, '--permission-mode')).toBe('bypassPermissions')
    expect(args).toContain('--allow-dangerously-skip-permissions')
    expect(flag(args, '--tools')?.split(',')).toContain('Bash')
    expect(args).not.toContain('--disallowedTools')
    expect(args).not.toContain('--restricted')
    expect(args).toEqual(expect.arrayContaining(['--setting-sources', '--strict-mcp-config']))
    expect(JSON.parse(flag(args, '--settings')!).permissions).toMatchObject({
      blockReadsOutsideWorkingDirectories: true,
      blockWritesOutsideWorkingDirectories: true,
      deny: []
    })
  })

  it('nimmt beide Profile an, die Shell-Wahl aber nur bei Einzelfreigabe', () => {
    expect(claudeInput(start('workspace'))).toBeDefined()
    expect(claudeInput(start('full'))).toBeDefined()
  })
})

describe('Prüfung des gemeldeten Modus beim init', () => {
  it.each([
    ['workspace', ['Edit', 'Write'], 'acceptEdits'],
    ['full', ['Edit', 'Write', 'Bash'], 'bypassPermissions'],
    ['approval', ['Edit', 'Write'], 'default'],
    ['read-only', [], undefined]
  ] as const)('bindet %s nur mit dem passenden Modus', (profile, tools, mode) => {
    expect(bind(profile, init([...tools], mode)).initialized).toHaveBeenCalledOnce()
  })

  it.each([
    ['approval', ['Edit', 'Write'], 'bypassPermissions'],
    ['approval', ['Edit', 'Write'], 'acceptEdits'],
    ['read-only', [], 'bypassPermissions'],
    ['workspace', ['Edit', 'Write'], 'default'],
    ['workspace', ['Edit', 'Write'], undefined],
    ['full', ['Edit', 'Write', 'Bash'], 'acceptEdits'],
    ['workspace', ['Edit', 'Write', 'Bash'], 'acceptEdits']
  ] as const)('lehnt %s mit Werkzeugen %j und Modus %s ab', (profile, tools, mode) => {
    const { initialized, stop } = bind(profile, init([...tools], mode))
    expect(initialized).not.toHaveBeenCalled()
    expect(stop).toHaveBeenCalled()
  })
})
