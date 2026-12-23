import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { codexTerminal, terminalProgram } from '@src/main/adapters/codex/terminal'
import { directConformance } from '@tests/agent-providers/conformance'

const cwd = absolutePath('C:/Ein Projekt')
const file = 'C:/Programme mit Leerzeichen/codex.exe'
const installed = async () => ({ value: file })
const settings = () => ({ enabled: true })

directConformance('Interaktives Codex-Terminal', (available) => ({
  instanceId: 'codex',
  terminal: codexTerminal(
    () => ({ enabled: available }),
    installed,
    () => ({})
  )
}))

describe('Direktstart ohne Shell', () => {
  it.each([
    ['', undefined],
    ['  ', undefined],
    [' Bitte ändere die Größe 🛠️ ', ' Bitte ändere die Größe 🛠️ '],
    ['--help', '--help '],
    ['update', 'update '],
    ['-c x=y', '-c x=y'],
    ['& | %PATH% ^ " $HOME\nfoo', '& | %PATH% ^ " $HOME\nfoo'],
    ['\u001b[1mfett\r\nweiter\0', '[1mfett\nweiter']
  ])('übergibt %j als Daten', async (prompt, argument) => {
    const terminal = codexTerminal(settings, installed, () => ({ CODEX_HOME: 'Profil' }))
    const reply = await terminal.launch(cwd, {}, prompt)
    expect(reply).toEqual({
      value: {
        file,
        args: argument === undefined ? [] : ['--', argument],
        env: { CODEX_HOME: 'Profil' },
        startMarker: null
      }
    })
  })

  it('lehnt einen Prompt über der Grenze ab, statt zu kürzen', async () => {
    const terminal = codexTerminal(settings, installed, () => ({}))
    expect(await terminal.launch(cwd, {}, 'a '.repeat(50_000) + 'b')).toEqual({ reason: 'invalid' })
  })

  it('sperrt einen inzwischen deaktivierten Start und meldet das fehlende Programm', async () => {
    let enabled = true
    const resolver = vi.fn(async () => {
      enabled = false
      return { value: file }
    })
    const terminal = codexTerminal(
      () => ({ enabled }),
      resolver,
      () => ({})
    )
    expect(await terminal.launch(cwd, {})).toEqual({ reason: 'unavailable' })
    expect(await terminal.availability()).toEqual({ reason: 'unavailable' })
    expect(resolver).toHaveBeenCalledOnce()
    const missing = codexTerminal(
      settings,
      async () => ({ reason: 'not-installed' }),
      () => ({})
    )
    expect(await missing.launch(cwd, {})).toEqual({ reason: 'not-installed' })
  })

  it('nimmt das Programm aus der Programmsuche, nur als codex.exe (cli-aufrufe/07)', async () => {
    const located = (found: Awaited<ReturnType<Parameters<typeof terminalProgram>[0]>>) =>
      terminalProgram(vi.fn(async () => found))()
    expect(await located({ file })).toEqual({ value: file })
    expect(await located({ file: 'codex.exe' })).toEqual({ reason: 'incompatible' })
    expect(await located({ file: 'C:/test/codex.cmd' })).toEqual({ reason: 'incompatible' })
    expect(await located({ reason: 'program-missing' })).toEqual({ reason: 'not-installed' })
    expect(await located({ reason: 'program-incompatible' })).toEqual({ reason: 'incompatible' })
  })
})
