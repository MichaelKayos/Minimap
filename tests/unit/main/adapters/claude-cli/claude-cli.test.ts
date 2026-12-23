import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { stripVTControlCharacters as nodeStrip } from 'node:util'
import { describe, expect, it, vi } from 'vitest'
import { stripVTControlCharacters } from '@src/shared/terminal/vt-control'
import { attachCommand, checkedAttachId, claudeCli } from '@src/main/adapters/claude-cli'
import { sid } from '@tests/fakes/session-id'
import { cliCallsOn } from '@tests/fakes/cli-calls'

describe('Fehler von claude agents (A15)', () => {
  it('nennt Befehl und Code, nicht die Ausgabe des Prozesses', async () => {
    const runClaude = vi.fn(async () => ({
      stdout: 'Teil der Liste /Users/alice/geheim',
      stderr: 'Token abc123 abgelaufen',
      exitCode: 3
    }))
    const error: unknown = await claudeCli(cliCallsOn({ runClaude }))
      .listAgents()
      .catch((caught: unknown) => caught)
    expect(String(error)).toContain('„claude agents --json“ ist gescheitert (Exit-Code 3).')
    expect(String(error)).not.toMatch(/geheim|abc123|Token/)
  })
})

describe('Kurze IDs', () => {
  it('wirft bei einer unpassenden ID', () => {
    expect(checkedAttachId('0b2bcfa8')).toBe('0b2bcfa8')
    expect(() => checkedAttachId('x;y')).toThrow(
      expect.objectContaining({
        failure: { kind: 'invalid-input', message: 'Unerwartete ID: x;y' }
      })
    )
  })

  it('prüft die ID auch vor `stop`, `rm` und `attach`', async () => {
    const runClaude = vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 0 }))
    const cli = claudeCli(cliCallsOn({ runClaude }))
    const unchecked = 'x y' as Parameters<typeof cli.stop>[0]
    await expect(cli.stop(unchecked)).rejects.toThrow('Unerwartete ID')
    await expect(cli.remove(unchecked)).rejects.toThrow('Unerwartete ID')
    expect(() => attachCommand(cliCallsOn({ claudeTerminal: vi.fn() }), unchecked)).toThrow('Unerwartete ID')
    expect(runClaude).not.toHaveBeenCalled()
  })

  it('ruft `stop`, `rm` und `attach` mit der geprüften ID', async () => {
    const runClaude = vi.fn(async (_args: readonly string[]) => ({ stdout: '', stderr: '', exitCode: 0 }))
    const claudeTerminal = vi.fn((args: readonly string[]) => ({
      file: 'claude',
      args: [...args],
      env: {},
      startMarker: null
    }))
    const cli = claudeCli(cliCallsOn({ runClaude }))
    const attachId = checkedAttachId('0b2bcfa8')
    await cli.stop(attachId)
    await cli.remove(attachId)
    attachCommand(cliCallsOn({ claudeTerminal }), attachId)
    expect(runClaude.mock.calls.map(([args]) => args)).toEqual([
      ['stop', '0b2bcfa8'],
      ['rm', '0b2bcfa8']
    ])
    expect(claudeTerminal).toHaveBeenCalledExactlyOnceWith(['attach', '0b2bcfa8'])
  })
})

