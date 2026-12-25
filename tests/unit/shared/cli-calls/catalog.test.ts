/** Der Aufrufkatalog (cli-aufrufe/02, ADR 0045): eindeutige Kennungen, jeder Text in beiden Sprachen. */
import { expect, it } from 'vitest'
import { CLI_CALL_PATHS } from '@src/shared/cli-calls/catalog'
import type { CallValue } from '@src/shared/cli-calls/types'
import { callLoosening } from '@src/shared/cli-calls/values'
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

it('jeder Richtlinieneintrag sagt, ob ein anderer Wert lockert, und nur er (cli-aufrufe/55)', () => {
  for (const path of CLI_CALL_PATHS)
    for (const { id, role, loosens } of path.entries)
      expect(loosens !== undefined, `${path.id} ${id}: loosens`).toBe(role === 'policy')
})

it.each<[string, string, CallValue | undefined, string | undefined]>([
  ['claude.chat', 'setting-sources', undefined, undefined],
  ['claude.chat', 'setting-sources', { value: '' }, undefined],
  // Mit `disableAllHooks` laufen auch dann keine Hooks (Messung agenten-zugriff/23, S5 und S6).
  ['claude.chat', 'setting-sources', { value: 'user' }, 'reads-config'],
  ['claude.sealed-review', 'setting-sources', 'absent', 'reads-config'],
  ['claude.turn', 'setting-sources', 'absent', 'reads-config'],
  // Ohne `disableAllHooks` im Weg.
  ['claude.quota', 'setting-sources', 'absent', 'reads-hooks'],
  ['claude.probe', 'setting-sources', 'absent', 'reads-hooks'],
  // Allein dieser Eintrag hält MEMORY.md fern (S9).
  ['claude.chat', 'auto-memory', { value: 'false' }, undefined],
  ['claude.chat', 'auto-memory', { value: 'true' }, 'reads-memory'],
  ['claude.sealed-review', 'auto-memory', 'absent', 'reads-memory'],
  ['claude.turn', 'auto-memory', { value: 'false' }, undefined],
  ['claude.turn', 'auto-memory', 'absent', 'reads-memory'],
  ['claude.turn', 'strict-mcp-config', 'present', undefined],
  ['claude.quota', 'strict-mcp-config', 'absent', 'own-servers'],
  ['claude.quota', 'mcp-config', { value: '{"mcpServers":{}}' }, undefined],
  ['claude.quota', 'mcp-config', { value: '{"mcpServers":{"eigener":{"command":"x"}}}' }, 'own-servers'],
  ['claude.quota', 'mcp-config', 'absent', 'own-servers'],
  ['claude.chat', 'disable-all-hooks', { value: 'true' }, undefined],
  ['claude.chat', 'disable-all-hooks', { value: 'false' }, 'hooks-run'],
  ['claude.chat', 'disable-all-hooks', 'absent', 'hooks-run'],
  ['codex.chat', 'config.windows.sandbox', 'absent', 'other-sandbox'],
  ['claude.chat', 'restricted', 'absent', 'more-tools'],
  ['claude.chat', 'no-chrome', 'absent', 'uses-chrome'],
  ['claude.chat', 'safe-mode', 'present', undefined],
  // Protokoll: nie einstellbar, also ohne Folge (Q47).
  ['claude.chat', 'strict-mcp-config', 'absent', undefined]
])('%s %s mit %o lockert: %s', (path, id, value, consequence) => {
  const entry = CLI_CALL_PATHS.find((item) => item.id === path)!.entries.find((item) => item.id === id)!
  expect(callLoosening(entry, value)).toBe(consequence)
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
