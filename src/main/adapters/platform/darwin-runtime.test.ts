import { describe, expect, it } from 'vitest'
import { parseClaudeRuntime, RESOLVE_SCRIPT } from './darwin-runtime'

const env = 'PATH=/opt/homebrew/bin:/usr/bin\0HOME=/Users/alice\0MULTI=eins\nzwei\0PWD=/irgendwo\0SHLVL=2\0_=/usr/bin/env\0'

describe('Claude Code einmal aus der Login-Shell auflösen', () => {
  it('startet ein Programm direkt, mit den exportierten Variablen der Shell', () => {
    const runtime = parseClaudeRuntime(`claude: command\n\0/Users/alice/.local/bin/claude\n\0${env}`)

    expect(runtime).toEqual({
      kind: 'direct',
      file: '/Users/alice/.local/bin/claude',
      env: { PATH: '/opt/homebrew/bin:/usr/bin', HOME: '/Users/alice', MULTI: 'eins\nzwei' }
    })
  })

  it.each(['alias', 'function', 'builtin', 'reserved'])('bleibt bei einem %s auf dem Weg über die Shell', (kind) => {
    const runtime = parseClaudeRuntime(`claude: ${kind}\n\0/Users/alice/.local/bin/claude\n\0${env}`)

    expect(runtime).toMatchObject({ kind: 'shell', reason: kind })
    // Auch dann gelten die Variablen der Shell, etwa für die Einstellungen.
    expect(runtime.env['PATH']).toBe('/opt/homebrew/bin:/usr/bin')
  })

  it('meldet ein fehlendes claude', () => {
    expect(parseClaudeRuntime(`claude: none\n\0\0${env}`)).toMatchObject({ kind: 'missing' })
  })

  it('bleibt bei einem Programm ohne absoluten Pfad auf dem Weg über die Shell', () => {
    expect(parseClaudeRuntime(`claude: command\n\0claude\n\0${env}`)).toMatchObject({ kind: 'shell' })
  })

  it('fragt Art, Pfad und Variablen in einem Lauf ab', () => {
    expect(RESOLVE_SCRIPT).toContain('whence -w claude')
    expect(RESOLVE_SCRIPT).toContain('whence -p claude')
  })
})
