/**
 * Die Zugriffsliste der Tür unter Windows (agenten-zugriff/16.4): nur das eigene Konto, Verbot für NETWORK, geprüft
 * an SIDs; jede andere Antwort gilt als nicht geschützt, und die Tür öffnet dann nicht. Der echte Lauf mit Windows
 * PowerShell nur unter Windows.
 */
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { agentDoorClient } from '@src/main/adapters/agent-api-door/client'
import { agentDoorHost } from '@src/main/adapters/agent-api-door/host'
import {
  confirmsOwnerOnly,
  isOwnerOnly,
  ownerOnlyPipeAccess,
  ownerOnlyScript,
  pipeNameOf,
  windowsPowerShell
} from '@src/main/adapters/agent-api-door/pipe-access'
import type { AgentDoorListener } from '@src/main/ports/agent-api-door'

const user = 'S-1-12-1-2568890290-1143112884-1640107144-1670919809'
const address = '\\\\.\\pipe\\minimap-agent-api-0b9f4c1e-2a3d-4e5f-8a9b-0c1d2e3f4a5b'
// So las der Lauf die Liste am 2026-12-21 unter Windows 11 zurück.
const measured = `D:P(D;;0x1f019f;;;NU)(A;;0x1f019f;;;${user})`

describe('isOwnerOnly', () => {
  it('nimmt die gemessene Liste an, auch mit FA und der SID von NETWORK', () => {
    expect(isOwnerOnly(measured, user)).toBe(true)
    expect(isOwnerOnly(`D:P(D;;FA;;;S-1-5-2)(A;;FA;;;${user})`, user)).toBe(true)
  })

  it.each([
    ['mit nicht aufgelöster Kontokennung', 'D:P(D;;FA;;;NU)(A;;FA;;;LA)'],
    ['ohne Schutz vor Vererbung', `D:(D;;FA;;;NU)(A;;FA;;;${user})`],
    ['mit Everyone', `D:P(D;;FA;;;NU)(A;;FA;;;${user})(A;;FR;;;WD)`],
    ['mit ANONYMOUS LOGON', `D:P(D;;FA;;;NU)(A;;FA;;;AN)`],
    ['ohne Verbot für NETWORK', `D:P(A;;FA;;;${user})`],
    ['für ein anderes Konto', `D:P(D;;FA;;;NU)(A;;FA;;;S-1-5-21-1-2-3-1001)`],
    ['mit weniger Recht', `D:P(D;;FR;;;NU)(A;;FA;;;${user})`],
    ['mit vererbten Einträgen', `D:P(D;OICI;FA;;;NU)(A;;FA;;;${user})`],
    ['leer', '']
  ])('weist eine Liste %s ab', (_name, sddl) => {
    expect(isOwnerOnly(sddl, user)).toBe(false)
  })

  it('weist eine Ausgabe ohne SID oder mit mehr Zeilen ab', () => {
    expect(confirmsOwnerOnly(`${user}\n${measured}`)).toBe(true)
    expect(confirmsOwnerOnly(`${user}\r\n${measured}\r\n`)).toBe(true)
    expect(confirmsOwnerOnly(`LuisMendez\n${measured}`)).toBe(false)
    expect(confirmsOwnerOnly(`${user}\n${measured}\nmehr`)).toBe(false)
    expect(confirmsOwnerOnly(undefined)).toBe(false)
  })
})

describe('ownerOnlyPipeAccess', () => {
  it('nimmt nur Adressen der Tür; das Skript nennt genau diesen Namen', async () => {
    expect(pipeNameOf(address)).toBe('minimap-agent-api-0b9f4c1e-2a3d-4e5f-8a9b-0c1d2e3f4a5b')
    expect(pipeNameOf("\\\\.\\pipe\\minimap-agent-api-x'; Remove-Item")).toBeUndefined()
    const scripts: string[] = []
    const access = ownerOnlyPipeAccess(async (script) => {
      scripts.push(script)
      return `${user}\n${measured}`
    })
    expect(await access(address)).toBe(true)
    expect(await access('/tmp/door.sock')).toBe(false)
    expect(scripts).toEqual([ownerOnlyScript('minimap-agent-api-0b9f4c1e-2a3d-4e5f-8a9b-0c1d2e3f4a5b')])
  })

  it('scheitert der Lauf oder liest er eine andere Liste, ist die Pipe nicht geschützt', async () => {
    expect(await ownerOnlyPipeAccess(async () => undefined)(address)).toBe(false)
    expect(await ownerOnlyPipeAccess(async () => `${user}\nD:P(A;;FA;;;WD)`)(address)).toBe(false)
    expect(
      await ownerOnlyPipeAccess(async () => {
        throw new Error('kaputt')
      })(address)
    ).toBe(false)
  })
})

