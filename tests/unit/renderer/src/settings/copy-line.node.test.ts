/**
 * Die Zeile zum Kopieren im Teil „Aufruf“ (cli-aufrufe/10, Q24): unter Windows in PowerShell-Schreibweise, sonst wie
 * eine POSIX-Shell. Jedes Wort kommt so an, wie die Vorschau es zeigt.
 */
import { describe, expect, it } from 'vitest'
import { copyLine, shellOf } from '@src/renderer/src/settings/copy-line'

const call = {
  program: '/usr/local/bin/claude',
  env: [
    { name: 'HTTPS_PROXY', value: 'http://127.0.0.1:3128' },
    { name: 'MINIMAP_AGENT_TOKEN', value: 'mma_…' }
  ],
  args: ['-p', '--setting-sources', '', '--settings', '{"disableAllHooks":true}', '--model', '<model>', '--', "it's"],
  stdin: '<prompt>'
}

describe('Zeile zum Kopieren (Q24)', () => {
  it('nimmt PowerShell nur unter Windows', () => {
    expect(shellOf('win32')).toBe('powershell')
    expect(shellOf('darwin')).toBe('posix')
    expect(shellOf('linux')).toBe('posix')
  })

  it('schreibt POSIX: Variablen vorn, einfache Anführungszeichen, Eingabe mit <', () => {
    expect(copyLine(call, 'posix')).toBe(
      "HTTPS_PROXY=http://127.0.0.1:3128 MINIMAP_AGENT_TOKEN=mma_… /usr/local/bin/claude -p --setting-sources '' " +
        `--settings '{"disableAllHooks":true}' --model '<model>' -- 'it'\\''s' < '<prompt>'`
    )
  })

  it('schreibt PowerShell: $env: vorn, Aufruf mit &, verdoppelte Anführungszeichen, Eingabe über die Pipeline', () => {
    const windows = { ...call, program: 'C:\\Program Files\\Claude\\claude.exe' }
    expect(copyLine(windows, 'powershell')).toBe(
      "$env:HTTPS_PROXY='http://127.0.0.1:3128'; $env:MINIMAP_AGENT_TOKEN='mma_…'; '<prompt>' | " +
        "& 'C:\\Program Files\\Claude\\claude.exe' -p --setting-sources '' " +
        `--settings '{"disableAllHooks":true}' --model '<model>' '--' 'it''s'`
    )
  })

  it('setzt in PowerShell Wörter mit Sonderzeichen in Anführungszeichen, einfache Wörter nicht', () => {
    const line = copyLine(
      {
        program: 'agy',
        env: [],
        args: ['--json', 'a,b', '@x', '-Dfoo.bar=1', '$HOME', 'x`y', 'ganz einfach'],
        stdin: ''
      },
      'powershell'
    )
    expect(line).toBe("& agy --json 'a,b' '@x' '-Dfoo.bar=1' '$HOME' 'x`y' 'ganz einfach'")
  })

  it('lässt ohne Variablen und Eingabe nur Programm und Wörter stehen', () => {
    expect(copyLine({ program: 'codex', env: [], args: ['--version'], stdin: '' }, 'posix')).toBe('codex --version')
    expect(copyLine({ program: 'codex', env: [], args: ['--version'], stdin: '' }, 'powershell')).toBe(
      '& codex --version'
    )
  })
})
