import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import {
  announcedCopy,
  attachCommand,
  attachIdFrom,
  backgroundedAttachId,
  backgroundFailure,
  checkedAttachId,
  claudeCli,
  isAgentList,
  isAttachHelp,
  newSessionArguments,
  parseAgents
} from '.'

/** Aufgezeichnet mit Claude Code 2.1.336 unter Windows; Pfade und Namen anonymisiert. */
const sample = (name: string): string => readFileSync(join(import.meta.dirname, 'samples', '2.1.336', name), 'utf8')

describe('Ausgaben der CLI (Claude Code 2.1.336)', () => {
  it('liest `claude agents --json` mit interaktiver und Hintergrund-Session', () => {
    expect(parseAgents(sample('agents.json'))).toEqual([
      expect.objectContaining({ sessionId: '7678091c-e49b-4482-a343-25d7e1c23136', attachId: undefined, kind: 'interactive', status: 'busy', pid: 24864 }),
      expect.objectContaining({
        sessionId: '0b2bcfa8-0e30-4ced-bf05-4992d9b7d02d', attachId: '0b2bcfa8', kind: 'background',
        status: 'idle', name: 'Aufnahme', cwd: 'D:\\Projects\\test', startedAt: 1796353375418
      })
    ])
    expect(isAgentList(sample('agents.json'))).toBe(true)
  })

  it('liest `--all` mit gestoppten Sessions, auch ohne Namen', () => {
    const listed = parseAgents(sample('agents-all.json'))
    expect(listed.map(({ attachId, kind }) => [attachId, kind])).toEqual([
      [undefined, 'interactive'], ['1340d990', 'background'], ['a115b498', 'background'], ['c1b2e8e8', 'background']
    ])
    expect(listed[2]?.name).toBeUndefined()
  })

  it('liest state und waitingFor (Claude Code 2.1.337)', () => {
    const states = (name: string) =>
      parseAgents(readFileSync(join(import.meta.dirname, 'samples', '2.1.337', name), 'utf8'))
        .map(({ attachId, status, state, waitingFor }) => ({ attachId, status, state, waitingFor }))
    // Eine Session beim Starten (noch ohne status), beim Arbeiten, beim Warten auf eine Erlaubnis; daneben eine fertige.
    expect(states('agents-states.json')).toEqual([
      { attachId: 'de6d777f', status: undefined, state: 'working', waitingFor: undefined },
      { attachId: 'de6d777f', status: 'busy', state: 'working', waitingFor: undefined },
      { attachId: 'de6d777f', status: 'waiting', state: 'blocked', waitingFor: 'permission prompt' },
      { attachId: '4851fd4c', status: 'idle', state: 'done', waitingFor: undefined }
    ])
    // Mit `claude stop` gestoppt: nur mit `--all`, ohne Prozess.
    expect(states('agents-all-stopped.json')[0]).toEqual({ attachId: 'de6d777f', status: undefined, state: 'stopped', waitingFor: undefined })
  })

  it('erkennt die Hilfe zu `attach`, nicht die allgemeine', () => {
    expect(isAttachHelp(sample('attach-help.stdout.txt'))).toBe(true)
    expect(isAttachHelp('Usage: claude [options] [command] [prompt]\n')).toBe(false)
  })

  it('liest die kurze ID aus `claude --bg`', () => {
    expect(backgroundedAttachId(sample('bg.stdout.txt'))).toBe('0b2bcfa8')
    // Auf stderr steht nur der Hinweis auf den Dienst.
    expect(backgroundedAttachId(sample('bg.stderr.txt'))).toBeUndefined()
  })

  it('erkennt beim Fortsetzen einer laufenden Session die Kopie', () => {
    const output = `${sample('bg-resume-copy.stderr.txt')}\n${sample('bg-resume-copy.stdout.txt')}`
    expect(backgroundedAttachId(sample('bg-resume-copy.stdout.txt'))).toBe('f32b7af4')
    expect(announcedCopy(output)).toBe('f32b7af4')
    expect(announcedCopy(sample('bg.stdout.txt'))).toBeUndefined()
  })

  it('macht aus „Workspace not trusted“ die Fehlerart workspace-trust', () => {
    const failure = backgroundFailure('claude --bg', { stdout: '', stderr: sample('bg-untrusted.stderr.txt'), exitCode: 1 })
    expect(failure.failure).toMatchObject({ kind: 'workspace-trust' })
  })

  // Nicht aufgezeichnet: Auf dem Rechner der Aufnahme war der Hinweis schon bestätigt.
  it('macht aus dem Hinweis zu bypassPermissions die Fehlerart bypass-disclaimer', () => {
    const stderr = '--bg with bypassPermissions requires accepting the disclaimer first. ' +
      'Run `claude --dangerously-skip-permissions` once interactively.\r\n'
    expect(backgroundFailure('claude --bg', { stdout: '', stderr, exitCode: 1 }).failure).toMatchObject({ kind: 'bypass-disclaimer' })
  })

  it('meldet anderes als cli-failed mit der Ausgabe', () => {
    const failure = backgroundFailure('claude --bg', { stdout: '', stderr: 'Could not start the daemon.', exitCode: 2 })
    expect(failure.failure).toMatchObject({ kind: 'cli-failed', message: expect.stringContaining('Could not start the daemon.') })
  })

  it('wirft bei einer Liste, die keine ist', () => {
    expect(() => parseAgents('{}')).toThrow('keine Liste')
    expect(isAgentList('Usage: claude agents')).toBe(false)
  })
})

