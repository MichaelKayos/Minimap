/** Der Aufrufkatalog (cli-aufrufe/02, ADR 0045): eindeutige Kennungen, jeder Text in beiden Sprachen. */
import { expect, it } from 'vitest'
import { CLI_CALL_PATHS } from '@src/shared/cli-calls/catalog'
import { ENV_CATALOG, ENV_HANDOFFS } from '@src/shared/env-catalog'
import { cliCallMessages } from '@src/shared/i18n/cli-calls'

it('nennt jeden Weg einmal, und je Weg jeden Eintrag einmal', () => {
  const ids = CLI_CALL_PATHS.map((path) => path.id)
  expect(new Set(ids).size).toBe(ids.length)
  expect(ids).toEqual(expect.arrayContaining(['claude.chat', 'claude.sealed-review']))
  for (const path of CLI_CALL_PATHS) {
    const entries = path.entries.map((entry) => entry.id)
    expect(new Set(entries).size, path.id).toBe(entries.length)
  }
})

it('hat für jeden Eintrag einen Text in de und en', () => {
  for (const { entries } of CLI_CALL_PATHS)
    for (const entry of entries) {
      expect(cliCallMessages.de.cliCalls.entries[entry.label], entry.id).toMatch(/\S/)
      expect(cliCallMessages.en.cliCalls.entries[entry.label], entry.id).toMatch(/\S/)
    }
})

it('führt --safe-mode als Richtlinie mit Vorgabe „entfernt“, Allowlist und eigene Variablen als Protokoll', () => {
  const chat = CLI_CALL_PATHS.find((path) => path.id === 'claude.chat')!
  const entry = (id: string) => chat.entries.find((item) => item.id === id)
  expect(entry('safe-mode')).toMatchObject({ kind: 'flag', role: 'policy', name: '--safe-mode', default: 'absent' })
  expect(entry('environment')).toMatchObject({ kind: 'env', role: 'protocol' })
  expect(entry('environment')?.default).toMatchObject({ value: expect.arrayContaining(['PATH', 'HTTPS_PROXY']) })
  const own = chat.entries.filter((item) => item.kind === 'env' && item.name.startsWith('MINIMAP_'))
  expect(own.map((item) => [item.name, item.role, item.secret ?? false])).toEqual([
    ['MINIMAP_MCP_TOKEN', 'protocol', true],
    ['MINIMAP_MCP_PORT', 'protocol', false],
    ['MINIMAP_AGENT_TOKEN', 'protocol', true],
    ['MINIMAP_AGENT_DOOR', 'protocol', false]
  ])
})

it('hält jede eigene Variable so geheim wie das Verzeichnis der Umgebung (env-catalog), in jedem Weg', () => {
  const known: Record<string, { secret: boolean }> = { ...ENV_CATALOG, ...ENV_HANDOFFS }
  const entries = CLI_CALL_PATHS.flatMap((path) =>
    path.entries
      .filter((entry) => entry.kind === 'env' && known[entry.name])
      .map((entry) => [path.id, entry.name, entry.secret ?? false] as const)
  )
  expect(entries.some(([path, name]) => path === 'claude.turn' && name === 'MINIMAP_INBOX_TURN')).toBe(true)
  for (const [path, name, secret] of entries) expect(secret, path + ' ' + name).toBe(known[name]!.secret)
})
