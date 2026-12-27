import { describe, expect, it } from 'vitest'
import {
  announcedCopy,
  attachIdFrom,
  backgroundedAttachId,
  backgroundFailure,
  isAgentList,
  isAttachHelp,
  needsBypassDisclaimer,
  readAgents
} from '@src/shared/claude/claude-cli'
import { backgroundArgs } from '@tests/fakes/background-args'
import { messagesFor } from '@src/shared/i18n'
import { STUDIO_ALLOWED_TOOLS } from '@src/shared/studio/studio-tool'

const german = messagesFor('de')

// Über Vite eingelesen, weil shared keine Node-Module importiert.
const samples = import.meta.glob<string>('../../../fixtures/claude-cli/*/*', {
  query: '?raw',
  import: 'default',
  eager: true
})

/** Eine Aufzeichnung, Byte für Byte. Fehlt sie, scheitert der Test laut. */
function recorded(version: string, name: string): string {
  const text = samples[`../../../fixtures/claude-cli/${version}/${name}`]
  if (text === undefined) throw new Error(`Keine Aufzeichnung ${version}/${name}`)
  return text
}

/** Eine Aufzeichnung (oder mehrere, mit Zeilenumbruch verbunden), die Funktion und die erwartete Rückgabe (`null`: `undefined`). */
interface RecordingCase {
  name: string
  files: string[]
  call: keyof typeof calls
  expected: unknown
}

/** Was die Fälle in `fixtures/claude-cli/expected/<Version>.json` aufrufen. */
const calls = {
  parseAgents: (output: string) => readAgents(output, german).agents,
  isAgentList,
  isAttachHelp,
  backgroundedAttachId,
  announcedCopy,
  backgroundFailureKind: (stderr: string) =>
    backgroundFailure('claude --bg', { stdout: '', stderr, exitCode: 1 }, german).kind
}

// Die Erwartung steht neben den Aufzeichnungen als JSON, damit auch ein anderes Backend sie liest (testing/22).
const expectations = import.meta.glob<RecordingCase[]>('../../../fixtures/claude-cli/expected/*.json', {
  import: 'default',
  eager: true
})

describe.each(Object.entries(expectations))('Ausgaben der CLI, Fälle aus %s', (file, cases) => {
  const version = file.replace(/^.*\//, '').replace(/\.json$/, '')
  it.each(cases)('$name', ({ files, call, expected }) => {
    const input = files.map((name) => recorded(version, name)).join('\n')
    const result: unknown = calls[call](input)
    expect(JSON.parse(JSON.stringify(result ?? null))).toEqual(expected)
  })
})

describe('Ausgaben der CLI (Claude Code 2.1.336)', () => {
  it('erkennt nicht die allgemeine Hilfe als die zu `attach`', () => {
    expect(isAttachHelp('Usage: claude [options] [command] [prompt]\n')).toBe(false)
  })

  // Nicht aufgezeichnet: Auf dem Rechner der Aufnahme war der Hinweis schon bestätigt.
  it('macht aus dem Hinweis zu bypassPermissions die Fehlerart bypass-disclaimer', () => {
    const stderr =
      '--bg with bypassPermissions requires accepting the disclaimer first. ' +
      'Run `claude --dangerously-skip-permissions` once interactively.\r\n'
    expect(backgroundFailure('claude --bg', { stdout: '', stderr, exitCode: 1 }, german)).toMatchObject({
      kind: 'bypass-disclaimer'
    })
  })

  it('meldet anderes als cli-failed mit der Ausgabe', () => {
    const failure = backgroundFailure(
      'claude --bg',
      { stdout: '', stderr: 'Could not start the daemon.', exitCode: 2 },
      german
    )
    expect(failure).toMatchObject({
      kind: 'cli-failed',
      message: expect.stringContaining('Could not start the daemon.')
    })
  })

  it('wirft bei einer Liste, die keine ist', () => {
    expect(() => readAgents('{}', german)).toThrow('keine Liste')
    expect(isAgentList('Usage: claude agents')).toBe(false)
  })
})

describe('Argumente für eine neue Claude-Session', () => {
  it('übergibt Beschriftung und mehrzeilige Nachricht als einzelne Argumente', () => {
    expect(
      backgroundArgs({
        folder: '',
        model: 'sonnet',
        name: ' -Entwurf "A" ',
        prompt: 'Erste Zeile\nZweite Zeile & %PATH%\0'
      })
    ).toEqual(['--bg', '--model=sonnet', '--name=-Entwurf "A"', '--', 'Erste Zeile\nZweite Zeile & %PATH%'])
  })

  it('grenzt einen Einwort-Prompt von einem Unterbefehl ab', () => {
    expect(backgroundArgs({ folder: '', prompt: 'update' })).toEqual(['--bg', '--', 'update '])
    expect(backgroundArgs({ folder: '' })).toEqual(['--bg'])
  })

  it('aus dem Studio: nur der Server „studio“ und nur seine Werkzeuge, vor dem Prompt (design-studio/24, 20)', () => {
    expect(
      backgroundArgs({
        folder: '',
        model: 'haiku',
        studio: true,
        toolConfigs: [
          { server: 'studio', config: '/daten/studio-tool/k.json', allowedTools: [...STUDIO_ALLOWED_TOOLS] }
        ],
        prompt: 'Los'
      })
    ).toEqual([
      '--bg',
      '--model=haiku',
      '--mcp-config',
      '/daten/studio-tool/k.json',
      '--strict-mcp-config',
      '--allowedTools',
      'mcp__studio__report_result',
      'mcp__studio__check_snapshot',
      'mcp__studio__check_expect',
      'mcp__studio__check_capture',
      'mcp__studio__check_open',
      'mcp__studio__check_click',
      'mcp__studio__check_fill',
      'mcp__studio__check_select',
      'mcp__studio__check_scroll',
      'mcp__studio__dev_resize',
      'mcp__studio__dev_refresh',
      'mcp__studio__open_dev_browser',
      'mcp__studio__dev_status',
      'mcp__studio__dev_close',
      'mcp__studio__dev_feedback',
      '--',
      'Los '
    ])
    expect(backgroundArgs({ folder: '', studio: true, prompt: 'Los' })).toEqual(['--bg', '--', 'Los '])
  })
})

describe('Kurze IDs', () => {
  it('nimmt nur Buchstaben, Ziffern, „_“ und „-“', () => {
    expect(attachIdFrom('0b2bcfa8')).toBe('0b2bcfa8')
    expect(attachIdFrom('a b')).toBeUndefined()
    // Mit „-“ am Anfang wäre sie ein Schalter: `claude stop --all`.
    expect(attachIdFrom('--all')).toBeUndefined()
    expect(attachIdFrom(42)).toBeUndefined()
  })
})

describe('Hinweis zu bypassPermissions beim Start im Terminal (cli-aufrufe/31)', () => {
  const stored = (mode: string) => ({
    of: (path: string) =>
      path === 'claude.terminal' ? { profiles: { workspace: { 'permission-mode': { value: mode } } } } : {}
  })

  it('folgt dem wirksamen Modus, nicht der Kennung des Profils', () => {
    expect(needsBypassDisclaimer('full', undefined)).toBe(true)
    expect(needsBypassDisclaimer('workspace', undefined)).toBe(false)
    expect(needsBypassDisclaimer('workspace', stored('bypassPermissions'))).toBe(true)
    expect(needsBypassDisclaimer(undefined, stored('bypassPermissions'))).toBe(false)
  })
})