describe('Fehler von claude agents (A15)', () => {
  it('nennt Befehl und Code, nicht die Ausgabe des Prozesses', async () => {
    const runClaude = vi.fn(async () => ({ stdout: 'Teil der Liste /Users/alice/geheim', stderr: 'Token abc123 abgelaufen', exitCode: 3 }))
    const error: unknown = await claudeCli({ runClaude }).listAgents().catch((caught: unknown) => caught)
    expect(String(error)).toContain('„claude agents --json“ ist gescheitert (Exit-Code 3).')
    expect(String(error)).not.toMatch(/geheim|abc123|Token/)
  })
})

describe('Argumente für eine neue Claude-Session', () => {
  it('übergibt Beschriftung und mehrzeilige Nachricht als einzelne Argumente', () => {
    expect(
      newSessionArguments({
        folder: '',
        model: 'sonnet',
        name: ' -Entwurf "A" ',
        prompt: 'Erste Zeile\nZweite Zeile & %PATH%\0'
      })
    ).toEqual(['--bg', '--model=sonnet', '--name=-Entwurf "A"', '--', 'Erste Zeile\nZweite Zeile & %PATH%'])
  })

  it('grenzt einen Einwort-Prompt von einem Unterbefehl ab', () => {
    expect(newSessionArguments({ folder: '', prompt: 'update' })).toEqual(['--bg', '--', 'update '])
    expect(newSessionArguments({ folder: '' })).toEqual(['--bg'])
  })
})

describe('Kurze IDs', () => {
  it('nimmt nur Buchstaben, Ziffern, „_“ und „-“', () => {
    expect(attachIdFrom('0b2bcfa8')).toBe('0b2bcfa8')
    expect(attachIdFrom('a b')).toBeUndefined()
    // Mit „-“ am Anfang wäre sie ein Schalter: `claude stop --all`.
    expect(attachIdFrom('--all')).toBeUndefined()
    expect(attachIdFrom(42)).toBeUndefined()
    expect(() => checkedAttachId('x;y')).toThrow(expect.objectContaining({
      failure: { kind: 'invalid-input', message: 'Unerwartete ID: x;y' }
    }))
  })

  it('prüft die ID auch vor `stop`, `rm` und `attach`', async () => {
    const runClaude = vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 0 }))
    const cli = claudeCli({ runClaude })
    const unchecked = 'x y' as Parameters<typeof cli.stop>[0]
    await expect(cli.stop(unchecked)).rejects.toThrow('Unerwartete ID')
    await expect(cli.remove(unchecked)).rejects.toThrow('Unerwartete ID')
    expect(() => attachCommand({ claudeTerminal: vi.fn() }, unchecked)).toThrow('Unerwartete ID')
    expect(runClaude).not.toHaveBeenCalled()
  })

  it('ruft `stop`, `rm` und `attach` mit der geprüften ID', async () => {
    const runClaude = vi.fn(async (_args: readonly string[]) => ({ stdout: '', stderr: '', exitCode: 0 }))
    const claudeTerminal = vi.fn()
    const cli = claudeCli({ runClaude })
    const attachId = checkedAttachId('0b2bcfa8')
    await cli.stop(attachId)
    await cli.remove(attachId)
    attachCommand({ claudeTerminal }, attachId)
    expect(runClaude.mock.calls.map(([args]) => args)).toEqual([['stop', '0b2bcfa8'], ['rm', '0b2bcfa8']])
    expect(claudeTerminal).toHaveBeenCalledExactlyOnceWith(['attach', '0b2bcfa8'])
  })
})