// Der Ausdruck in src/shared/terminal/vt-control.ts ersetzt den aus node:util. Hier, weil shared kein node:util importiert.
describe('Steuerfolgen wie node:util', () => {
  const recordings = join(import.meta.dirname, '../../../../../fixtures/claude-cli')
  const files = readdirSync(recordings, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))

  it('findet die Aufzeichnungen', () => {
    expect(files.length).toBeGreaterThanOrEqual(10)
  })

  it.each(files.map((file) => [file.slice(recordings.length + 1), file]))('liefert dasselbe für %s', (_name, file) => {
    const text = readFileSync(file, 'utf8')
    expect(stripVTControlCharacters(text)).toBe(nodeStrip(text))
  })

  it.each([
    ['Farbe', '\u001b[31mrot\u001b[0m'],
    ['24-Bit-Farbe', '\u001b[38;2;10;20;30mx'],
    ['8-Bit-CSI', '\u009b31mx'],
    ['Schreibmarke', '\u001b[2K\u001b[1G\u001b[?25l\u001b[?25hx'],
    ['Position', '\u001b[12;40Hx'],
    ['Zeichensatz und Testmuster', '\u001b(Bx\u001b#8'],
    ['Reset, Sichern', '\u001bcx\u001b7y\u001b8'],
    ['Tastatur-Modus', '\u001b[>4;2mx\u001b[<u'],
    ['Einfügen in Klammern', '\u001b[200~text\u001b[201~'],
    ['Titel mit BEL', '\u001b]0;Titel\u0007backgrounded · 0b2bcfa8'],
    ['Titel mit ST', '\u001b]2;x\u009cy'],
    ['Link', '\u001b]8;;https://example.com\u001b\\Link\u001b]8;;\u001b\\'],
    ['OSC ohne Ende', '\u001b]0;offen'],
    ['ESC allein', 'a\u001bb\u001b'],
    ['ohne Steuerfolgen', 'backgrounded · 0b2bcfa8 · claude attach 0b2bcfa8'],
    ['leer', '']
  ])('liefert dasselbe für %s', (_name, text) => {
    expect(stripVTControlCharacters(text)).toBe(nodeStrip(text))
  })

  // Diese Folgen behandelt node:util erst ab Node 24.22 (Electron) so; die Engines erlauben ^24,
  // ein älteres Node 24 würde den Vergleich scheitern lassen. Darum fest erwartet statt verglichen.
  it.each([
    ['Farbe mit Doppelpunkten', '\u001b[38:2:1:2:3mx\u001b[m', 'x'],
    ['Titel mit Windows-Pfad und ESC \\', '\u001b]0;C:\\Users\\a\u001b\\backgrounded', 'backgrounded']
  ])('entfernt %s wie node:util ab 24.22', (_name, text, expected) => {
    expect(stripVTControlCharacters(text)).toBe(expected)
  })
})

describe('Start mit den Variablen des Worktrees (worktree-management/07)', () => {
  it('reicht sie an runClaude, ohne sie nicht', async () => {
    const runClaude = vi.fn(async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 }))
    const cli = claudeCli(cliCallsOn({ runClaude }))
    await cli.startInBackground({ folder: '' }, '/w', { MINIMAP_WORKTREE: '07-x' })
    expect(runClaude).toHaveBeenLastCalledWith(['--bg'], { cwd: '/w', timing: 'bg', env: { MINIMAP_WORKTREE: '07-x' } })
    await cli.startInBackground({ folder: '' }, '/w')
    expect(runClaude).toHaveBeenLastCalledWith(['--bg'], { cwd: '/w', timing: 'bg' })
  })

  it('auch beim Fortsetzen einer Session im Worktree', async () => {
    const runClaude = vi.fn(async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 }))
    const cli = claudeCli(cliCallsOn({ runClaude }))
    await cli.resumeInBackground(sid('s1'), '/w', { MINIMAP_PORT_BASE: '41020' })
    expect(runClaude).toHaveBeenLastCalledWith(['--bg', '--resume', 's1'], {
      cwd: '/w',
      timing: 'bg',
      env: { MINIMAP_PORT_BASE: '41020' }
    })
    await cli.resumeInBackground(sid('s1'), '/w')
    expect(runClaude).toHaveBeenLastCalledWith(['--bg', '--resume', 's1'], { cwd: '/w', timing: 'bg' })
  })
})

describe('Startprompt über den Schutzsatz (cli-aufrufe/20)', () => {
  it('startet nicht, wenn der Prompt über der Grenze liegt, und nennt die Überlänge', async () => {
    const runClaude = vi.fn(async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 }))
    const cli = claudeCli(cliCallsOn({ runClaude }))
    const result = await cli.startInBackground({ folder: '', prompt: 'a '.repeat(50_000) + 'b' }, '/w')
    expect(result).toEqual({
      ok: false,
      failure: { kind: 'too-large', message: 'Der Startprompt ist zu lang. Kürze ihn und starte erneut.' }
    })
    expect(runClaude).not.toHaveBeenCalled()
  })

  it('entfernt Steuerzeichen und schützt ein einzelnes Wort', async () => {
    const runClaude = vi.fn(async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 }))
    const cli = claudeCli(cliCallsOn({ runClaude }))
    await cli.startInBackground({ folder: '', prompt: '\u001bupdate\0' }, '/w')
    expect(runClaude).toHaveBeenLastCalledWith(['--bg', '--', 'update '], { cwd: '/w', timing: 'bg' })
  })
})
