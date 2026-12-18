import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { codexTerminal, resolveCodex } from '@src/main/adapters/codex/terminal'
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
  it.each(['', ' Bitte ändere die Größe 🛠️ ', '--help', '-c x=y', '& | %PATH% ^ " $HOME\nfoo'])(
    'übergibt %j als Daten',
    async (prompt) => {
      const terminal = codexTerminal(settings, installed, () => ({ CODEX_HOME: 'Profil' }))
      const reply = await terminal.launch(cwd, {}, prompt)
      expect(reply).toEqual({
        value: {
          file,
          args: prompt ? ['--', prompt] : [],
          env: { CODEX_HOME: 'Profil' },
          startMarker: null
        }
      })
    }
  )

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

  it('verweigert fremde Startprogramme und ungeprüfte Systeme', async () => {
    expect(await resolveCodex('linux')).toEqual({ reason: 'incompatible' })
    expect(await resolveCodex('win32', 'codex.exe')).toHaveProperty('reason')
    expect(await resolveCodex('win32', 'C:/test/codex.cmd')).toHaveProperty('reason')
  })
})