describe('agentDoorHost mit Zugriffsliste', () => {
  const listeners: AgentDoorListener[] = []
  let root: string | undefined
  afterEach(async () => {
    for (const listener of listeners.splice(0)) listener.dispose()
    if (root) await rm(root, { recursive: true, force: true })
  })

  it('setzt sich die Liste nicht, öffnet die Tür nicht und schreibt keine Datei', async () => {
    root = await mkdtemp(join(tmpdir(), 'agent-door-acl-'))
    const file = join(root, 'door.json')
    const host = agentDoorHost({
      file,
      system: process.platform === 'win32' ? 'win32' : 'linux',
      access: async () => false
    })
    expect(await host.open(async () => ({}))).toEqual({ reason: 'access-list-failed' })
    expect(await agentDoorClient({ file }).ask({})).toEqual({ reason: 'app-not-running' })
  })

  it.skipIf(process.platform !== 'win32')(
    'unter Windows: nur das eigene Konto, und die CLI erreicht die Tür weiter',
    { timeout: 60_000 },
    async () => {
      root = await mkdtemp(join(tmpdir(), 'agent-door-acl-'))
      let diagnostic = 'nicht gestartet'
      const listener = await agentDoorHost({
        file: join(root, 'door.json'),
        system: 'win32',
        access: ownerOnlyPipeAccess(async (script) => {
          const output = await windowsPowerShell(script)
          // Keine Konto- oder Rechnerkennung ins CI-Protokoll übernehmen.
          const acl = output?.trim().split(/\r?\n/)[1]
          diagnostic = acl?.replace(/S-1-[0-9-]+/g, 'SID').slice(0, 120) ?? 'keine ACL-Ausgabe'
          return output
        })
      }).open(async () => ({ da: true }))
      if ('reason' in listener) throw new Error(`Tür nicht offen (${listener.reason}, ${diagnostic})`)
      listeners.push(listener)
      // Unabhängig vom Lauf der App nachlesen, und nach neuen Instanzen der Pipe noch einmal.
      const read = async () => {
        const name = pipeNameOf(listener.address) ?? ''
        const script = [
          `$pipe = New-Object System.IO.Pipes.NamedPipeClientStream('.', '${name}', 'InOut')`,
          '$pipe.Connect(5000)',
          '$me = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value',
          '$acl = $pipe.GetAccessControl()',
          // Gegenprobe über die .NET-Regeln, unabhängig vom binären Zugriff der Anwendung.
          '$rules = $acl.GetAccessRules($true, $true, [System.Security.Principal.SecurityIdentifier])',
          "if ($rules.Count -ne 2 -or $rules[1].IdentityReference.Value -ne $me) { throw 'Fremder Empfänger' }",
          "$sddl = $acl.GetSecurityDescriptorSddlForm('Access').Replace(';;;LA)', ';;;' + $rules[1].IdentityReference.Value + ')')",
          '[Console]::Out.Write($me + [char]10 + $sddl)',
          '$pipe.Dispose()'
        ].join('\n')
        return windowsPowerShell(script)
      }
      expect(confirmsOwnerOnly(await read())).toBe(true)
      const client = agentDoorClient({ address: listener.address })
      for (let round = 0; round < 6; round += 1) expect(await client.ask({})).toEqual({ reply: { da: true } })
      expect(confirmsOwnerOnly(await read())).toBe(true)
    }
  )
})
